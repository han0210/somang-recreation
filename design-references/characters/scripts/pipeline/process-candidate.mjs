#!/usr/bin/env node
/**
 * 후보 생성: node process-candidate.mjs --id <character-id> --source <등록된 원본.png> [--preset <preset.json>]
 * - 원본은 pipeline/sources/<id>/ 아래 등록본만 받는다 (재처리 결과를 다시 처리하지 않도록).
 * - 결과는 pipeline/candidates/<id>/vNN/ 새 폴더에만 쓴다. 기존 파일·승인본·게임 에셋은 건드리지 않는다.
 * - 각 변형마다 논리 스프라이트, 256 마스터, 게임 표시 미리보기를 만들고 기존 검증기를 돌려 report.json에 담는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as L from './lib.mjs';
import { PIPELINE_DIR, VALIDATOR, parseArgs, requireId, isInside, nextVersion } from './common.mjs';

const { opts } = parseArgs(process.argv.slice(2));
const id = requireId(opts.id);
const source = path.resolve(String(opts.source ?? ''));
if (!isInside(source, path.join(PIPELINE_DIR, 'sources', id))) throw new Error(`원본은 pipeline/sources/${id}/ 의 등록본이어야 합니다`);
const presetPath = path.resolve(String(opts.preset ?? path.join(PIPELINE_DIR, 'presets', 'cast-b128-p40-v1.json')));
const preset = JSON.parse(fs.readFileSync(presetPath, 'utf8'));

const candDir = path.join(PIPELINE_DIR, 'candidates', id);
const outDir = path.join(candDir, `v${nextVersion(candDir)}`);
fs.mkdirSync(candDir, { recursive: true });
fs.mkdirSync(outDir); // 이미 있으면 예외 (기존 후보 보호)

const original = L.readPng(source);
const inspection = L.inspectImage(original);
const bg = L.removeEdgeBackground(original, preset.background ?? {});
if (!bg.skipped) L.writePngNew(path.join(outDir, `${id}-00-alpha-cleaned.png`), bg.image);
const grid = L.detectGrid(bg.image);

const BG = L.parseHex(preset.sheetBackground ?? '#2a2f45');
const results = [];
for (const v of preset.variants) {
  const r = L.processVariant(bg.image, grid, v, preset.sampling ?? {});
  const files = {
    logical: path.join(outDir, `${id}-${v.id}-logical-${v.canvas}.png`),
    master: path.join(outDir, `${id}-idle-${v.id}-256.png`),
    gameDisplay: path.join(outDir, `${id}-${v.id}-game-display-x${v.gameScale}.png`),
  };
  L.writePngNew(files.logical, r.logical);
  L.writePngNew(files.master, r.master);
  L.writePngNew(files.gameDisplay, r.display);
  const val = spawnSync(process.execPath, [VALIDATOR, files.master], { encoding: 'utf8' });
  let validation; try { validation = JSON.parse(val.stdout)[0]; } catch { validation = { error: val.stderr || val.stdout }; }
  results.push({ ...r.info, files: Object.fromEntries(Object.entries(files).map(([k, f]) => [k, path.basename(f)])), validation, _r: r });
}

// 비교표: 위 줄 = [원본 미리보기 | 변형별 256 마스터], 아래 줄 = [빈칸 | 변형별 게임 표시 ×2 (1080p 실제 크기)]
const CELL = 272, cols = 1 + results.length;
const sheet = L.filledImage(CELL * cols, CELL * 2, BG);
const ob = L.bbox(bg.image, 128);
const k = Math.min(256 / ob.width, 256 / ob.height);
const preview = L.resizeNearestForPreview(L.crop(bg.image, ob), Math.max(1, Math.round(ob.width * k)), Math.max(1, Math.round(ob.height * k)));
L.blit(sheet, preview, 8 + Math.round((256 - preview.width) / 2), 8 + 256 - preview.height);
results.forEach((res, i) => {
  L.blit(sheet, res._r.master, CELL * (i + 1) + 8, 8);
  const disp = L.scaleNearest(res._r.display, 2);
  L.blit(sheet, disp, CELL * (i + 1) + 8 + Math.round((256 - disp.width) / 2), CELL + 8 + 256 - disp.height);
});
const comparison = path.join(outDir, `${id}-comparison.png`);
L.writePngNew(comparison, sheet);

const report = {
  characterId: id,
  candidateVersion: path.basename(outDir),
  createdAt: new Date().toISOString(),
  status: 'candidate (미승인)',
  source: { file: path.relative(PIPELINE_DIR, source), sha256: L.sha256File(source) },
  preset: { file: path.relative(PIPELINE_DIR, presetPath), version: preset.presetVersion, settings: preset },
  inspection,
  background: { skipped: bg.skipped, removedPixels: bg.removed, color: bg.backgroundColor ?? null },
  grid,
  comparisonSheet: { file: path.basename(comparison), columns: ['원본(보기용 축소)', ...results.map((r) => r.variant)], rows: ['256 마스터', '게임 표시 ×2 (1080p 실제 크기)'] },
  variants: results.map(({ _r, isolatedPixels, ...rest }) => ({ ...rest, isolatedPixelCount: isolatedPixels.length, isolatedPixels: isolatedPixels.slice(0, 100) })),
};
L.writeJsonNew(path.join(outDir, 'report.json'), report);
console.log(JSON.stringify({ outDir: path.relative(process.cwd(), outDir), warnings: inspection.warnings, grid: { cell: grid.cell, confidence: grid.confidence },
  variants: report.variants.map((v) => ({ id: v.variant, mode: v.mode, downsampled: v.downsampled, size: v.logicalCharacter, colors: v.colors, isolated: v.isolatedPixelCount, valid: v.validation.pass, warnings: v.validation.warnings })) }, null, 2));

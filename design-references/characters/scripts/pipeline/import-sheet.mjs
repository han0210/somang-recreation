#!/usr/bin/env node
/**
 * 승인된 애니메이션 시트 가져오기 (프레임을 새로 그리지 않음).
 * node import-sheet.mjs --id <id> --name <idle|walk> --cols 2 --rows 1 [--exact-factor 4]
 *   [--palette-ref <같은 캐릭터 128 논리 스프라이트.png>] [--fps 4] <sheet.png>
 *
 * 1) 균등 칸으로 자른다 (왼→오, 위→아래)
 * 2) --exact-factor: 정확한 정수배 확대본이면 손실 없이 128 논리 해상도로 되돌린다 (아니면 중단)
 *    --match-ref <승인 Idle 128.png>: AI 시트용. Idle과 같은 머리 너비가 되는 단일 축척 + Idle 팔레트 고정 + 머리 중심 정렬
 * 3) 모든 프레임에 같은 이동량을 적용해 128 캔버스, 발 줄 125에 맞춘다 (상대 움직임 보존)
 * 4) 결과: pipeline/animation/<id>/<id>-<name>-vNN/ 에 프레임별 128·256 PNG, 가로 시트, report.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as L from './lib.mjs';
import { PIPELINE_DIR, VALIDATOR, parseArgs, requireId, nextVersion } from './common.mjs';

const { opts, rest } = parseArgs(process.argv.slice(2));
const id = requireId(opts.id), name = requireId(opts.name);
const cols = Number(opts.cols), rows = Number(opts.rows);
if (rest.length !== 1 || !(cols > 0) || !(rows > 0)) { console.error('사용법: node import-sheet.mjs --id <id> --name <name> --cols N --rows N [--exact-factor F] <sheet.png>'); process.exit(2); }
const CANVAS = Number(opts.canvas ?? 128), FOOT = Number(opts['foot-row'] ?? 125), MASTER = 256 / CANVAS;
if (!Number.isInteger(MASTER)) throw new Error('캔버스는 256의 약수여야 합니다');

const sheetPath = path.resolve(rest[0]);
let cells = L.sliceGrid(L.readPng(sheetPath), cols, rows).map((c) => L.binarizeAlpha(c));
let frames, offset = null, unionBox = null, matchInfo = null;
if (opts['match-ref']) {
  // AI가 그린 시트(격자 불규칙): 승인 Idle 논리 스프라이트와 머리 너비가 같아지는 "하나의" 칸 크기로 모든 프레임을 샘플링,
  // Idle 팔레트로 색을 고정, 머리 중심·발 기준선을 Idle과 맞춘다.
  const ref = L.readPng(String(opts['match-ref']));
  const refHead = L.headSpan(ref).width;
  const headWidths = cells.map((c) => L.headSpan(c).width);
  const heights = cells.map((c) => L.bbox(c, 128).height);
  const refHeight = L.bbox(ref, 128).height;
  // --scale-by head(기본): 머리 너비를 Idle과 같게 / height: 가장 큰 프레임 키를 Idle 키와 같게
  const scaleBy = opts['scale-by'] ?? 'head';
  if (!['head', 'height'].includes(scaleBy)) throw new Error('--scale-by 는 head 또는 height');
  const cell = scaleBy === 'head' ? Math.max(...headWidths) / refHead : Math.max(...heights) / refHeight;
  const proportionDrift = +(((Math.max(...headWidths) / Math.max(...heights)) / (refHead / refHeight) - 1) * 100).toFixed(1);
  const palette = L.paletteOf(ref);
  const logical = cells.map((c) => {
    const b = L.bbox(c, 128);
    const n = { cols: Math.ceil(b.width / cell), rows: Math.ceil(b.height / cell) };
    const img = L.sampleCells(c, { originX: b.minX, originY: b.maxY + 1 - n.rows * cell, cell, ...n });
    return L.mapToPalette(L.binarizeAlpha(img), palette);
  });
  const aligned = L.alignFramesByHead(logical, { canvas: CANVAS, footRow: FOOT, anchorX: L.headCenterX(ref) });
  frames = aligned.frames;
  matchInfo = { reference: path.basename(String(opts['match-ref'])), scaleBy, proportionDriftPercent: proportionDrift, referenceHeadWidth: refHead, referenceHeight: refHeight, sourceHeadWidths: headWidths, sourceHeights: heights, cell: +cell.toFixed(3), offsets: aligned.offsets, paletteSize: palette.length };
  if (!opts['palette-ref']) opts['palette-ref'] = opts['match-ref'];
} else {
  if (opts['exact-factor']) cells = cells.map((c) => L.downscaleExact(c, Number(opts['exact-factor'])));
  ({ frames, offset, unionBox } = L.alignFrames(cells, { canvas: CANVAS, footRow: FOOT }));
}

// 팔레트 확인 (참고 스프라이트에 없는 색이 생겼는지) — 보고만 한다
let paletteCheck = null;
if (opts['palette-ref']) {
  const ref = L.readPng(String(opts['palette-ref'])), refSet = new Set();
  for (let i = 0; i < ref.data.length; i += 4) if (ref.data[i + 3] >= 128) refSet.add(L.hex(ref.data[i], ref.data[i + 1], ref.data[i + 2]));
  const extra = new Set();
  for (const f of frames) for (let i = 0; i < f.data.length; i += 4) if (f.data[i + 3] >= 128) { const h = L.hex(f.data[i], f.data[i + 1], f.data[i + 2]); if (!refSet.has(h)) extra.add(h); }
  paletteCheck = { reference: path.basename(String(opts['palette-ref'])), referenceColors: refSet.size, colorsNotInReference: [...extra] };
}

const animDir = path.join(PIPELINE_DIR, 'animation', id);
fs.mkdirSync(animDir, { recursive: true });
const outDir = path.join(animDir, `${id}-${name}-v${nextVersion(animDir, `${name}-v`)}`);
fs.mkdirSync(outDir);
const frameInfo = frames.map((f, i) => {
  const n = String(i + 1).padStart(2, '0');
  const logical = path.join(outDir, `${id}-${name}-f${n}-${CANVAS}.png`), master = path.join(outDir, `${id}-${name}-f${n}-256.png`);
  L.writePngNew(logical, f); L.writePngNew(master, L.scaleNearest(f, MASTER));
  const v = spawnSync(process.execPath, [VALIDATOR, master], { encoding: 'utf8' });
  let validation; try { validation = JSON.parse(v.stdout)[0]; } catch { validation = { error: v.stderr || v.stdout }; }
  return { frame: i + 1, logical: path.basename(logical), master: path.basename(master), bbox: L.bbox(f, 128), colors: L.uniqueColors(f), validation: { pass: validation.pass, failures: validation.failures, warnings: validation.warnings } };
});
const { sheet } = L.assembleSheet(frames);
const sheetOut = path.join(outDir, `${id}-${name}-sheet-${CANVAS}x${CANVAS}x${frames.length}.png`);
L.writePngNew(sheetOut, sheet);
L.writeJsonNew(path.join(outDir, 'report.json'), {
  characterId: id, animation: name, createdAt: new Date().toISOString(), status: 'imported (게임 반영 전)',
  sourceSheet: { file: path.relative(path.resolve(PIPELINE_DIR, '..'), sheetPath), sha256: L.sha256File(sheetPath), grid: { cols, rows }, exactFactor: opts['exact-factor'] ? Number(opts['exact-factor']) : null },
  canvas: CANVAS, footRow: FOOT, fps: Number(opts.fps ?? 4), offset, unionBox, matchInfo,
  runtimeSheet: path.basename(sheetOut), frames: frameInfo, paletteCheck,
});
console.log(JSON.stringify({ outDir: path.relative(process.cwd(), outDir), frames: frameInfo.map((f) => ({ frame: f.frame, bbox: f.bbox, colors: f.colors, pass: f.validation.pass, warnings: f.validation.warnings })), paletteCheck }, null, 2));

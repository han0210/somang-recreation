#!/usr/bin/env node
/**
 * 승인된 애니메이션 프레임 → 스프라이트 시트 (프레임을 새로 만들지 않음).
 * node assemble-sheet.mjs --id <character-id> --name <walk> --fps 8 [--align-baseline] <frame1.png> <frame2.png> ...
 * 결과: pipeline/animation/<id>/<id>-<name>-sheet-vNN.png + .json (프레임 순서·크기·이동량)
 */
import fs from 'node:fs';
import path from 'node:path';
import * as L from './lib.mjs';
import { PIPELINE_DIR, parseArgs, requireId, nextVersion } from './common.mjs';
const { opts, rest } = parseArgs(process.argv.slice(2));
const id = requireId(opts.id);
const name = requireId(opts.name);
if (rest.length < 2) { console.error('프레임이 2장 이상 필요합니다'); process.exit(2); }
const { sheet, frameWidth, frameHeight, shifts, boxes } = L.assembleSheet(rest.map((f) => L.readPng(f)), { alignBaseline: !!opts['align-baseline'] });
const dir = path.join(PIPELINE_DIR, 'animation', id);
fs.mkdirSync(dir, { recursive: true });
const base = path.join(dir, `${id}-${name}-sheet-v${nextVersion(dir, `${name}-sheet-v`, '.png')}`);
L.writePngNew(base + '.png', sheet);
L.writeJsonNew(base + '.json', { characterId: id, animation: name, fps: Number(opts.fps ?? 8), frameWidth, frameHeight,
  frames: rest.map((f, i) => ({ index: i, file: path.basename(f), sha256: L.sha256File(f), shiftY: shifts[i], bbox: boxes[i] })), status: 'candidate (미승인)' });
console.log(path.relative(process.cwd(), base + '.png'));

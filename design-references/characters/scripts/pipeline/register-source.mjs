#!/usr/bin/env node
/**
 * AI 원본 등록: node register-source.mjs <image.png> --id <character-id> [--note "..."]
 * - pipeline/sources/<id>/<id>-source-vNN.png 로 "복사"한다 (입력 파일은 옮기거나 지우지 않음).
 * - 복사본은 읽기 전용(0444), SHA-256과 검사 결과를 같은 이름의 .json에 기록한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { readPng, inspectImage, sha256File, writeJsonNew } from './lib.mjs';
import { PIPELINE_DIR, parseArgs, requireId, nextVersion } from './common.mjs';

const { opts, rest } = parseArgs(process.argv.slice(2));
if (rest.length !== 1) { console.error('사용법: node register-source.mjs <image.png> --id <character-id>'); process.exit(2); }
const input = rest[0];
const id = requireId(opts.id);
if (path.extname(input).toLowerCase() !== '.png') throw new Error('PNG만 등록합니다');
const img = readPng(input); // 깨진 파일이면 여기서 중단
const dir = path.join(PIPELINE_DIR, 'sources', id);
fs.mkdirSync(dir, { recursive: true });
const ver = nextVersion(dir, 'source-v', '.png');
const dest = path.join(dir, `${id}-source-v${ver}.png`);
fs.copyFileSync(input, dest, fs.constants.COPYFILE_EXCL);
fs.chmodSync(dest, 0o444);
const sha = sha256File(dest);
if (sha !== sha256File(input)) throw new Error('복사본 해시가 원본과 다릅니다');
const record = {
  characterId: id, version: `v${ver}`, source: path.basename(dest), originalFilename: path.basename(input),
  sha256: sha, registeredAt: new Date().toISOString(), note: opts.note ?? null, inspection: inspectImage(img),
};
writeJsonNew(dest.replace(/\.png$/, '.json'), record);
console.log(JSON.stringify({ registered: path.relative(process.cwd(), dest), sha256: sha, warnings: record.inspection.warnings }, null, 2));

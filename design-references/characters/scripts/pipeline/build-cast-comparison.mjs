#!/usr/bin/env node
/** 캐스트 비교표: node build-cast-comparison.mjs --out <name.png> <master-256.png> [...]
 *  256 마스터를 같은 배율·공통 발 기준선으로 나란히 놓는다. 결과는 pipeline/comparisons/ 에만 쓴다. */
import path from 'node:path';
import * as L from './lib.mjs';
import { PIPELINE_DIR, parseArgs } from './common.mjs';
const { opts, rest } = parseArgs(process.argv.slice(2));
if (!rest.length || typeof opts.out !== 'string') { console.error('사용법: node build-cast-comparison.mjs --out <name.png> <master.png> [...]'); process.exit(2); }
const out = path.join(PIPELINE_DIR, 'comparisons', path.basename(opts.out));
const imgs = rest.map((f) => L.readPng(f));
imgs.forEach((m, i) => { if (m.width !== 256 || m.height !== 256) throw new Error(`256 마스터가 아님: ${rest[i]}`); });
const sheet = L.filledImage(272 * imgs.length, 272, L.parseHex('#2a2f45'));
const feet = imgs.map((m) => L.bbox(m, 128).maxY);
const base = Math.max(...feet);
imgs.forEach((m, i) => L.blit(sheet, m, 272 * i + 8, 8 + base - feet[i]));
L.writePngNew(out, sheet);
console.log(JSON.stringify({ out: path.relative(process.cwd(), out), order: rest.map((f) => path.basename(f)), footRows: feet }, null, 2));

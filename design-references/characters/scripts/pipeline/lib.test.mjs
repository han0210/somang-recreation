// 실행: node --test design-references/characters/scripts/pipeline/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as L from './lib.mjs';

/** 결정적 난수 (테스트 재현용) */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

/** 논리 해상도 캐릭터(블록 색, 투명 테두리)를 만든다 */
function logicalCharacter(w, h, seed = 1) {
  const r = rng(seed), img = L.createImage(w, h);
  const palette = [[30, 22, 38], [255, 224, 200], [80, 60, 140], [250, 250, 250], [200, 60, 70]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, c = palette[Math.floor(r() * palette.length)];
    img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
  }
  return img;
}

/** AI 원본 흉내: 논리 이미지를 cell배로 키우고 오프셋 + 약한 노이즈 + 단색 배경 */
function fakeAiSource(logical, cell, { size = 1024, offX = 5, offY = 3, noise = 6, bg = [0, 255, 0], seed = 2 } = {}) {
  const r = rng(seed), img = L.filledImage(size, size, bg);
  const big = L.scaleNearest(logical, cell);
  L.blit(img, big, offX, offY);
  for (let i = 0; i < img.data.length; i += 4) {
    const isBg = img.data[i] === bg[0] && img.data[i + 1] === bg[1] && img.data[i + 2] === bg[2];
    if (isBg) continue;
    for (let k = 0; k < 3; k++) img.data[i + k] = Math.max(0, Math.min(255, img.data[i + k] + Math.round((r() - 0.5) * noise)));
  }
  return img;
}

test('removeEdgeBackground: 가장자리 배경만 지우고 외곽선 안쪽의 같은 색은 보존', () => {
  const img = L.filledImage(20, 20, [255, 255, 255]);
  // 검은 고리 (5..14), 안쪽 흰색 (6..13)
  for (let y = 5; y <= 14; y++) for (let x = 5; x <= 14; x++) {
    if (x === 5 || x === 14 || y === 5 || y === 14) { const i = (y * 20 + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 0; }
  }
  const { image, removed, skipped } = L.removeEdgeBackground(img);
  assert.equal(skipped, null);
  assert.equal(removed, 400 - 100);
  assert.equal(image.data[(10 * 20 + 10) * 4 + 3], 255, '안쪽 흰색 유지');
  assert.equal(image.data[3], 0, '바깥 배경 제거');
  assert.equal(img.data[3], 255, '입력 이미지는 그대로');
});

test('removeEdgeBackground: 이미 투명 배경이면 건드리지 않음', () => {
  const img = L.createImage(10, 10);
  img.data[(5 * 10 + 5) * 4 + 3] = 255;
  assert.equal(L.removeEdgeBackground(img).skipped, 'source-has-transparency');
});

test('detectGrid: 오프셋이 있는 8배 격자를 찾는다', () => {
  const src = fakeAiSource(logicalCharacter(30, 40), 8, { size: 300, offX: 13, offY: 6 });
  const g = L.detectGrid(src);
  assert.equal(g.cell, 8);
  assert.equal(g.offsetX, 13 % 8);
  assert.equal(g.offsetY, 6 % 8);
});

test('detectGrid: 평평한 색 면이 많아도 격자의 배수(24)가 아니라 실제 격자(12)를 고른다', () => {
  // 회귀 테스트: 경계가 적은 그림에서 2배 칸을 고르면 해상도가 절반으로 손실된다
  const W = 40, H = 56, img = L.createImage(W, H);
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) img.data.set([...c, 255], (y * W + x) * 4); };
  fill(6, 2, 34, 26, [255, 224, 200]); fill(6, 2, 34, 9, [60, 40, 30]);
  fill(14, 16, 15, 17, [30, 22, 38]); fill(25, 16, 26, 17, [30, 22, 38]);
  fill(10, 26, 30, 46, [255, 255, 255]); fill(12, 46, 18, 54, [40, 40, 90]); fill(22, 46, 28, 54, [40, 40, 90]);
  fill(11, 54, 19, 56, [20, 20, 20]); fill(21, 54, 29, 56, [20, 20, 20]);
  const src = L.removeEdgeBackground(fakeAiSource(img, 12, { size: 1024, offX: 271, offY: 180, noise: 0 })).image;
  const g = L.detectGrid(src);
  assert.equal(g.cell, 12);
});

test('detectGrid: 원래 크기 픽셀 아트는 cell=1', () => {
  assert.equal(L.detectGrid(logicalCharacter(64, 64)).cell, 1);
});

test('detectGrid: 부드러운 그라데이션은 gradientRatio가 높다', () => {
  const img = L.createImage(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; img.data[i] = x * 4; img.data[i + 1] = y * 4; img.data[i + 2] = 128; img.data[i + 3] = 255; }
  assert.ok(L.detectGrid(img).gradientRatio > 0.9);
  assert.ok(L.inspectImage(img).warnings.some((w) => w.includes('그라데이션')));
});

test('sampleCells: 노이즈가 있어도 격자 원본을 그대로 복원', () => {
  const logical = logicalCharacter(30, 40, 7);
  const src = fakeAiSource(logical, 8, { size: 340, offX: 13, offY: 6, noise: 8 }); // 30×8, 40×8 + 오프셋이 캔버스 안에 들어가야 함
  const out = L.sampleCells(src, { originX: 13, originY: 6, cell: 8, cols: 30, rows: 40 });
  let maxDiff = 0;
  for (let i = 0; i < out.data.length; i++) maxDiff = Math.max(maxDiff, Math.abs(out.data[i] - logical.data[i]));
  assert.ok(maxDiff <= 4, `최대 차이 ${maxDiff}`);
});

test('quantize: 색 수를 줄이고 고정 색은 그대로 남긴다', () => {
  const img = L.createImage(64, 1);
  for (let x = 0; x < 64; x++) { const i = x * 4; img.data[i] = x * 4; img.data[i + 1] = 255 - x * 4; img.data[i + 2] = 10; img.data[i + 3] = 255; }
  img.data[0] = 0xff; img.data[1] = 0xe0; img.data[2] = 0xc8; // 고정할 피부색
  const { image, palette } = L.quantize(img, 8, { locked: ['#ffe0c8'] });
  assert.ok(L.uniqueColors(image) <= 8);
  assert.ok(palette.includes('#ffe0c8'));
  assert.deepEqual([...image.data.slice(0, 3)], [0xff, 0xe0, 0xc8]);
});

test('findIsolatedPixels: 외톨이 픽셀만 보고', () => {
  const img = L.filledImage(5, 5, [10, 10, 10]);
  const i = (2 * 5 + 2) * 4; img.data[i] = 255;
  assert.deepEqual(L.findIsolatedPixels(img).map((p) => [p.x, p.y]), [[2, 2]]);
});

test('scaleNearest: 정수배만 허용하고 값은 복제', () => {
  const img = logicalCharacter(3, 2);
  const big = L.scaleNearest(img, 4);
  assert.equal(big.width, 12); assert.equal(big.height, 8);
  assert.deepEqual([...big.data.slice((7 * 12 + 11) * 4, (7 * 12 + 11) * 4 + 4)], [...img.data.slice((1 * 3 + 2) * 4, (1 * 3 + 2) * 4 + 4)]);
  assert.throws(() => L.scaleNearest(img, 2.5));
});

test('placeOnCanvas: 발 기준선과 가운데 정렬, 안 들어가면 예외', () => {
  const placed = L.placeOnCanvas(logicalCharacter(20, 58), { canvas: 64, footRow: 62 });
  const b = L.bbox(placed, 128);
  assert.equal(b.maxY, 62); assert.equal(b.minY, 5); assert.equal(b.minX, 22);
  assert.throws(() => L.placeOnCanvas(logicalCharacter(20, 70), { canvas: 64, footRow: 62 }));
});

const A64 = { id: 'A64', canvas: 64, masterScale: 4, gameScale: 2, footRow: 62, maxRows: 58, palette: null };
const B128 = { id: 'B128', canvas: 128, masterScale: 2, gameScale: 1, footRow: 125, maxRows: 116, palette: null };

test('processVariant: 원래 높이가 목표 이하면 손실 없이 격자 그대로, 마스터는 Y=20..251', () => {
  const logical = logicalCharacter(36, 58, 3);
  const src = L.removeEdgeBackground(fakeAiSource(logical, 12, { size: 900, offX: 17, offY: 9 })).image;
  const grid = L.detectGrid(src);
  const r = L.processVariant(src, grid, A64);
  assert.equal(r.info.mode, 'native-grid');
  assert.equal(r.info.downsampled, false);
  assert.equal(r.master.width, 256);
  const mb = L.bbox(r.master, 128);
  assert.equal(mb.minY, 20); assert.equal(mb.maxY, 251);
  assert.ok(Math.abs((mb.minX + mb.maxX) / 2 - 127.5) <= 3);
  assert.equal(r.info.gameDisplayHeightPx, 116);
  const alphas = new Set(); for (let i = 3; i < r.master.data.length; i += 4) alphas.add(r.master.data[i]);
  assert.deepEqual([...alphas].sort((a, b) => a - b), [0, 255]);
});

test('processVariant: 원래 높이가 목표보다 크면 목표 높이로 줄이고 손실을 표시', () => {
  const logical = logicalCharacter(50, 90, 4);
  const src = L.removeEdgeBackground(fakeAiSource(logical, 10, { size: 1000 })).image;
  const grid = L.detectGrid(src);
  const a = L.processVariant(src, grid, A64);
  assert.equal(a.info.mode, 'fit-target-height');
  assert.equal(a.info.downsampled, true);
  assert.ok(a.info.logicalCharacter.height <= 58);
  const b = L.processVariant(src, grid, B128);
  assert.equal(b.info.mode, 'native-grid');
  assert.equal(b.info.logicalCharacter.height, 90);
});

test('assembleSheet: 크기가 다르면 예외, 기준선 정렬은 세로로만 이동', () => {
  const f1 = L.createImage(8, 8), f2 = L.createImage(8, 8);
  f1.data[(7 * 8 + 3) * 4 + 3] = 255; f2.data[(5 * 8 + 3) * 4 + 3] = 255;
  const { sheet, shifts } = L.assembleSheet([f1, f2], { alignBaseline: true });
  assert.equal(sheet.width, 16); assert.deepEqual(shifts, [0, 2]);
  assert.equal(sheet.data[(7 * 16 + 11) * 4 + 3], 255);
  assert.throws(() => L.assembleSheet([f1, L.createImage(9, 8)]));
});

test('writePngNew: 기존 파일을 덮어쓰지 않는다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipe-'));
  const f = path.join(dir, 'a.png');
  L.writePngNew(f, logicalCharacter(2, 2));
  const before = fs.readFileSync(f);
  assert.throws(() => L.writePngNew(f, logicalCharacter(3, 3)), /EEXIST/);
  assert.deepEqual(fs.readFileSync(f), before);
  const back = L.readPng(f);
  assert.equal(back.width, 2); assert.equal(back.header.colorType, 6);
});

test('sliceGrid: 균등 칸으로 자르고 순서는 왼→오, 위→아래', () => {
  const sheet = L.createImage(4, 2);
  for (let i = 0; i < 8; i++) { sheet.data[i * 4] = i; sheet.data[i * 4 + 3] = 255; }
  const cells = L.sliceGrid(sheet, 2, 2);
  assert.equal(cells.length, 4);
  assert.equal(cells[0].width, 2); assert.equal(cells[0].height, 1);
  assert.deepEqual(cells.map((c) => c.data[0]), [0, 2, 4, 6]);
  assert.throws(() => L.sliceGrid(L.createImage(5, 2), 2, 1));
});

test('downscaleExact: 정확한 정수배 확대본만 손실 없이 되돌리고, 아니면 예외', () => {
  const small = logicalCharacter(5, 7, 9);
  assert.deepEqual([...L.downscaleExact(L.scaleNearest(small, 4), 4).data], [...small.data]);
  const broken = L.scaleNearest(small, 4); broken.data[0] ^= 1;
  assert.throws(() => L.downscaleExact(broken, 4), /정수배/);
});

test('alignFrames: 모든 프레임에 같은 이동을 적용해 상대 움직임은 보존', () => {
  const f1 = L.createImage(20, 30), f2 = L.createImage(20, 30);
  for (let y = 5; y <= 25; y++) { f1.data[(y * 20 + 8) * 4 + 3] = 255; }
  for (let y = 6; y <= 25; y++) { f2.data[(y * 20 + 8) * 4 + 3] = 255; } // 머리 1칸 내려감, 발은 같음
  const { frames, offset } = L.alignFrames([f1, f2], { canvas: 128, footRow: 125 });
  const b1 = L.bbox(frames[0], 128), b2 = L.bbox(frames[1], 128);
  assert.equal(b1.maxY, 125); assert.equal(b2.maxY, 125);
  assert.equal(b2.minY - b1.minY, 1);
  assert.equal(b1.minX, b2.minX);
  assert.equal(typeof offset.dx, 'number');
});

test('mapToPalette: 모든 불투명 픽셀을 주어진 팔레트의 가장 가까운 색으로', () => {
  const img = L.createImage(3, 1);
  img.data.set([250, 10, 10, 255, 12, 12, 240, 255, 0, 0, 0, 0]);
  const out = L.mapToPalette(img, ['#ff0000', '#0000ff', '#00ff00']);
  assert.deepEqual([...out.data], [255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 0, 0]);
  assert.equal(img.data[0], 250, '입력 불변');
});

test('headCenterX: 위쪽 30% 줄의 가로 중심', () => {
  const img = L.createImage(20, 20);
  for (let y = 0; y < 6; y++) for (let x = 4; x <= 10; x++) img.data[(y * 20 + x) * 4 + 3] = 255;   // 머리 4..10
  for (let y = 6; y < 20; y++) for (let x = 2; x <= 18; x++) img.data[(y * 20 + x) * 4 + 3] = 255;  // 몸(넓음)
  assert.equal(L.headCenterX(img), 7);
});

test('alignFramesByHead: 프레임마다 발=footRow, 머리 중심=anchorX', () => {
  const mk = (hx, h) => { const f = L.createImage(40, 40); for (let y = 40 - h; y < 40; y++) for (let x = hx - 3; x <= hx + 3; x++) f.data[(y * 40 + x) * 4 + 3] = 255; return f; };
  const { frames } = L.alignFramesByHead([mk(10, 20), mk(25, 22)], { canvas: 64, footRow: 60, anchorX: 32 });
  for (const f of frames) { const b = L.bbox(f, 128); assert.equal(b.maxY, 60); assert.equal(L.headCenterX(f), 32); }
  assert.equal(L.bbox(frames[1], 128).minY, L.bbox(frames[0], 128).minY - 2, '키 차이(몸 흔들림) 보존');
});

// 2026-11-12 cast-b128-p64-avg-v2: 면적평균 샘플링 (도트 강도 완화)
test('sampleCells method=area-average: 칸 안 불투명 픽셀의 알파 가중 평균색, 덮인 비율 절반 미만이면 투명', () => {
  const img = L.createImage(4, 2);
  const put = (x, y, c, a = 255) => { const i = (y * 4 + x) * 4; img.data.set([...c, a], i); };
  // 왼쪽 칸(2×2): 검정 3 + 흰색 1 → 최빈색은 검정, 평균은 64
  put(0, 0, [0, 0, 0]); put(1, 0, [0, 0, 0]); put(0, 1, [0, 0, 0]); put(1, 1, [255, 255, 255]);
  // 오른쪽 칸: 1픽셀만 불투명 → 덮인 비율 1/4 → 투명
  put(3, 1, [200, 0, 0]);
  const dom = L.sampleCells(img, { originX: 0, originY: 0, cell: 2, cols: 2, rows: 1 });
  const avg = L.sampleCells(img, { originX: 0, originY: 0, cell: 2, cols: 2, rows: 1, method: 'area-average' });
  assert.deepEqual([...dom.data.slice(0, 4)], [0, 0, 0, 255]);
  assert.deepEqual([...avg.data.slice(0, 4)], [64, 64, 64, 255]);
  assert.equal(avg.data[7], 0);
});

test('sampleCells method=area-average: 반투명 가장자리 색이 어두워지지 않는다 (알파 가중)', () => {
  const img = L.createImage(2, 1);
  img.data.set([255, 200, 100, 255, 0, 0, 0, 10]);  // 거의 투명한 검정은 색에 거의 영향 없음
  const out = L.sampleCells(img, { originX: 0, originY: 0, cell: 2, cols: 1, rows: 1, method: 'area-average' });
  // 덮인 비율 (255+10)/510 ≈ 0.52 → 불투명. 색은 알파 가중이라 거의 원래 색 (단순 평균이면 128,100,50)
  assert.deepEqual([...out.data], [245, 192, 96, 255]);
});

test('sampleCells: 알 수 없는 method는 거부', () => {
  const img = L.createImage(2, 2);
  assert.throws(() => L.sampleCells(img, { originX: 0, originY: 0, cell: 2, cols: 1, rows: 1, method: 'blur' }));
});

/**
 * 캐릭터 후처리 파이프라인 공용 함수 (AI 원본 → 게임용 픽셀 스프라이트).
 *
 * 설계 원칙
 * - 순수 함수: 입력 이미지를 바꾸지 않고 항상 새 이미지를 돌려준다 (비파괴).
 * - 파일 쓰기는 writePngNew 하나로만 하며, 이미 있는 파일은 절대 덮어쓰지 않는다 (flag 'wx').
 * - 이미지 형식: { width, height, data: Uint8Array(RGBA) }
 * - 의존성: 기존 검증기와 같은 pngjs만 사용 (새 라이브러리 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PNG } from 'pngjs';

// ---------- 기본 이미지 도구 ----------

export function createImage(width, height) {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

export function cloneImage(img) {
  return { width: img.width, height: img.height, data: new Uint8Array(img.data) };
}

const idx = (img, x, y) => (y * img.width + x) * 4;

/** PNG를 RGBA로 읽는다. header에는 원본 파일의 비트 깊이·색 형식(IHDR)을 담는다 */
export function readPng(file) {
  const buf = fs.readFileSync(file);
  const png = PNG.sync.read(buf);
  return {
    width: png.width,
    height: png.height,
    data: new Uint8Array(png.data),
    header: { bitDepth: buf[24], colorType: buf[25] },
  };
}

/** 새 파일로만 저장한다. 같은 경로가 있으면 예외 (원본·승인본 보호) */
export function writePngNew(file, img) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const png = new PNG({ width: img.width, height: img.height, colorType: 6 });
  png.data = Buffer.from(img.data);
  fs.writeFileSync(file, PNG.sync.write(png, { colorType: 6 }), { flag: 'wx' });
}

export function writeJsonNew(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n', { flag: 'wx' });
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export const hex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
export function parseHex(s) {
  const m = /^#?([0-9a-f]{6})$/i.exec(s);
  if (!m) throw new Error(`잘못된 색상 값: ${s}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------- 검사 (읽기 전용) ----------

/** 알파 값 분포: 완전 투명·완전 불투명·반투명 개수 */
export function alphaStats(img) {
  let transparent = 0, opaque = 0, partial = 0;
  for (let i = 3; i < img.data.length; i += 4) {
    const a = img.data[i];
    if (a === 0) transparent++; else if (a === 255) opaque++; else partial++;
  }
  const total = img.width * img.height;
  return { transparent, opaque, partial, hasTransparency: (transparent + partial) / total >= 0.01 };
}

/** alpha ≥ alphaMin 인 픽셀의 경계 상자 (없으면 null) */
export function bbox(img, alphaMin = 1) {
  let minX = img.width, minY = img.height, maxX = -1, maxY = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    if (img.data[idx(img, x, y) + 3] >= alphaMin) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  return maxX < 0 ? null : { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** 불투명 픽셀의 고유 색 수 */
export function uniqueColors(img, alphaMin = 128) {
  const set = new Set();
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] >= alphaMin) set.add((img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2]);
  }
  return set.size;
}

/**
 * 겉보기 픽셀 격자 감지.
 * AI가 만든 "픽셀 아트"는 보통 큰 이미지 위에 N×N 덩어리로 그려진다.
 * 색이 바뀌는 경계가 일정 간격(cell)과 위치(offset)에 몰리는지 점수를 매겨 찾는다.
 * - 정수배 격자만 감지한다. 찾지 못하면 cell=1 (이미 원래 크기이거나 격자가 불규칙함).
 * - gradientRatio: 이웃 픽셀이 "조금만" 다른 비율. 높으면 부드러운 그라데이션/안티앨리어싱 → 아트 재생성 권장.
 */
export function detectGrid(img, { minCell = 2, maxCell = 32, diffThreshold = 24 } = {}) {
  const { width: w, height: h, data: d } = img;
  const colEdges = new Float64Array(w), rowEdges = new Float64Array(h);
  let pairs = 0, softPairs = 0;
  const compare = (i, j) => {
    const ai = d[i + 3] >= 128, aj = d[j + 3] >= 128;
    if (ai !== aj) return 2;
    if (!ai) return 0;
    pairs++;
    const dist = Math.hypot(d[i] - d[j], d[i + 1] - d[j + 1], d[i + 2] - d[j + 2]);
    if (dist > diffThreshold) return 2;
    if (dist > 0) { softPairs++; return 1; }
    return 0;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (x > 0 && compare(i, i - 4) === 2) colEdges[x]++;
    if (y > 0 && compare(i, i - w * 4) === 2) rowEdges[y]++;
  }
  const gradientRatio = pairs ? softPairs / pairs : 0;
  const bestOffset = (edges, s) => {
    let total = 0; const sums = new Float64Array(s);
    for (let k = 0; k < edges.length; k++) { sums[k % s] += edges[k]; total += edges[k]; }
    let offset = 0;
    for (let o = 1; o < s; o++) if (sums[o] > sums[offset]) offset = o;
    return { score: total ? sums[offset] / total : 0, offset };
  };
  const candidates = [];
  for (let s = minCell; s <= Math.min(maxCell, Math.floor(Math.min(w, h) / 4)); s++) {
    const bx = bestOffset(colEdges, s), by = bestOffset(rowEdges, s);
    candidates.push({ cell: s, score: (bx.score + by.score) / 2, offsetX: bx.offset, offsetY: by.offset });
  }
  const maxScore = Math.max(0, ...candidates.map((c) => c.score));
  // 진짜 격자의 약수(예: 8의 4, 2)도 경계 점수가 높으므로 큰 칸부터 본다.
  // 단, 경계가 적은 그림에서는 격자의 배수(예: 12의 24)도 점수가 높다.
  // → 칸을 소수 p로 나눈 중간 위치에도 경계가 꽤 있으면(더 촘촘한 격자가 있다는 뜻) 그 칸은 버린다.
  const subgridShare = (edges, s, offset) => {
    let on = 0, sub = 0;
    for (let k = 0; k < edges.length; k++) {
      const r = ((k - offset) % s + s) % s;
      if (r === 0) { on += edges[k]; continue; }
      for (const p of [2, 3, 5, 7]) if (s % p === 0 && r % (s / p) === 0) { sub += edges[k]; break; }
    }
    return on ? sub / on : 1;
  };
  const qualified = candidates.filter((c) => c.score >= 0.6 && c.score >= 0.85 * maxScore).reverse();
  let chosen = null;
  for (const c of qualified) {
    c.subgrid = Math.max(subgridShare(colEdges, c.cell, c.offsetX), subgridShare(rowEdges, c.cell, c.offsetY));
    if (c.subgrid < 0.1) { chosen = c; break; }
  }
  const top = [...candidates].sort((a, b) => b.score - a.score).slice(0, 5)
    .map((c) => ({ ...c, score: +c.score.toFixed(3) }));
  if (!chosen) return { cell: 1, offsetX: 0, offsetY: 0, confidence: 0, gradientRatio, top };
  return { cell: chosen.cell, offsetX: chosen.offsetX, offsetY: chosen.offsetY, confidence: +chosen.score.toFixed(3), subgridShare: +chosen.subgrid.toFixed(3), gradientRatio, top };
}

/** 원본 검사 결과 한 묶음 (inspect-source, register-source, process-candidate 공용) */
export function inspectImage(img) {
  const box = bbox(img, 128);
  const grid = detectGrid(removeEdgeBackground(img).image); // 배경 제거는 메모리에서만 (파일 변경 없음)
  const warnings = [];
  if (!alphaStats(img).hasTransparency) warnings.push('투명 배경이 없음: 가장자리 단색 배경 제거가 필요');
  if (grid.cell === 1) warnings.push('정수배 픽셀 격자를 찾지 못함: 목표 높이 기준 샘플링으로 처리 (손실 가능)');
  if (grid.gradientRatio > 0.25) warnings.push(`부드러운 그라데이션 비율 ${(grid.gradientRatio * 100).toFixed(1)}%: 아트 재생성 검토 권장`);
  return {
    width: img.width,
    height: img.height,
    header: img.header ?? null,
    alpha: alphaStats(img),
    bbox: box,
    opaqueColors: uniqueColors(img),
    grid,
    nativeCharacterSize: box && grid.cell > 1
      ? { width: +(box.width / grid.cell).toFixed(1), height: +(box.height / grid.cell).toFixed(1) } : null,
    warnings,
  };
}

// ---------- 변환 (항상 새 이미지 반환) ----------

/**
 * 가장자리와 이어진 단색 배경만 투명하게 만든다 (flood fill).
 * 같은 색이라도 외곽선 안쪽(흰 옷, 하이라이트)은 이어져 있지 않으므로 지워지지 않는다.
 * 원본에 이미 투명 배경이 있으면 건드리지 않는다.
 */
export function removeEdgeBackground(img, { tolerance = 32, minBorderShare = 0.5 } = {}) {
  if (alphaStats(img).hasTransparency) return { image: cloneImage(img), removed: 0, skipped: 'source-has-transparency' };
  const { width: w, height: h, data: d } = img;
  const counts = new Map();
  const border = [];
  for (let x = 0; x < w; x++) border.push([x, 0], [x, h - 1]);
  for (let y = 1; y < h - 1; y++) border.push([0, y], [w - 1, y]);
  for (const [x, y] of border) {
    const i = (y * w + x) * 4, key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const [bgKey, bgCount] = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (bgCount / border.length < minBorderShare) return { image: cloneImage(img), removed: 0, skipped: 'no-uniform-border' };
  const bg = [(bgKey >> 16) & 255, (bgKey >> 8) & 255, bgKey & 255];
  const out = cloneImage(img);
  const seen = new Uint8Array(w * h);
  const tol2 = tolerance * tolerance;
  const match = (p) => {
    const i = p * 4;
    return (d[i] - bg[0]) ** 2 + (d[i + 1] - bg[1]) ** 2 + (d[i + 2] - bg[2]) ** 2 <= tol2;
  };
  const stack = [];
  for (const [x, y] of border) { const p = y * w + x; if (!seen[p] && match(p)) { seen[p] = 1; stack.push(p); } }
  let removed = 0;
  while (stack.length) {
    const p = stack.pop();
    out.data[p * 4 + 3] = 0; removed++;
    const x = p % w, y = (p - x) / w;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const q = ny * w + nx;
      if (!seen[q] && match(q)) { seen[q] = 1; stack.push(q); }
    }
  }
  return { image: out, removed, skipped: null, backgroundColor: hex(...bg) };
}

/**
 * 칸(cell) 단위 대표색 샘플링으로 논리 해상도 이미지를 만든다.
 * - 평균색이 아니라 "가장 많이 나온 색 묶음"의 평균을 쓴다 → 경계가 섞이지 않고 계단 모양이 유지된다.
 * - 칸 안 불투명 픽셀이 절반 이하이면 투명.
 * - cell은 실수도 된다 (목표 높이에 맞출 때). 이 경우 손실이 생기므로 리포트에 남긴다.
 */
export function sampleCells(img, { originX, originY, cell, cols, rows, alphaMin = 128, bucketShift = 3, method = 'dominant' }) {
  if (method === 'area-average') return sampleCellsAverage(img, { originX, originY, cell, cols, rows });
  if (method !== 'dominant') throw new Error(`알 수 없는 샘플링 방식: ${method}`);
  const out = createImage(cols, rows);
  const d = img.data;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let x0 = Math.round(originX + c * cell), x1 = Math.round(originX + (c + 1) * cell);
    let y0 = Math.round(originY + r * cell), y1 = Math.round(originY + (r + 1) * cell);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(img.width, x1); y1 = Math.min(img.height, y1);
    if (x1 <= x0 || y1 <= y0) continue;
    let total = 0, opaque = 0;
    const buckets = new Map();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4;
      total++;
      if (d[i + 3] < alphaMin) continue;
      opaque++;
      const key = ((d[i] >> bucketShift) << 16) | ((d[i + 1] >> bucketShift) << 8) | (d[i + 2] >> bucketShift);
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { n: 0, r: 0, g: 0, b: 0 }));
      b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
    }
    if (opaque * 2 <= total) continue;
    let best = null;
    for (const b of buckets.values()) if (!best || b.n > best.n) best = b;
    const o = (r * cols + c) * 4;
    out.data[o] = Math.round(best.r / best.n);
    out.data[o + 1] = Math.round(best.g / best.n);
    out.data[o + 2] = Math.round(best.b / best.n);
    out.data[o + 3] = 255;
  }
  return out;
}

/**
 * 면적평균 샘플링 (cast-b128-p64-avg-v2, 2026-11-12 사용자 선택 C): 칸 안 픽셀의 알파 가중 평균색.
 * - 최빈색 방식보다 머리카락·얼굴 윤곽의 튀는 점이 줄어 "도트 강도"가 낮아진다 (색 섞임은 이후 quantize로 정리).
 * - 칸이 덮인 비율(알파 합 / (255 × 칸 픽셀 수))이 절반 이상이면 불투명, 아니면 투명.
 * - 반투명 가장자리 픽셀은 알파만큼만 색에 반영된다 (투명 배경의 검정이 섞여 테두리가 어두워지지 않게).
 */
export function sampleCellsAverage(img, { originX, originY, cell, cols, rows }) {
  const out = createImage(cols, rows);
  const d = img.data;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let x0 = Math.round(originX + c * cell), x1 = Math.round(originX + (c + 1) * cell);
    let y0 = Math.round(originY + r * cell), y1 = Math.round(originY + (r + 1) * cell);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(img.width, x1); y1 = Math.min(img.height, y1);
    if (x1 <= x0 || y1 <= y0) continue;
    let total = 0, aSum = 0, rS = 0, gS = 0, bS = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4, a = d[i + 3];
      total++; aSum += a; rS += d[i] * a; gS += d[i + 1] * a; bS += d[i + 2] * a;
    }
    if (aSum * 2 < total * 255) continue;
    const o = (r * cols + c) * 4;
    out.data[o] = Math.round(rS / aSum);
    out.data[o + 1] = Math.round(gS / aSum);
    out.data[o + 2] = Math.round(bS / aSum);
    out.data[o + 3] = 255;
  }
  return out;
}

/** 알파를 0/255로 정리 (최종 출력 규격) */
export function binarizeAlpha(img, threshold = 128) {
  const out = cloneImage(img);
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = out.data[i] >= threshold ? 255 : 0;
  return out;
}

/**
 * 색 수 줄이기 (가중 median cut, 디더링 없음).
 * locked 색은 팔레트에 반드시 그대로 들어간다 (피부·눈 등 정체성 색 보호용).
 */
export function quantize(img, maxColors, { locked = [] } = {}) {
  const counts = new Map();
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 128) continue;
    const key = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const lockedRgb = locked.map(parseHex);
  const colors = [...counts].map(([k, n]) => ({ c: [(k >> 16) & 255, (k >> 8) & 255, k & 255], n }));
  if (colors.length <= maxColors) return { image: cloneImage(img), palette: colors.map((x) => hex(...x.c)), reduced: false };
  const slots = Math.max(1, maxColors - lockedRgb.length);
  let boxes = [colors];
  const range = (box, ch) => { let lo = 255, hi = 0; for (const x of box) { lo = Math.min(lo, x.c[ch]); hi = Math.max(hi, x.c[ch]); } return hi - lo; };
  while (boxes.length < slots) {
    let bi = -1, bestScore = -1, bestCh = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const n = box.reduce((s, x) => s + x.n, 0);
      for (let ch = 0; ch < 3; ch++) { const sc = range(box, ch) * n; if (sc > bestScore) { bestScore = sc; bi = i; bestCh = ch; } }
    });
    if (bi < 0 || bestScore <= 0) break;
    const box = [...boxes[bi]].sort((a, b) => a.c[bestCh] - b.c[bestCh]);
    const half = box.reduce((s, x) => s + x.n, 0) / 2;
    let acc = 0, cut = 1;
    for (let i = 0; i < box.length - 1; i++) { acc += box[i].n; if (acc >= half) { cut = i + 1; break; } cut = i + 1; }
    boxes.splice(bi, 1, box.slice(0, cut), box.slice(cut));
  }
  const palette = boxes.map((box) => {
    const n = box.reduce((s, x) => s + x.n, 0);
    return [0, 1, 2].map((ch) => Math.round(box.reduce((s, x) => s + x.c[ch] * x.n, 0) / n));
  }).concat(lockedRgb);
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] < 128) continue;
    let best = palette[0], bd = Infinity;
    for (const p of palette) {
      const dd = (out.data[i] - p[0]) ** 2 + (out.data[i + 1] - p[1]) ** 2 + (out.data[i + 2] - p[2]) ** 2;
      if (dd < bd) { bd = dd; best = p; }
    }
    out.data[i] = best[0]; out.data[i + 1] = best[1]; out.data[i + 2] = best[2];
  }
  return { image: out, palette: palette.map((p) => hex(...p)), reduced: true };
}

/** 주변 8칸과 색이 모두 다른 외톨이 픽셀 목록 (보고 전용: 눈 하이라이트일 수 있으므로 자동 삭제 안 함) */
export function findIsolatedPixels(img) {
  const list = [];
  const same = (i, j) => img.data[i + 3] === img.data[j + 3] && (img.data[i + 3] === 0 ||
    (img.data[i] === img.data[j] && img.data[i + 1] === img.data[j + 1] && img.data[i + 2] === img.data[j + 2]));
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = idx(img, x, y);
    if (img.data[i + 3] < 128) continue;
    let alone = true;
    for (let dy = -1; dy <= 1 && alone; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= img.width || ny >= img.height) continue;
      if (same(i, idx(img, nx, ny))) { alone = false; break; }
    }
    if (alone) list.push({ x, y, color: hex(img.data[i], img.data[i + 1], img.data[i + 2]) });
  }
  return list;
}

/** 정수배 최근접 확대 */
export function scaleNearest(img, factor) {
  if (!Number.isInteger(factor) || factor < 1) throw new Error(`정수 배율만 허용: ${factor}`);
  const out = createImage(img.width * factor, img.height * factor);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const s = idx(img, Math.floor(x / factor), Math.floor(y / factor)), o = idx(out, x, y);
    out.data[o] = img.data[s]; out.data[o + 1] = img.data[s + 1]; out.data[o + 2] = img.data[s + 2]; out.data[o + 3] = img.data[s + 3];
  }
  return out;
}

/** 보기 전용 최근접 축소/확대 (비교표의 원본 미리보기용, 게임 에셋에는 쓰지 않음) */
export function resizeNearestForPreview(img, width, height) {
  const out = createImage(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const s = idx(img, Math.min(img.width - 1, Math.floor(((x + 0.5) * img.width) / width)), Math.min(img.height - 1, Math.floor(((y + 0.5) * img.height) / height)));
    const o = idx(out, x, y);
    for (let k = 0; k < 4; k++) out.data[o + k] = img.data[s + k];
  }
  return out;
}

export function crop(img, box) {
  const out = createImage(box.width, box.height);
  for (let y = 0; y < box.height; y++) for (let x = 0; x < box.width; x++) {
    const s = idx(img, box.minX + x, box.minY + y), o = idx(out, x, y);
    for (let k = 0; k < 4; k++) out.data[o + k] = img.data[s + k];
  }
  return out;
}

/** dst 위에 src를 (x, y)에 알파 합성 (새 이미지 반환하지 않고 dst를 채움: 새로 만든 캔버스에만 사용) */
export function blit(dst, src, ox, oy) {
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const dx = ox + x, dy = oy + y;
    if (dx < 0 || dy < 0 || dx >= dst.width || dy >= dst.height) continue;
    const s = idx(src, x, y), o = idx(dst, dx, dy), a = src.data[s + 3] / 255;
    if (a === 0) continue;
    for (let k = 0; k < 3; k++) dst.data[o + k] = Math.round(src.data[s + k] * a + dst.data[o + k] * (1 - a));
    dst.data[o + 3] = Math.max(dst.data[o + 3], src.data[s + 3]);
  }
}

export function filledImage(width, height, rgb) {
  const img = createImage(width, height);
  for (let i = 0; i < img.data.length; i += 4) { img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255; }
  return img;
}

/**
 * 논리 캔버스에 배치: 캐릭터를 경계 상자로 자른 뒤 가로 가운데, 발 최하단을 footRow에 맞춘다.
 * 크기를 바꾸지 않는다. 들어가지 않으면 예외.
 */
export function placeOnCanvas(sprite, { canvas, footRow }) {
  const box = bbox(sprite, 128);
  if (!box) throw new Error('보이는 픽셀이 없습니다');
  if (box.width > canvas || box.height > footRow + 1) {
    throw new Error(`캔버스 ${canvas}에 들어가지 않음: 캐릭터 ${box.width}×${box.height}, 발 기준 ${footRow}`);
  }
  const out = createImage(canvas, canvas);
  blit(out, crop(sprite, box), Math.round((canvas - box.width) / 2), footRow - box.height + 1);
  return out;
}

/**
 * 변형 하나(A64, B128 등) 처리: 원본(배경 정리 완료) → 논리 스프라이트 → 256 마스터 → 게임 표시 미리보기.
 * - 감지된 격자의 원래 높이가 목표 줄 수 이하이면 격자 그대로 샘플링 (손실 없음).
 * - 넘으면 목표 줄 수에 맞춰 칸 크기를 키워 샘플링 (손실 있음 → info.downsampled=true).
 */
export function processVariant(source, grid, variant, { alphaMin = 128, bucketShift = 3, displayBackground = '#1d2547', method = 'dominant' } = {}) {
  const box = bbox(source, alphaMin);
  if (!box) throw new Error('원본에 보이는 픽셀이 없습니다');
  const maxCols = variant.canvas - 2;
  let cell, originX, originY, mode;
  const nativeRows = grid.cell > 1 ? box.height / grid.cell : null;
  const nativeCols = grid.cell > 1 ? box.width / grid.cell : null;
  if (nativeRows !== null && nativeRows <= variant.maxRows && nativeCols <= maxCols) {
    cell = grid.cell; mode = 'native-grid';
    originX = grid.offsetX + Math.floor((box.minX - grid.offsetX) / cell) * cell;
    originY = grid.offsetY + Math.floor((box.minY - grid.offsetY) / cell) * cell;
  } else {
    cell = Math.max(box.height / variant.maxRows, box.width / maxCols); mode = 'fit-target-height';
    originX = box.minX;
    originY = box.maxY + 1 - Math.ceil(box.height / cell) * cell; // 발 기준으로 칸을 맞춘다
  }
  const cols = Math.ceil((box.maxX + 1 - originX) / cell);
  const rows = Math.ceil((box.maxY + 1 - originY) / cell);
  let logicalChar = binarizeAlpha(sampleCells(source, { originX, originY, cell, cols, rows, alphaMin, bucketShift, method }));
  let palette = null;
  if (variant.palette) {
    const q = quantize(logicalChar, variant.palette.maxColors, { locked: variant.palette.locked ?? [] });
    logicalChar = q.image; palette = q.palette;
  }
  const logical = placeOnCanvas(logicalChar, { canvas: variant.canvas, footRow: variant.footRow });
  const master = scaleNearest(logical, variant.masterScale);
  if (master.width !== 256) throw new Error(`마스터가 256이 아님: ${variant.canvas}×${variant.masterScale}`);
  const display = filledImage(variant.canvas * variant.gameScale, variant.canvas * variant.gameScale, parseHex(displayBackground));
  blit(display, scaleNearest(logical, variant.gameScale), 0, 0);
  const charBox = bbox(logical, 128);
  return {
    logical, master, display,
    info: {
      variant: variant.id,
      mode,
      sampling: method,
      cell: +cell.toFixed(3),
      downsampled: mode === 'fit-target-height' && nativeRows !== null,
      nativeRows: nativeRows === null ? null : +nativeRows.toFixed(1),
      logicalCharacter: { width: charBox.width, height: charBox.height, top: charBox.minY, foot: charBox.maxY },
      gameDisplayHeightPx: charBox.height * variant.gameScale,
      colors: uniqueColors(logical),
      palette,
      isolatedPixels: findIsolatedPixels(logical),
    },
  };
}

/**
 * 프레임 묶음 → 가로 스프라이트 시트.
 * 모든 프레임은 같은 크기여야 한다. alignBaseline이면 각 프레임의 발 최하단을 같은 줄에 맞춘다(세로 이동만).
 */
export function assembleSheet(frames, { alignBaseline = false } = {}) {
  if (!frames.length) throw new Error('프레임이 없습니다');
  const { width, height } = frames[0];
  frames.forEach((f, i) => { if (f.width !== width || f.height !== height) throw new Error(`프레임 ${i} 크기가 다름: ${f.width}×${f.height}`); });
  const boxes = frames.map((f) => bbox(f, 128));
  const baseline = Math.max(...boxes.map((b) => (b ? b.maxY : 0)));
  const sheet = createImage(width * frames.length, height);
  const shifts = frames.map((f, i) => {
    const dy = alignBaseline && boxes[i] ? baseline - boxes[i].maxY : 0;
    blit(sheet, f, i * width, dy);
    return dy;
  });
  return { sheet, frameWidth: width, frameHeight: height, shifts, boxes };
}

// ---------- 애니메이션 시트 ----------

/** 시트를 cols×rows 균등 칸으로 자른다. 순서: 왼→오, 위→아래. 나누어떨어지지 않으면 예외 */
export function sliceGrid(sheet, cols, rows) {
  if (sheet.width % cols || sheet.height % rows) throw new Error(`시트 ${sheet.width}×${sheet.height}를 ${cols}×${rows} 칸으로 나눌 수 없음`);
  const w = sheet.width / cols, h = sheet.height / rows, cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(crop(sheet, { minX: c * w, minY: r * h, width: w, height: h }));
  return cells;
}

/**
 * 정확한 정수배(nearest) 확대본을 원래 크기로 되돌린다.
 * 모든 factor×factor 블록이 한 색이 아니면 예외 → 손실 있는 축소를 몰래 하지 않는다.
 */
export function downscaleExact(img, factor) {
  if (img.width % factor || img.height % factor) throw new Error(`정수배 축소 불가: ${img.width}×${img.height} / ${factor}`);
  const out = createImage(img.width / factor, img.height / factor);
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const s = idx(img, x * factor, y * factor);
    for (let dy = 0; dy < factor; dy++) for (let dx = 0; dx < factor; dx++) {
      const t = idx(img, x * factor + dx, y * factor + dy);
      for (let k = 0; k < 4; k++) if (img.data[t + k] !== img.data[s + k]) throw new Error(`정수배 확대본이 아님: (${x * factor + dx}, ${y * factor + dy})`);
    }
    const o = idx(out, x, y);
    for (let k = 0; k < 4; k++) out.data[o + k] = img.data[s + k];
  }
  return out;
}

/**
 * 여러 프레임을 같은 캔버스에 같은 이동량으로 배치한다.
 * 프레임 전체의 합친 경계 상자를 기준으로 가로 가운데·발(최하단)=footRow에 맞추므로
 * 프레임 사이의 상대 움직임(숨쉬기, 몸 흔들림)은 그대로 보존된다.
 */
export function alignFrames(frames, { canvas, footRow }) {
  const boxes = frames.map((f) => bbox(f, 128));
  if (boxes.some((b) => !b)) throw new Error('빈 프레임이 있습니다');
  const minX = Math.min(...boxes.map((b) => b.minX)), maxX = Math.max(...boxes.map((b) => b.maxX));
  const minY = Math.min(...boxes.map((b) => b.minY)), maxY = Math.max(...boxes.map((b) => b.maxY));
  const w = maxX - minX + 1, h = maxY - minY + 1;
  if (w > canvas || h > footRow + 1) throw new Error(`프레임이 캔버스 ${canvas}에 들어가지 않음: ${w}×${h}`);
  const dx = Math.round((canvas - w) / 2) - minX, dy = footRow - maxY;
  return {
    frames: frames.map((f) => { const out = createImage(canvas, canvas); blit(out, f, dx, dy); return out; }),
    offset: { dx, dy },
    unionBox: { minX, minY, maxX, maxY, width: w, height: h },
  };
}

/** 모든 불투명 픽셀을 팔레트(hex 목록)의 가장 가까운 색으로 바꾼다 — 프레임 간 색 깜빡임 방지 */
export function mapToPalette(img, paletteHex) {
  const pal = paletteHex.map(parseHex);
  const out = cloneImage(img);
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] < 128) continue;
    let best = pal[0], bd = Infinity;
    for (const p of pal) {
      const d = (out.data[i] - p[0]) ** 2 + (out.data[i + 1] - p[1]) ** 2 + (out.data[i + 2] - p[2]) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    out.data[i] = best[0]; out.data[i + 1] = best[1]; out.data[i + 2] = best[2];
  }
  return out;
}

/** 불투명 색 목록(hex) */
export function paletteOf(img) {
  const set = new Set();
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] >= 128) set.add(hex(img.data[i], img.data[i + 1], img.data[i + 2]));
  return [...set];
}

/** 머리 가로 중심: 캐릭터 위쪽 30% 줄의 불투명 픽셀 가로 범위 중심 (팔·다리 움직임에 흔들리지 않는 기준점) */
export function headCenterX(img) {
  const s = headSpan(img);
  return (s.minX + s.maxX) / 2;
}

/** 위쪽 30% 줄(머리)의 가로 범위와 너비 — 시트 간 축척 비교 기준 */
export function headSpan(img) {
  const b = bbox(img, 128);
  if (!b) throw new Error('보이는 픽셀이 없습니다');
  const rows = Math.max(1, Math.round(b.height * 0.3));
  let minX = Infinity, maxX = -1;
  for (let y = b.minY; y < b.minY + rows; y++) for (let x = b.minX; x <= b.maxX; x++) {
    if (img.data[idx(img, x, y) + 3] >= 128) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  }
  return { minX, maxX, width: maxX - minX + 1 };
}

/**
 * 걷기처럼 프레임마다 캐릭터 위치가 다를 수 있는 시트용 정렬.
 * 각 프레임의 발(최하단)을 footRow에, 머리 중심을 anchorX에 맞춘다 (Idle과 머리 위치가 같아져 전환이 자연스럽다).
 * 프레임 크기는 바꾸지 않으므로 몸 흔들림(키 차이)은 보존된다.
 */
export function alignFramesByHead(frames, { canvas, footRow, anchorX }) {
  const offsets = [];
  const out = frames.map((f) => {
    const b = bbox(f, 128);
    if (!b) throw new Error('빈 프레임이 있습니다');
    const dx = Math.round(anchorX - headCenterX(f)), dy = footRow - b.maxY;
    if (b.minX + dx < 0 || b.maxX + dx >= canvas || b.minY + dy < 0) throw new Error(`프레임이 캔버스 ${canvas}에 들어가지 않음`);
    const o = createImage(canvas, canvas); blit(o, f, dx, dy); offsets.push({ dx, dy });
    return o;
  });
  return { frames: out, offsets };
}

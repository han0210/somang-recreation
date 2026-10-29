/**
 * 픽셀 아트 "붓" 모음.
 * 데이브 더 다이버 같은 풍부한 질감을 코드로 내기 위한 기본기:
 * - 디더링(Bayer 4x4): 색과 색 사이를 점 패턴으로 섞어 계조를 표현
 * - 주기적 노이즈: 지형 실루엣을 자연스럽게, 타일 이음새 없이
 * - 음영 덩어리: 빛 방향에 따라 4단계 명암을 주는 나뭇잎·바위·구름의 기본형
 */
import { PixelBuffer } from './pixelBuffer';

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** 좌표별 디더링 임계값 (0~1) */
export function bayer(x: number, y: number): number {
  return (BAYER4[((Math.floor(y) & 3) << 2) | (Math.floor(x) & 3)]! + 0.5) / 16;
}

/**
 * t(0~1) 위치의 색을 여러 단계 중에서 고른다. 단계 사이는 디더링으로 섞는다.
 * @param tones 어두운→밝은(또는 위→아래) 순서의 색 목록
 */
export function pickTone(tones: readonly string[], t: number, x: number, y: number, band = 1): string {
  const f = Math.min(0.99999, Math.max(0, t)) * (tones.length - 1);
  const i = Math.floor(f);
  // band<1이면 경계 근처만 디더링하고 나머지는 단색 → 덜 지저분한 픽셀 덩어리
  const frac = band >= 1 ? f - i : Math.min(1, Math.max(0, (f - i - 0.5) / band + 0.5));
  return frac > bayer(x, y) ? tones[i + 1]! : tones[i]!;
}

/** 세로 그라디언트 (위: 첫 색 → 아래: 마지막 색) */
export function vGradient(buf: PixelBuffer, x0: number, y0: number, x1: number, y1: number, tones: readonly string[]): void {
  const span = Math.max(1, y1 - y0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) buf.set(x, y, pickTone(tones, (y - y0) / span, x, y));
}

/** 정수 해시 → 0~1 (결정적: 같은 입력이면 항상 같은 그림) */
export function hash(seed: number, i: number): number {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(seed | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * 1차원 값 노이즈. period(픽셀) 마다 정확히 반복되므로 가로 타일에 이음새가 없다.
 * @param cell 격자 간격(클수록 완만)
 */
export function noise(x: number, cell: number, seed: number, period: number): number {
  const n = Math.max(1, Math.round(period / cell));
  const fx = (x / period) * n;
  const i = Math.floor(fx);
  const f = fx - i;
  const wrap = (k: number) => ((k % n) + n) % n;
  const a = hash(seed, wrap(i));
  const b = hash(seed, wrap(i + 1));
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}

/** 여러 주파수 노이즈 합 (0~1) */
export function fbm(x: number, cell: number, seed: number, period: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let total = 0;
  let c = cell;
  for (let k = 0; k < octaves; k++) {
    value += noise(x, c, seed + k * 101, period) * amp;
    total += amp;
    amp *= 0.5;
    c = Math.max(2, c / 2);
  }
  return value / total;
}

/**
 * 지형 실루엣 채우기. 윗선은 top(x), 위→아래로 tones를 디더링.
 * @param depth tones 전체가 펼쳐지는 높이(픽셀)
 * @param rim 윗선 1px 하이라이트(역광 테두리)
 */
export function ridge(
  buf: PixelBuffer,
  top: (x: number) => number,
  bottom: number,
  tones: readonly string[],
  depth: number,
  rim?: string,
): void {
  for (let x = 0; x < buf.width; x++) {
    const t0 = Math.round(top(x));
    for (let y = Math.max(0, t0); y <= bottom; y++) {
      buf.set(x, y, y === t0 && rim ? rim : pickTone(tones, (y - t0) / depth, x, y));
    }
  }
}

/**
 * 빛 방향에 따라 명암이 들어간 타원 덩어리 (나뭇잎 뭉치, 바위, 구름, 덤불).
 * @param tones 어두운→밝은 순서 (보통 4단계)
 * @param light 빛이 오는 방향 [x, y] (예: 오른쪽 위 = [0.6, -0.8])
 * @param jitter 명암 경계에 섞는 잡음 정도 (잎사귀 질감)
 */
export function shadedBlob(
  buf: PixelBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tones: readonly string[],
  light: readonly [number, number],
  jitter = 0,
  seed = 0,
): void {
  for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
    const nx = dx / rx;
    const ny = dy / ry;
    const d = nx * nx + ny * ny;
    if (d > 1) continue;
    const nz = Math.sqrt(1 - d);
    const l = (nx * light[0] + ny * light[1]) * 0.8 + nz * 0.4;
    let t = (l + 0.3) / 1.1;
    if (jitter) t += (hash(seed, (cx + dx) * 7919 + (cy + dy) * 104729) - 0.5) * jitter;
    buf.set(cx + dx, cy + dy, pickTone(tones, t, cx + dx, cy + dy, 0.35));
  }
}

/** 채워진 다각형 (수정, 지붕, 깃발 등) */
export function polygon(buf: PixelBuffer, points: readonly (readonly [number, number])[], color: string | ((x: number, y: number) => string)): void {
  const ys = points.map((p) => p[1]);
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i]!;
      const [x2, y2] = points[(i + 1) % points.length]!;
      if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) {
        xs.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.round(xs[k]!); x < Math.round(xs[k + 1]!); x++) {
        buf.set(x, y, typeof color === 'string' ? color : color(x, y));
      }
    }
  }
}

/** 1px 선 (브레젠험) */
export function line(buf: PixelBuffer, x0: number, y0: number, x1: number, y1: number, color: string): void {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    buf.set(x, y, color);
    if (x === tx && y === ty) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

/** 0~1 결정적 난수 생성기 (그림 배치용) */
export function rng(seed: number): () => number {
  let i = 0;
  return () => hash(seed, i++);
}

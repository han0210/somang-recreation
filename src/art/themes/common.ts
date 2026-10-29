/** 여러 테마가 공유하는 소품 그리기 함수 */
import { hash, line, pickTone, polygon, rng, shadedBlob } from '../brush';
import { shade } from '../palette';
import { PixelBuffer } from '../pixelBuffer';

export const TILE = 480;
export const WIDE = 960; // 반복이 눈에 띄기 쉬운 가까운 레이어용 넓은 타일
export const LIGHT_TR: [number, number] = [0.6, -0.8]; // 오른쪽 위에서 오는 빛
export const LIGHT_TL: [number, number] = [-0.6, -0.8];

/** 잎이 풍성한 활엽수 */
export function leafyTree(
  buf: PixelBuffer, cx: number, groundY: number, height: number, radius: number,
  leaf: readonly string[], bark: readonly string[], seed: number,
): void {
  const r = rng(seed);
  const trunkTop = groundY - height * 0.5;
  // 줄기 (왼쪽 그림자 → 오른쪽 빛)
  for (let y = Math.round(trunkTop); y <= groundY; y++) {
    const flare = y > groundY - 6 ? Math.round((y - (groundY - 6)) * 0.8) : 0;
    const half = 4 + flare;
    for (let x = cx - half; x <= cx + half; x++) {
      const t = (x - (cx - half)) / (half * 2);
      buf.set(x, y, pickTone(bark, t, x, y));
    }
  }
  for (let i = 0; i < 6; i++) {
    const bx = cx - 2 + Math.floor(r() * 5);
    const by = Math.round(trunkTop + r() * (groundY - trunkTop - 8));
    line(buf, bx, by, bx, by + 3 + Math.floor(r() * 5), bark[0]!);
  }
  // 가지
  line(buf, cx, trunkTop + 10, cx - radius * 0.5, trunkTop - radius * 0.2, bark[1]!);
  line(buf, cx + 1, trunkTop + 6, cx + radius * 0.55, trunkTop - radius * 0.3, bark[1]!);
  // 잎 뭉치: 뒤(어두움) → 앞(밝음)
  const cy = trunkTop - radius * 0.35;
  const back = leaf.slice(0, -1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r();
    shadedBlob(buf, Math.round(cx + Math.cos(a) * radius * 0.75), Math.round(cy + Math.sin(a) * radius * 0.5),
      Math.round(radius * 0.5), Math.round(radius * 0.42), back, LIGHT_TR, 0.16, seed + i);
  }
  shadedBlob(buf, cx, Math.round(cy), radius, Math.round(radius * 0.78), leaf, LIGHT_TR, 0.16, seed + 50);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.9 + r() * Math.PI * 0.8;
    shadedBlob(buf, Math.round(cx + Math.cos(a) * radius * 0.6), Math.round(cy + Math.sin(a) * radius * 0.55),
      Math.round(radius * 0.42), Math.round(radius * 0.34), leaf, LIGHT_TR, 0.18, seed + 70 + i);
  }
  // 반짝이는 잎 끝
  const spark = leaf[leaf.length - 1]!;
  for (let i = 0; i < 14; i++) {
    buf.set(Math.round(cx + r() * radius * 0.9), Math.round(cy - radius * 0.8 + r() * radius * 0.6), spark);
  }
}

/** 풀잎 덤불 (전경·길가) */
export function grassClump(buf: PixelBuffer, cx: number, baseY: number, height: number, tones: readonly string[], seed: number, blades = 14): void {
  const r = rng(seed);
  for (let i = 0; i < blades; i++) {
    const x0 = cx + Math.round((r() - 0.5) * height * 0.9);
    const h = Math.round(height * (0.5 + r() * 0.5));
    const bend = (r() - 0.5) * height * 0.5;
    const tone = tones[Math.floor(r() * tones.length)]!;
    for (let k = 0; k <= h; k++) {
      const t = k / h;
      const x = Math.round(x0 + bend * t * t);
      buf.set(x, baseY - k, tone);
      if (k < h * 0.4) buf.set(x + 1, baseY - k, tone);
    }
  }
}

/** 꽃 (줄기 + 꽃잎) */
export function flower(buf: PixelBuffer, x: number, baseY: number, h: number, petal: string, center: string, stem: string): void {
  line(buf, x, baseY, x, baseY - h, stem);
  buf.set(x - 1, baseY - h, petal);
  buf.set(x + 1, baseY - h, petal);
  buf.set(x, baseY - h - 1, petal);
  buf.set(x, baseY - h + 1, petal);
  buf.set(x, baseY - h, center);
}

/** 수정 결정 (왼쪽 면 / 오른쪽 면 / 모서리 하이라이트) */
export function crystal(buf: PixelBuffer, x: number, baseY: number, h: number, w: number, tones: readonly string[], lean = 0): void {
  const tipX = x + lean;
  const tipY = baseY - h;
  const shoulder = baseY - h * 0.78;
  polygon(buf, [[x - w, baseY], [x - w, shoulder], [tipX, tipY], [x, baseY]], tones[1]!);
  polygon(buf, [[x, baseY], [tipX, tipY], [x + w, shoulder], [x + w, baseY]], tones[2]!);
  line(buf, tipX, tipY, x, baseY, tones[3]!);
  line(buf, x - w, shoulder, x - w, baseY, tones[0]!);
}

/** 바위 */
export function rock(buf: PixelBuffer, cx: number, baseY: number, rx: number, ry: number, tones: readonly string[], seed: number, light = LIGHT_TR): void {
  shadedBlob(buf, cx, baseY - ry + 1, rx, ry, tones, light, 0.2, seed);
  for (let x = cx - rx; x <= cx + rx; x++) for (let y = baseY + 1; y < baseY + ry; y++) buf.set(x, y, null);
}

/** 책 한 권의 책등 (3톤 + 띠) */
export function bookSpine(buf: PixelBuffer, x: number, bottom: number, w: number, h: number, base: string, light: string, dark: string, band: string): void {
  for (let yy = bottom - h + 1; yy <= bottom; yy++) {
    for (let xx = x; xx < x + w; xx++) buf.set(xx, yy, xx === x ? light : xx === x + w - 1 ? dark : base);
  }
  if (h > 8) {
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      buf.set(xx, bottom - h + 3, band);
      buf.set(xx, bottom - 3, band);
    }
  }
}

/** 랜덤 반점 (흙의 자갈, 별 등) */
export function speckle(buf: PixelBuffer, x0: number, y0: number, x1: number, y1: number, colors: readonly string[], count: number, seed: number): void {
  for (let i = 0; i < count; i++) {
    const x = x0 + Math.floor(hash(seed, i * 2) * (x1 - x0 + 1));
    const y = y0 + Math.floor(hash(seed, i * 2 + 1) * (y1 - y0 + 1));
    buf.set(x, y, colors[i % colors.length]!);
  }
}

/**
 * 나무 꼭대기들이 이어진 숲 띠. 각 수관을 음영 덩어리로 그려 입체감을 준다.
 * @param tones 어두운→밝은 잎 색
 */
export function crownLine(
  buf: PixelBuffer, baseY: number, amp: number, rMin: number, rMax: number,
  tones: readonly string[], trunk: string | null, seed: number,
): void {
  const r = rng(seed);
  const crowns: [number, number, number][] = [];
  for (let x = -rMax; x < buf.width + rMax;) {
    const rad = Math.round(rMin + r() * (rMax - rMin));
    crowns.push([x, Math.round(baseY - r() * amp), rad]);
    x += Math.round(rad * (0.9 + r() * 0.6));
  }
  // 몸통(아래쪽 채움): 숲 안쪽으로 갈수록 어두워짐
  const inner = [tones[0]!, shade(tones[0]!, -0.25), shade(tones[0]!, -0.45)];
  for (let x = 0; x < buf.width; x++) for (let y = baseY; y < buf.height; y++) buf.set(x, y, pickTone(inner, (y - baseY) / 70, x, y));
  if (trunk) {
    crowns.forEach(([cx, , rad], i) => {
      if (hash(seed, i) < 0.7) return;
      for (let y = baseY + 2; y < buf.height; y++) for (let x = cx - 1; x <= cx + (rad > 20 ? 1 : 0); x++) buf.set(x, y, pickTone([trunk, inner[2]!], (y - baseY) / 60, x, y));
    });
  }
  // 뒤쪽 수관부터 그려서 앞쪽이 덮도록 (y가 작은 = 높은 수관이 뒤)
  [...crowns].sort((a, b) => a[1] - b[1]).forEach(([cx, cy, rad], i) => {
    shadedBlob(buf, cx, cy, rad, Math.round(rad * 0.9), tones, LIGHT_TR, 0.16, seed + i);
    for (let y = cy; y < baseY + 2; y++) for (let x = cx - Math.round(rad * 0.8); x <= cx + Math.round(rad * 0.8); x++) {
      if (!buf.get(x, y)) buf.set(x, y, tones[0]!);
    }
  });
}

/**
 * 잎 뭉치 질감의 수관 (레퍼런스 숲 배경처럼 작은 잎 덩어리가 모여 큰 덩어리를 이루는 표현).
 * 빛 방향에 따라 각 잎 덩어리의 밝기 단계를 골라, 어두운 것부터 그려 밝은 것이 앞에 오게 한다.
 * @param ramp 어두운 → 밝은 6~7단계
 */
export function foliage(
  buf: PixelBuffer, cx: number, cy: number, rx: number, ry: number,
  ramp: readonly string[], light: readonly [number, number], seed: number, density = 1,
): void {
  const r = rng(seed);
  shadedBlob(buf, cx, cy, Math.round(rx * 0.92), Math.round(ry * 0.9), ramp.slice(0, 3), light, 0.1, seed);
  const count = Math.round(((rx * ry) / 16) * density);
  const clusters: { x: number; y: number; t: number; s: number }[] = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    const nx = Math.cos(a) * d;
    const ny = Math.sin(a) * d;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const bright = (nx * light[0] + ny * light[1]) * 0.75 + nz * 0.45 + (r() - 0.5) * 0.35;
    clusters.push({ x: Math.round(cx + nx * rx), y: Math.round(cy + ny * ry), t: Math.min(1, Math.max(0, (bright + 0.45) / 1.35)), s: 3 + Math.floor(r() * 4) });
  }
  clusters.sort((a, b) => a.t - b.t);
  for (const c of clusters) {
    const idx = Math.round(c.t * (ramp.length - 1));
    const local = [ramp[Math.max(0, idx - 2)]!, ramp[Math.max(0, idx - 1)]!, ramp[idx]!];
    shadedBlob(buf, c.x, c.y, c.s, Math.max(2, Math.round(c.s * 0.8)), local, light, 0.08, seed + c.x * 7 + c.y);
    // 잎 끝 (아래쪽 작은 돌기)
    buf.set(c.x - 1, c.y + Math.round(c.s * 0.8) + 1, local[0]!);
    buf.set(c.x + 2, c.y + Math.round(c.s * 0.8), local[0]!);
  }
}

/** 고사리 */
export function fern(buf: PixelBuffer, x: number, baseY: number, h: number, tones: readonly string[], dir: 1 | -1, seed: number): void {
  const r = rng(seed);
  for (let f = 0; f < 5; f++) {
    const ang = (-Math.PI / 2) + dir * (f - 2) * 0.38 + (r() - 0.5) * 0.2;
    const len = h * (0.6 + r() * 0.4);
    let px = x;
    let py = baseY;
    for (let k = 0; k < len; k++) {
      const bend = (k / len) * 0.9 * dir;
      px += Math.cos(ang + bend);
      py += Math.sin(ang + bend) * 0.95;
      buf.set(Math.round(px), Math.round(py), tones[1]!);
      if (k % 2 === 0 && k < len - 2) {
        const leaf = Math.max(1, Math.round((1 - k / len) * 4));
        for (let s = 1; s <= leaf; s++) {
          buf.set(Math.round(px - s * Math.sin(ang)), Math.round(py + s * Math.cos(ang) * 0.6 - s * 0.3), tones[k % 4 === 0 ? 2 : 1]!);
          buf.set(Math.round(px + s * Math.sin(ang)), Math.round(py - s * Math.cos(ang) * 0.6 - s * 0.3), tones[0]!);
        }
      }
    }
  }
}

/**
 * 빛 표현 도우미.
 * 픽셀 위에 부드러운 발광(가산 합성)을 얹는 방식은 데이브 더 다이버처럼
 * "픽셀 아트 + 부드러운 빛"의 대비로 화면을 풍성하게 만든다. (모두 2D 캔버스)
 */
import { bayer } from '../brush';
import { PixelBuffer } from '../pixelBuffer';

export interface Glow {
  x: number;
  y: number;
  r: number;
  color: string; // #rrggbb
  alpha: number;
}

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** 버퍼를 캔버스로 바꾸고 발광을 가산 합성. 래핑 버퍼면 이음새 양쪽에도 그린다. */
export function withGlows(buf: PixelBuffer, glows: readonly Glow[] = []): HTMLCanvasElement {
  const canvas = buf.toCanvas();
  if (!glows.length) return canvas;
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'lighter';
  const offsets = buf.wrapX ? [-buf.width, 0, buf.width] : [0];
  for (const g of glows) {
    for (const off of offsets) {
      const x = g.x + off;
      const grad = ctx.createRadialGradient(x, g.y, 0, x, g.y, g.r);
      grad.addColorStop(0, rgba(g.color, g.alpha));
      grad.addColorStop(0.45, rgba(g.color, g.alpha * 0.35));
      grad.addColorStop(1, rgba(g.color, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(x - g.r, g.y - g.r, g.r * 2, g.r * 2);
    }
  }
  return canvas;
}

/**
 * 비스듬한 빛줄기 캔버스 (화면 고정, Phaser에서 ADD 블렌드로 겹침).
 * @param slant 아래로 1px 내려갈 때 가로 이동량 (음수면 왼쪽 아래로)
 */
export function lightRays(
  width: number,
  height: number,
  shafts: readonly { x: number; w: number; alpha: number }[],
  slant: number,
  color: string,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  for (const base of shafts) for (const k of [0, 1, 2]) {
    const s = { x: base.x - k * 6, w: base.w + k * 12, alpha: base.alpha / (k + 1.5) };
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, rgba(color, s.alpha));
    grad.addColorStop(0.7, rgba(color, s.alpha * 0.35));
    grad.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x + s.w, 0);
    ctx.lineTo(s.x + s.w + slant * height, height);
    ctx.lineTo(s.x + slant * height * 1.1, height);
    ctx.closePath();
    ctx.fill();
  }
  return canvas;
}

/** 해·달처럼 디더링된 후광 원 */
export function ditherHalo(buf: PixelBuffer, cx: number, cy: number, r: number, color: string, strength = 0.6): void {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d >= 1) continue;
    if ((1 - d) * strength > bayer(x, y)) buf.set(x, y, color);
  }
}

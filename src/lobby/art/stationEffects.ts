/**
 * 로비의 움직이는 그림 (매 프레임 배경 위에 겹쳐 그림).
 * - 포털 소용돌이: 입구 아치 모양 안에서 도는 푸른 나선 (12프레임 미리 그림)
 * - 빛 번짐: 가로등·십자가·포털 둘레. 부드러운 그라데이션 대신 3~4단 픽셀 띠로 그려 픽셀아트 질감을 유지
 * - 물 반짝임: 폭포·강
 */
import { hash, pickTone } from '../../art/brush';
import { PixelBuffer } from '../../art/pixelBuffer';
import { PORTAL_X } from '../geometry';
import { LAYOUT, PORTAL_OPEN } from './stationScene';

export const SWIRL_FRAMES = 12;
const SWIRL = ['#2a2296', '#3236c0', '#3a58dc', '#3f80ee', '#53a8fa', '#7fd2fd', '#b8f2ff', '#eaffff'];

/** 입구 아치 영역 (포털 소용돌이가 그려지는 곳) */
export const OPENING = {
  x0: PORTAL_X - PORTAL_OPEN.r,
  y0: PORTAL_OPEN.cy - PORTAL_OPEN.r,
  w: PORTAL_OPEN.r * 2 + 1,
  h: LAYOUT.portal.openBottom - (PORTAL_OPEN.cy - PORTAL_OPEN.r),
} as const;

const inOpening = (x: number, y: number) => {
  const dx = x - PORTAL_OPEN.r;
  const dy = y - PORTAL_OPEN.r;
  return Math.abs(dx) <= PORTAL_OPEN.r && (dy >= 0 || dx * dx + dy * dy <= PORTAL_OPEN.r * PORTAL_OPEN.r);
};

/** 소용돌이 한 프레임 (입구 크기 버퍼, 바깥은 투명) */
export function drawSwirlFrame(frame: number): PixelBuffer {
  const b = new PixelBuffer(OPENING.w, OPENING.h);
  const cx = PORTAL_OPEN.r;
  const cy = OPENING.h * 0.55;
  const maxR = Math.hypot(PORTAL_OPEN.r, OPENING.h * 0.55);
  const phase = (frame / SWIRL_FRAMES) * Math.PI * 2;
  for (let y = 0; y < OPENING.h; y++) for (let x = 0; x < OPENING.w; x++) {
    if (!inOpening(x, y)) continue;
    const dx = x - cx;
    const dy = (y - cy) * 0.9;
    const r = Math.hypot(dx, dy) / maxR;
    const ang = Math.atan2(dy, dx);
    const arms = Math.sin(ang * 3 - r * 11 + phase) * 0.5 + 0.5; // 나선 팔 3개
    let t = (1 - r) * 0.62 + arms * 0.34 + (r < 0.12 ? 0.25 : 0);
    // 가장자리: 보라 테
    const edge = Math.min(x, OPENING.w - 1 - x, OPENING.h - 1 - y, y < PORTAL_OPEN.r ? PORTAL_OPEN.r - Math.hypot(x - cx, y - PORTAL_OPEN.r) : 99);
    if (edge < 2) t = 0.12;
    else if (edge < 4) t = Math.max(t, 0.5);
    b.set(x, y, pickTone(SWIRL, t, x, y, 0.55));
  }
  // 반짝이는 별가루
  for (let i = 0; i < 26; i++) {
    const a = hash(31, i) * Math.PI * 2 + phase * (0.6 + hash(32, i) * 0.6);
    const rr = 6 + hash(33, i) * (PORTAL_OPEN.r - 10);
    const x = Math.round(cx + Math.cos(a) * rr);
    const y = Math.round(cy + Math.sin(a) * rr * 1.05);
    if (!inOpening(x, y)) continue;
    b.set(x, y, '#ffffff');
    if (hash(34, i + frame) > 0.6) { b.set(x + 1, y, '#c8f8ff'); b.set(x - 1, y, '#c8f8ff'); b.set(x, y + 1, '#c8f8ff'); b.set(x, y - 1, '#c8f8ff'); }
  }
  return b;
}

/**
 * 픽셀 띠 모양의 빛 번짐 스프라이트 (가산 혼합으로 겹쳐 그림).
 * @param rgb 빛 색 'r,g,b'
 */
export function glowSprite(radius: number, rgb: string, strength = 0.5): HTMLCanvasElement {
  const size = radius * 2 + 1;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const steps = 4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x - radius, y - radius) / radius;
    if (d > 1) continue;
    const band = Math.ceil((1 - d) * steps) / steps; // 계단식
    ctx.fillStyle = `rgba(${rgb},${(band * band * strength).toFixed(3)})`;
    ctx.fillRect(x, y, 1, 1);
  }
  return canvas;
}

export interface StationEffects {
  draw(ctx: CanvasRenderingContext2D, now: number, portalReady: boolean): void;
}

export function createStationEffects(): StationEffects {
  const swirl = Array.from({ length: SWIRL_FRAMES }, (_, i) => drawSwirlFrame(i).toCanvas(1));
  const lampGlow = glowSprite(52, '255,190,100', 0.34);
  const lampGlowSmall = glowSprite(38, '255,190,100', 0.3);
  const crossGlow = glowSprite(36, '255,236,150', 0.32);
  const portalGlow = glowSprite(120, '110,150,255', 0.5);
  const readyGlow = glowSprite(120, '255,240,170', 0.4);
  const crossY = LAYOUT.portal.archTop - 30;
  return {
    draw(ctx, now, portalReady) {
      // 포털 소용돌이
      const f = Math.floor(now / 90) % SWIRL_FRAMES;
      ctx.drawImage(swirl[f]!, OPENING.x0, OPENING.y0);
      // 빛 (가산 혼합)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.85 + 0.15 * Math.sin(now / 500);
      ctx.globalAlpha = pulse;
      ctx.drawImage(portalReady ? readyGlow : portalGlow, PORTAL_X - 120, PORTAL_OPEN.cy - 100);
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(now / 700);
      ctx.drawImage(crossGlow, PORTAL_X - 40, crossY - 40);
      for (const [i, l] of LAYOUT.lamps.entries()) {
        ctx.globalAlpha = 0.86 + 0.14 * Math.sin(now / 260 + i * 1.9);
        const g = l.tall ? lampGlow : lampGlowSmall;
        ctx.drawImage(g, l.x - (g.width >> 1), l.top + 13 - (g.height >> 1));
      }
      ctx.restore();
      // 폭포·강 반짝임
      ctx.fillStyle = '#d8f0ff';
      for (let i = 0; i < 10; i++) {
        const y = 104 + ((now / 12 + i * 37) % 96);
        ctx.fillRect(743 + ((i * 3) % 9), Math.floor(y), 1, 3);
      }
      ctx.fillStyle = '#bfe6ff';
      for (const { cx, w } of LAYOUT.bridgeArches) {
        for (let i = 0; i < 6; i++) {
          const k = Math.floor(now / 400 + i * 13);
          const x = cx - w / 2 + 12 + (hash(91 + i, k) * (w - 24));
          const y = 500 + hash(97 + i, k) * 34;
          ctx.fillRect(Math.floor(x), Math.floor(y), 3, 1);
        }
      }
    },
  };
}

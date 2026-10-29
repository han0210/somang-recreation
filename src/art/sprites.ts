/** 보스·효과용 작은 스프라이트 */
import { shadedBlob } from './brush';
import { PAL, shade } from './palette';
import { PixelBuffer } from './pixelBuffer';

/** 최종 보스: '그림자 구름왕' (오리지널 디자인) 48x48 */
export function drawBoss(): PixelBuffer {
  const b = new PixelBuffer(48, 48);
  const body = '#7b4bb7';
  for (let y = 14; y < 46; y++) {
    const t = (y - 14) / 32;
    const half = Math.round(10 + Math.sin(t * Math.PI * 0.9) * 12);
    b.rect(24 - half, y, 23 + half, y, body);
  }
  b.circle(14, 44, 4, body);
  b.circle(24, 45, 4, body);
  b.circle(34, 44, 4, body);
  b.rect(12, 20, 20, 21, shade(body, 0.3));
  // 왕관
  b.rect(14, 8, 33, 13, '#f4c542');
  [[14, 4], [23, 2], [32, 4]].forEach(([x, y]) => b.rect(x!, y!, x! + 2, 8, '#f4c542'));
  b.rect(22, 9, 25, 11, '#e8554e');
  // 눈·눈썹·입
  b.rect(15, 24, 20, 29, PAL.white);
  b.rect(27, 24, 32, 29, PAL.white);
  b.rect(18, 26, 20, 29, '#d7263d');
  b.rect(27, 26, 29, 29, '#d7263d');
  b.spans([[22, 14, 16], [23, 17, 19], [23, 28, 30], [22, 31, 33]], PAL.outline);
  b.rect(17, 35, 30, 37, PAL.outline);
  b.rect(19, 36, 20, 38, PAL.white);
  b.rect(27, 36, 28, 38, PAL.white);
  b.outline(PAL.outline);
  return b;
}

/** 반짝이 7x7 */
export function drawSparkle(color = '#fff6a8'): PixelBuffer {
  const b = new PixelBuffer(7, 7);
  b.rect(3, 0, 3, 6, color);
  b.rect(0, 3, 6, 3, color);
  b.rect(2, 2, 4, 4, color);
  b.set(3, 3, '#ffffff');
  return b;
}

/** 레벨업 빛기둥 (아래가 밝고 위로 갈수록 사라짐, 가산 합성용) 22x150 */
export function drawLightPillar(): PixelBuffer {
  const w = 22;
  const h = 150;
  const b = new PixelBuffer(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fromBottom = (h - 1 - y) / h;
    const edge = Math.abs(x - (w - 1) / 2) / (w / 2);
    const strength = (1 - fromBottom) * (1 - edge * edge);
    if (strength <= 0.05) continue;
    const a = Math.round(Math.min(1, strength) * 200).toString(16).padStart(2, '0');
    b.set(x, y, `${edge < 0.25 ? '#ffffff' : edge < 0.6 ? '#fff3a0' : '#ffc83c'}${a}`);
  }
  return b;
}

/** 레벨업 리본 배너 72x16 (글자는 Phaser 텍스트로 위에 얹음) */
export function drawBanner(): PixelBuffer {
  const b = new PixelBuffer(72, 16);
  // 양쪽 꼬리
  for (const [x0, dir] of [[0, 1], [71, -1]] as const) {
    for (let i = 0; i < 10; i++) for (let y = 4; y < 15; y++) {
      if (i < 3 && Math.abs(y - 9) < 3 - i) continue;
      b.set(x0 + dir * i, y, i > 7 ? '#a8701a' : '#d99a1a');
    }
  }
  for (let y = 1; y < 13; y++) for (let x = 8; x < 64; x++) b.set(x, y, y < 3 ? '#fff0a0' : y > 10 ? '#d99a1a' : '#ffcc33');
  b.outline(PAL.outline);
  return b;
}

/** 배기 연기 8x8 */
export function drawPuff(): PixelBuffer {
  const b = new PixelBuffer(8, 8);
  shadedBlob(b, 4, 4, 3, 3, ['#8a8a96', '#b4b4c0', '#e2e2ea'], [-0.6, -0.8]);
  return b;
}

/** 단색 픽셀 (파티클용) */
export function drawDot(size: number): PixelBuffer {
  const b = new PixelBuffer(size, size);
  b.rect(0, 0, size - 1, size - 1, '#ffffff');
  return b;
}

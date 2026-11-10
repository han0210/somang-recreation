/**
 * Stage 3 엔딩 광장 — 크리스마스 밤 「마지막 교제」.
 *
 * 환경 그림은 public/assets/ending/ 아래 한 장의 순수 배경 레이어로 두고,
 * 초대장 문구·눈·전구 반짝임은 Canvas에서 별도로 그린다. 캐릭터와 이름표는
 * lobbyRenderer가 이 모듈 다음 레이어에 그리므로 승인 캐릭터 PNG를 변경하지 않는다.
 */
import { FONT } from '../shared/fonts';
import { K, PLACE } from './assets/lobbyArt';
import { WORLD_H, WORLD_W } from './geometry';

const W = Math.round(WORLD_W * K);
const H = Math.round(WORLD_H * K);

export const ENDING_BACKGROUND_URL = '/assets/ending/background/christmas-ending-plaza-v1.png';
export const ENDING_BACKGROUND_SIZE = { width: W, height: H } as const;

export interface EndingBanner { title: string; message: string; call: string }
export interface EndingArt { background: HTMLImageElement }

/** 초대장 영역. 캐릭터 머리·이름표보다 위이며 양쪽 기억 코너와 장터를 가리지 않는다. */
export const BANNER_BOX = { x: 414, y: 64, w: 844, h: 300 } as const;

let loading: Promise<EndingArt> | null = null;

/** 프로젝터·휴대폰이 같은 엔딩 배경을 한 번만 불러온다. */
export function loadEndingArt(url = ENDING_BACKGROUND_URL): Promise<EndingArt> {
  loading ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth !== W || image.naturalHeight !== H) {
        console.warn(`[ending] 배경 크기 ${image.naturalWidth}×${image.naturalHeight} (기대 ${W}×${H})`);
      }
      resolve({ background: image });
    };
    image.onerror = () => reject(new Error(`엔딩 광장 에셋을 불러오지 못했습니다: ${url}`));
    image.src = url;
  });
  loading.catch(() => { loading = null; });
  return loading;
}

export function drawEndingBackdrop(
  ctx: CanvasRenderingContext2D,
  banner: EndingBanner | null | undefined,
  now: number,
  art: EndingArt | null = null,
) {
  if (art) ctx.drawImage(art.background, 0, 0, W, H);
  else drawFallback(ctx);
  drawTwinkles(ctx, now);
  if (banner) drawBanner(ctx, banner);
  drawSnow(ctx, now);
}

/** 에셋 로드 실패 시에도 이동·단체 사진을 계속할 수 있는 단순 겨울 배경. */
function drawFallback(ctx: CanvasRenderingContext2D) {
  const ground = PLACE.walkY;
  const sky = ['#07162f', '#0b2450', '#12366a', '#1c4c83'];
  const band = Math.ceil(ground / sky.length);
  sky.forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(0, i * band, W, band + 1); });
  ctx.fillStyle = '#12273f';
  for (let x = 0; x < W; x += 96) {
    const h = 112 + ((x * 37) % 72);
    ctx.fillRect(x, ground - h, 90, h);
    ctx.fillStyle = '#f5c96b';
    for (let wx = x + 18; wx < x + 74; wx += 30) ctx.fillRect(wx, ground - h + 28, 12, 16);
    ctx.fillStyle = '#12273f';
  }
  ctx.fillStyle = '#6c7590';
  ctx.fillRect(0, ground, W, H - ground);
  ctx.fillStyle = '#e9eef4';
  ctx.fillRect(0, ground - 7, W, 9);
}

/** 배경 장식에만 얹는 작은 전구 반짝임. 캐릭터 이동 영역에는 만들지 않는다. */
function drawTwinkles(ctx: CanvasRenderingContext2D, now: number) {
  const points = [
    [118, 468], [168, 450], [257, 446], [355, 487],
    [554, 466], [618, 482], [785, 465], [951, 480], [1042, 461],
    [1189, 392], [1244, 347], [1283, 429], [1442, 378], [1534, 418],
  ] as const;
  const palette = ['#ffe9a8', '#ffd15c', '#fff8d8'];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i]!;
    const on = (Math.floor(now / 520) + i * 2) % 5 !== 0;
    ctx.globalAlpha = on ? 0.55 : 0.18;
    ctx.fillStyle = palette[i % palette.length]!;
    ctx.fillRect(x - 2, y - 2, 5, 5);
    if (on && i % 3 === 0) {
      ctx.fillRect(x - 5, y, 11, 1);
      ctx.fillRect(x, y - 5, 1, 11);
    }
  }
  ctx.restore();
}

/** 눈은 이름표·얼굴을 가리지 않도록 걷는 줄보다 충분히 위에서만 보인다. */
function drawSnow(ctx: CanvasRenderingContext2D, now: number) {
  const upperLimit = PLACE.walkY - 115;
  ctx.save();
  ctx.fillStyle = '#f4f8ff';
  for (let i = 0; i < 42; i++) {
    const speed = 8 + (i % 5) * 3;
    const x = (i * 137 + Math.floor(now / (42 + (i % 4) * 9)) * speed) % W;
    const y = (i * 83 + Math.floor(now / (76 + (i % 3) * 15)) * 3) % upperLimit;
    if (insideBanner(x, y)) continue;
    ctx.globalAlpha = 0.24 + (i % 4) * 0.08;
    const size = i % 7 === 0 ? 4 : 2;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

function insideBanner(x: number, y: number) {
  return x >= BANNER_BOX.x - 16 && x <= BANNER_BOX.x + BANNER_BOX.w + 16
    && y >= BANNER_BOX.y - 16 && y <= BANNER_BOX.y + BANNER_BOX.h + 16;
}

function drawBanner(ctx: CanvasRenderingContext2D, banner: EndingBanner) {
  const { x, y, w, h } = BANNER_BOX;
  ctx.save();

  // 기둥과 그림자
  ctx.fillStyle = 'rgba(3, 8, 18, 0.62)';
  ctx.fillRect(x - 20, y + 16, w + 40, h + 22);
  ctx.fillStyle = '#2a150d';
  ctx.fillRect(x - 18, y - 8, 18, h + 42);
  ctx.fillRect(x + w, y - 8, 18, h + 42);
  ctx.fillStyle = '#9a642d';
  ctx.fillRect(x - 14, y - 4, 6, h + 34);
  ctx.fillRect(x + w + 8, y - 4, 6, h + 34);

  // 눈 덮인 목재·금장 프레임
  ctx.fillStyle = '#27130c';
  ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  ctx.fillStyle = '#b57930';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#4c2517';
  ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  ctx.fillStyle = '#143c32';
  ctx.fillRect(x + 14, y + 14, w - 28, h - 28);
  ctx.fillStyle = '#f2efe5';
  ctx.fillRect(x - 6, y - 14, w + 12, 12);
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(x - 2 + i * Math.floor(w / 8), y - 8 + (i % 2) * 3, Math.floor(w / 10), 8);
  }

  // 상단 브랜드 띠
  ctx.fillStyle = '#8e2430';
  ctx.fillRect(x + 30, y + 20, w - 60, 40);
  ctx.fillStyle = '#d6a94b';
  ctx.fillRect(x + 30, y + 20, w - 60, 3);
  ctx.fillRect(x + 30, y + 57, w - 60, 3);
  drawText(ctx, 'PATIENCE OF HOPE', x + w / 2, y + 41, 20, '#fff1cf', 800, w - 90);

  // 중앙 초대장 판
  ctx.fillStyle = '#d6a94b';
  ctx.fillRect(x + 34, y + 70, w - 68, h - 98);
  ctx.fillStyle = '#fff3d7';
  ctx.fillRect(x + 40, y + 76, w - 80, h - 110);
  ctx.fillStyle = '#eed7a6';
  ctx.fillRect(x + 40, y + 76, w - 80, 3);

  // 제목은 데이터의 em dash를 시각적 줄바꿈으로 사용한다.
  const titleParts = banner.title.split(/\s*[—–-]\s*/).filter(Boolean);
  if (titleParts.length >= 2) {
    drawText(ctx, titleParts[0]!, x + w / 2, y + 108, 36, '#9d2430', 900, w - 120);
    drawText(ctx, titleParts.slice(1).join(' — '), x + w / 2, y + 144, 30, '#34251d', 900, w - 120);
  } else drawText(ctx, banner.title, x + w / 2, y + 126, 36, '#9d2430', 900, w - 120);

  const lines = banner.message.split('\n');
  lines.slice(0, 2).forEach((line, i) => drawText(ctx, line, x + w / 2, y + 188 + i * 29, 22, '#463228', 600, w - 130));
  drawText(ctx, banner.call, x + w / 2, y + h - 42, 28, '#b42d36', 900, w - 120);

  drawHolly(ctx, x + 18, y + 18, 1);
  drawHolly(ctx, x + w - 18, y + 18, -1);
  drawHolly(ctx, x + 18, y + h - 18, 1);
  drawHolly(ctx, x + w - 18, y + h - 18, -1);
  ctx.restore();
}

function drawHolly(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1) {
  ctx.fillStyle = '#2f7043';
  ctx.fillRect(x + dir * 2, y - 4, dir * 22, 8);
  ctx.fillRect(x + dir * 8, y - 12, dir * 8, 24);
  ctx.fillStyle = '#b82f38';
  ctx.fillRect(x - 3, y - 3, 7, 7);
  ctx.fillRect(x + dir * 6 - 3, y + 2, 7, 7);
  ctx.fillRect(x + dir * 4 - 3, y - 8, 7, 7);
}

function drawText(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight: number,
  maxWidth: number,
) {
  ctx.font = `${weight} ${size}px ${FONT.base}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, Math.round(x), Math.round(y), maxWidth);
}

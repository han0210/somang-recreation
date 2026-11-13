/**
 * 승인된 로비 에셋 (public/assets/lobby/, Codex 제작) 불러오기와 배치.
 *
 * 원본 파일은 그대로 두고, 브라우저 메모리에서만 기술 처리를 한다:
 *  - 알파 정리: 원본의 "불투명" 픽셀이 알파 240~254라 열차·UI가 3~6% 비쳐 보이고, 알파 1~15의 옅은 테두리가 있다.
 *    → 알파 ≥ 230은 255로, ≤ 20은 0으로 맞춘다 (모양·색은 그대로).
 *  - 잘라내기: 장식·UI 시트에서 각 그림을 측정된 경계로 잘라 쓴다.
 *  - 축소: 열차·포털·장식은 원본이 크므로 배치 크기로 한 번 미리 축소한다(고품질 보간).
 *    화면 전체는 원본 해상도(1672 × 941) 캔버스를 최근접(nearest) 확대로 그린다.
 * 그림을 새로 그리지 않는다. 글자(입장하기·소망역·SOMANG EXPRESS·이름·숫자)는 앱이 그린다.
 */

import { LEGACY_TRAIN, placeTrain, SX2 } from '../../art/somangExpressV2';
import { BOARDING_DOOR, orangeRoofUrl } from '../orangeRoof';

/** 배경·지형 원본 크기 = 로비 캔버스 해상도 */
export const ART_W = 1672;
export const ART_H = 941;
/** 게임 논리 좌표(960 × 540) → 에셋 픽셀 */
export const K = ART_W / 960;

export const ASSET_BASE = '/assets/lobby/';
export const FILES = {
  background: 'background/night-station-background.png',
  terrain: 'terrain/station-platform-layer.png',
  portal: 'portal/central-portal.png',
  decor: 'decor/station-decorations-sheet.png',
  ui: 'ui/lobby-ui-frames-sheet.png',
} as const;

/** 납품 크기 (다르면 경고) */
export const EXPECTED_SIZE: Record<keyof typeof FILES, [number, number]> = {
  background: [1672, 941], terrain: [1672, 941], portal: [1536, 1024], decor: [1536, 1024], ui: [1536, 1024],
};

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** 시트 안 그림 경계 (알파 > 128 연결 영역으로 측정, 원본 픽셀) */
export const SHEET = {
  lamp: [56, 70, 280, 961],
  stationSign: [362, 112, 1446, 433],
  vineLong: [678, 495, 949, 902],
  vineShort: [1008, 492, 1157, 834],
  vineCorner: [1208, 483, 1500, 787],
  planter: [350, 676, 768, 950],
  window: [1195, 745, 1391, 944],
  frameTitle: [32, 42, 840, 361],
  frameSmall: [941, 116, 1449, 298],
  frameDark: [69, 390, 1463, 638],
  frameParchment: [48, 683, 1087, 975],
  bubble: [1138, 742, 1488, 929],
  /** 예전 열차 그림(LEGACY_TRAIN) 안 몸체 경계 — 단계 사이 로비 열차 자리 계산에만 쓴다 (그림은 v2) */
  trainBody: [44, 101, 2129, 675],
  portalBody: [277, 55, 1259, 977],
} as const satisfies Record<string, Box>;

/**
 * 장면 배치 (에셋 픽셀, 1672 × 941 기준). 승인 미리보기(preview/lobby-approved-preview.png)의 구도를 따른다.
 * x, y = 그림 왼쪽 위, scale = 원본 대비 배율.
 */
export const PLACE = {
  /** 캐릭터 발이 닿는 줄 (지형 윗면 y 623 바로 아래) */
  walkY: 630,
  /** 단계 사이 로비 열차: 예전 그림의 배치(왼쪽 위 x 1190, y 271, 0.49배) — 몸체 폭·바퀴 줄을 v2 자리 계산에 그대로 쓴다 */
  train: { x: 1190, y: 271, scale: 0.49 },
  /** QR 패널이 보일 때도 간판·소용돌이가 보이도록 0.4 → 0.355 (약 11% 축소) */
  portal: { cx: 836, bottom: 628, scale: 0.355 },
  lamps: [{ cx: 78, bottom: 628 }, { cx: 1596, bottom: 628 }],
  lampScale: 0.218,
  stationSign: { x: 86, y: 318, scale: 0.2 },
  planters: [{ x: 4, bottom: 628 }, { x: 1590, bottom: 628 }],
  planterScale: 0.2,
  vines: [{ key: 'vineCorner', x: 150, y: 270, scale: 0.28 }, { key: 'vineShort', x: 1556, y: 286, scale: 0.3 }],
} as const;

/** 프로젝터 상단 UI 공통 윗줄 (에셋 픽셀): "입장 인원" 판과 QR 패널의 윗변이 이 줄에 맞는다 (게임 캔버스 기준) */
export const HUD_TOP = 18 * (1672 / 960);

/**
 * 프로젝터 QR 패널 (12시 방향 가운데, 1672 × 941 기준).
 * 너비는 승인 배치(qr-layout-report.md)의 320 그대로, 윗변은 입장 인원 판과 같은 줄(HUD_TOP).
 * 높이는 QR 크기를 줄이지 않고 패널 여백만 좁혀 334로 맞췄다 (QR 흰 여백 유지).
 */
export const QR_PANEL = { x: 676, y: HUD_TOP, w: 320, h: 334 } as const;

/** 포털 그림 안 "입장하기" 간판 판의 윗줄 (원본 포털 픽셀, 측정값 263~366행) */
export const PORTAL_SIGN_TOP = 263;

/** 포털 그림 안의 빈 간판 중심과 소용돌이 중심 (원본 포털 픽셀) */
export const PORTAL_SIGN_CENTER = { x: 768, y: 315 } as const;
export const PORTAL_SWIRL_CENTER = { x: 768, y: 600 } as const;

export interface Sprite {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
}

/**
 * 처음 로비 「주황색 지붕 소망역」 그림 (2026-11-12, orange-roof-approved-v1). 배치는 lobby/orangeRoof.ts (1920 기준).
 * 배경은 원본 그대로. 열차·문·계단·창은 소망호 v2(TrainV2Art).
 */
export interface OrangeRoofArt {
  background: HTMLImageElement;
}

/**
 * 단계 사이 로비의 소망호 v2 자리 (에셋 픽셀): 예전 몸체의 표시 폭·왼쪽 끝·바퀴 줄을 그대로 쓰고 높이·top만 v2 비율로.
 * (예전: 몸체 x 44–2129 × 0.49, 바퀴 674행 × 0.49 + 271)
 */
export const TRANSIT_TRAIN = placeTrain(
  (SHEET.trainBody[2] - SHEET.trainBody[0]) * PLACE.train.scale,
  PLACE.train.x + SHEET.trainBody[0] * PLACE.train.scale,
  PLACE.train.y + LEGACY_TRAIN.wheelBottom * PLACE.train.scale,
);

/** 소망호 classic v2 그림 (art/somangExpressV2) — 처음 로비·단계 사이 로비 공용 */
export interface TrainV2Art {
  body: HTMLImageElement;
  /** 탑승 문 (처음 로비, 열림) */
  doorOpen: HTMLImageElement;
  steps: HTMLImageElement;
  windowClip: HTMLImageElement;
  windowGlass: HTMLImageElement;
}

export interface LobbyArt {
  /** 처음 로비 (주황색 지붕 소망역). 단계 사이 로비는 아래 기존 그림 그대로 (열차만 v2) */
  orange: OrangeRoofArt;
  trainV2: TrainV2Art;
  background: HTMLCanvasElement;
  terrain: HTMLCanvasElement;
  portal: Sprite & { scale: number };
  lamps: Sprite[];
  stationSign: Sprite;
  planters: Sprite[];
  vines: Sprite[];
  /** UI 틀 (원본 크기, 잘라낸 것) — DOM에서 data URL로 사용 */
  frames: Record<'title' | 'small' | 'dark' | 'parchment' | 'bubble', HTMLCanvasElement>;
  warnings: string[];
}

/** 포털 배치 위치 계산 (순수 함수) */
export function portalPlacement(): { x: number; y: number; w: number; h: number; scale: number } {
  const [x0, , x1, y1] = SHEET.portalBody;
  const s = PLACE.portal.scale;
  const cx = ((x0 + x1) / 2) * s;
  return { x: Math.round(PLACE.portal.cx - cx), y: Math.round(PLACE.portal.bottom - y1 * s), w: Math.round(1536 * s), h: Math.round(1024 * s), scale: s };
}

/** 포털 간판 글자·소용돌이 중심 (에셋 픽셀) */
export function portalPoints() {
  const p = portalPlacement();
  return {
    sign: { x: p.x + PORTAL_SIGN_CENTER.x * p.scale, y: p.y + PORTAL_SIGN_CENTER.y * p.scale },
    swirl: { x: p.x + PORTAL_SWIRL_CENTER.x * p.scale, y: p.y + PORTAL_SWIRL_CENTER.y * p.scale },
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`로비 에셋을 불러오지 못했습니다: ${url}`));
    img.src = url;
  });
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** 알파 정리 (메모리 사본에만 적용) */
export function snapAlpha(data: Uint8ClampedArray): void {
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i]!;
    if (a >= 230) data[i] = 255;
    else if (a <= 20) data[i] = 0;
  }
}

function cleaned(img: HTMLImageElement | HTMLCanvasElement, box?: Box): HTMLCanvasElement {
  const [x0, y0, x1, y1] = box ?? [0, 0, img.width, img.height];
  const [c, ctx] = canvasOf(x1 - x0, y1 - y0);
  ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  snapAlpha(d.data);
  ctx.putImageData(d, 0, 0);
  return c;
}

/** 배치 크기로 한 번 미리 축소 (고품질 보간 후 알파 다시 정리) */
function scaled(src: HTMLCanvasElement, s: number): HTMLCanvasElement {
  const [c, ctx] = canvasOf(Math.max(1, Math.round(src.width * s)), Math.max(1, Math.round(src.height * s)));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** 처음 로비(주황색 지붕 소망역)를 그리는 데 필요한 그림만 (주황 지붕 배경 + 소망호 v2, 약 4MB) */
export type InitialLobbyArt = Pick<LobbyArt, 'orange' | 'trainV2'>;

let loadingInitial: Promise<InitialLobbyArt> | null = null;

/**
 * 처음 로비 그림만 먼저 불러온다 (2026-11-13: QR 동시 접속 때 휴대폰이 전체 16MB를 기다리지 않도록).
 * 전체 로비 그림(loadLobbyArt)도 이것부터 받으므로 같은 그림을 두 번 받지 않는다.
 */
export function loadInitialLobbyArt(): Promise<InitialLobbyArt> {
  loadingInitial ??= (async () => {
    const [orangeBg, v2Body, v2Door, v2Steps, v2Clip, v2Glass] = await Promise.all([
      loadImage(orangeRoofUrl('background')), loadImage(SX2.body), loadImage(SX2.doors[BOARDING_DOOR].open), loadImage(SX2.steps.url), loadImage(SX2.windowClip), loadImage(SX2.windowGlass),
    ]);
    return {
      orange: { background: orangeBg },
      trainV2: { body: v2Body, doorOpen: v2Door, steps: v2Steps, windowClip: v2Clip, windowGlass: v2Glass },
    };
  })();
  loadingInitial.catch(() => { loadingInitial = null; }); // 실패하면 다음 호출에서 다시 시도
  return loadingInitial;
}

/**
 * 처음 로비 그림만으로 만든 LobbyArt: 단계 사이 로비 그림·UI 틀 자리는 1 × 1 빈 캔버스.
 * 처음 로비 장면만 그릴 수 있다 (다른 장면은 canDrawScene으로 막고, 전체 그림이 오면 그것으로 바꾼다).
 */
export function initialOnlyLobbyArt(initial: InitialLobbyArt): LobbyArt {
  const blank = () => canvasOf(1, 1)[0];
  const sprite = () => ({ canvas: blank(), x: 0, y: 0 });
  return {
    ...initial,
    background: blank(),
    terrain: blank(),
    portal: { ...sprite(), scale: 1 },
    lamps: [],
    stationSign: sprite(),
    planters: [],
    vines: [],
    frames: { title: blank(), small: blank(), dark: blank(), parchment: blank(), bubble: blank() },
    warnings: [],
  };
}

let loading: Promise<LobbyArt> | null = null;

/** 모든 로비 에셋을 한 번만 불러온다 (프로젝터·휴대폰 공용). 처음 로비 그림을 먼저 받고 나머지를 받는다 */
export function loadLobbyArt(base = ASSET_BASE): Promise<LobbyArt> {
  loading ??= (async () => {
    const initial = await loadInitialLobbyArt();
    const entries = await Promise.all((Object.keys(FILES) as (keyof typeof FILES)[]).map(async (k) => [k, await loadImage(base + FILES[k])] as const));
    const img = Object.fromEntries(entries) as Record<keyof typeof FILES, HTMLImageElement>;
    const warnings: string[] = [];
    for (const k of Object.keys(FILES) as (keyof typeof FILES)[]) {
      const [w, h] = EXPECTED_SIZE[k];
      if (img[k].naturalWidth !== w || img[k].naturalHeight !== h) warnings.push(`${FILES[k]}: ${img[k].naturalWidth}×${img[k].naturalHeight} (기대 ${w}×${h})`);
    }
    if (warnings.length) console.warn('[lobby] 에셋 크기가 계약과 다릅니다', warnings);

    const decor = cleaned(img.decor);
    const ui = cleaned(img.ui);
    const crop = (sheet: HTMLCanvasElement, box: Box) => cleaned(sheet, box);


    const pp = portalPlacement();
    const portal = { canvas: scaled(cleaned(img.portal), pp.scale), x: pp.x, y: pp.y, scale: pp.scale };

    const lampSrc = crop(decor, SHEET.lamp);
    const lampCanvas = scaled(lampSrc, PLACE.lampScale);
    const lamps = PLACE.lamps.map((l) => ({ canvas: lampCanvas, x: Math.round(l.cx - lampCanvas.width / 2), y: l.bottom - lampCanvas.height }));

    const signCanvas = scaled(crop(decor, SHEET.stationSign), PLACE.stationSign.scale);
    const planterCanvas = scaled(crop(decor, SHEET.planter), PLACE.planterScale);
    const planters = PLACE.planters.map((p) => ({ canvas: planterCanvas, x: p.x, y: p.bottom - planterCanvas.height }));
    const vines = PLACE.vines.map((v) => ({ canvas: scaled(crop(decor, SHEET[v.key]), v.scale), x: v.x, y: v.y }));

    return {
      ...initial,
      background: cleaned(img.background),
      terrain: cleaned(img.terrain),
      portal,
      lamps,
      stationSign: { canvas: signCanvas, x: PLACE.stationSign.x, y: PLACE.stationSign.y },
      planters,
      vines,
      frames: {
        title: crop(ui, SHEET.frameTitle),
        small: crop(ui, SHEET.frameSmall),
        dark: crop(ui, SHEET.frameDark),
        parchment: crop(ui, SHEET.frameParchment),
        bubble: crop(ui, SHEET.bubble),
      },
      warnings,
    };
  })();
  loading.catch(() => { loading = null; }); // 실패하면 다음 호출에서 다시 시도
  return loading;
}

/** UI 틀 data URL (DOM border-image용) */
export type FrameUrls = Record<keyof LobbyArt['frames'], string>;
export function frameUrls(art: LobbyArt): FrameUrls {
  const out = {} as FrameUrls;
  for (const k of Object.keys(art.frames) as (keyof LobbyArt['frames'])[]) out[k] = art.frames[k].toDataURL('image/png');
  return out;
}

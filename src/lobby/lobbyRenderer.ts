/**
 * 로비 그리기 (Canvas 2D, 휴대폰·프로젝터 공용).
 * 승인된 에셋(public/assets/lobby/, lobbyArt.ts)을 층으로 쌓는다:
 *   밤 배경 → 열차 → 플랫폼·다리(지형) → 장식(가로등·소망역 간판·화분·덩굴) → 포털
 *   → 앱이 쓰는 글자(입장하기·소망역·구원열차) → 캐릭터 → 이름표
 * 캔버스는 에셋 원본 해상도(1672 × 941)를 기준으로 그리고, 화면에는 최근접(nearest)으로 확대한다.
 * 게임 논리 좌표(960 × 540, geometry.ts)는 K배 해서 에셋 픽셀로 바꾼다.
 * 캐릭터는 아직 승인 에셋이 없어 기존 게임 캐릭터(chibiWalker, 32 × 48)를 정수 2배로 그린다.
 */
import type { AvatarSpec } from '../game/types';
import { FONT } from '../shared/fonts';
import { createWalkerSheet, WALKER_FRAMES, WALKER_H, WALKER_W } from './art/chibiWalker';
import { K, type LobbyArt, PLACE, portalPoints } from './assets/lobbyArt';
import { GROUND_Y, PORTAL_X, WORLD_W } from './geometry';

/** 캐릭터 확대 배율 (에셋 픽셀 기준, 정수 → 픽셀이 고르게 보임) */
export const CHAR_SCALE = 2;
/** 포털 입장 연출 시간 */
export const ENTER_FX_MS = 900;
/** 포털 소용돌이 중심 (게임 좌표) */
export const PORTAL_CY = Math.round(portalPoints().swirl.y / K);

export interface LobbyActor {
  id: string;
  name: string;
  avatar: AvatarSpec;
  x: number;
  dir: -1 | 0 | 1;
  self?: boolean;
}

export interface EnteringActor {
  id: string;
  name: string;
  avatar: AvatarSpec;
  fromX: number;
  startedAt: number;
}

export interface LobbyFrame {
  now: number;
  actors: LobbyActor[];
  entering?: EnteringActor[];
  /** 휴대폰: 내 캐릭터가 포털 범위 안 (포털을 더 밝게) */
  portalReady?: boolean;
}

/** 휴대폰 카메라 왼쪽 끝: 내 캐릭터를 가운데에, 월드 밖은 보이지 않게 (게임 좌표) */
export function phoneCameraLeft(selfX: number, viewW: number): number {
  if (viewW >= WORLD_W) return (WORLD_W - viewW) / 2;
  return Math.min(WORLD_W - viewW, Math.max(0, selfX - viewW / 2));
}

/**
 * 휴대폰 창 높이 (게임 좌표). 250 → 300: 같은 화면 비율에서 가로로 약 20% 더 넓게 보인다.
 * 위쪽은 포털 십자가, 아래쪽은 돌다리 윗부분까지 들어온다.
 */
export const PHONE_VIEW_H = 300;
export function phoneView(cssW: number, cssH: number): { viewW: number; viewH: number; top: number } {
  const viewH = PHONE_VIEW_H;
  const viewW = Math.round(Math.min(WORLD_W, (viewH * cssW) / Math.max(1, cssH)));
  return { viewW, viewH, top: GROUND_Y - 236 };
}
/** 휴대폰 이름표 글자 (에셋 픽셀): 넓어진 화면에서도 예전과 비슷한 글자 크기로 보이게 */
export const PHONE_TAG_FONT = 19;

/**
 * 이름표 줄 배치 (순수 함수): x 순서대로 보며 앞 이름표와 겹치면 위 줄로 올린다 (최대 3줄).
 * 20명이 붙어 서 있어도 이름이 서로 가리지 않게 하기 위함.
 */
export function layoutTags(tags: Array<{ id: string; x: number; w: number }>): Map<string, number> {
  const rows = new Map<string, number>();
  const lastRight = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const t of [...tags].sort((a, b) => a.x - b.x)) {
    const left = t.x - t.w / 2;
    let row = lastRight.findIndex((r) => left >= r + 1);
    if (row < 0) row = lastRight.indexOf(Math.min(...lastRight)); // 모두 겹치면 가장 일찍 끝난 줄
    rows.set(t.id, row);
    lastRight[row] = t.x + t.w / 2;
  }
  return rows;
}

const sheets = new Map<string, HTMLCanvasElement>();
function sheetFor(spec: AvatarSpec): HTMLCanvasElement {
  const key = JSON.stringify({ ...spec, faceImage: undefined });
  let sheet = sheets.get(key);
  if (!sheet) {
    sheet = createWalkerSheet(spec);
    sheets.set(key, sheet);
  }
  return sheet;
}

const TAG_FONT = 16; // 에셋 픽셀 (프로젝터: 승인 미리보기의 이름표 크기)

/**
 * @param options.tagFont 이름표 글자 크기 (에셋 픽셀). 휴대폰은 PHONE_TAG_FONT
 */
export function createLobbyRenderer(canvas: HTMLCanvasElement, art: LobbyArt, options: { tagFont?: number } = {}) {
  const tagFont = options.tagFont ?? TAG_FONT;
  const TAG_H = Math.round(tagFont * 1.5);
  const ctx = canvas.getContext('2d')!;
  const smooth = new Map<string, number>(); // 표시 위치 (작은 보정을 부드럽게)
  const points = portalPoints();
  const walkY = PLACE.walkY;
  let lastNow = 0;

  /** 그림 위에 앱이 쓰는 글자 (간판 글자는 에셋에 굽지 않음) */
  function label(text: string, x: number, y: number, size: number, color: string, shadow: string) {
    ctx.font = `700 ${size}px ${FONT.base}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = shadow;
    ctx.fillText(text, Math.round(x) + 2, Math.round(y) + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y));
  }

  function tagWidth(name: string, self: boolean): number {
    ctx.font = `${self ? 700 : 400} ${tagFont}px ${FONT.base}`;
    return Math.ceil(ctx.measureText(name).width) + 16;
  }

  /** 이름표: 머리 위 어두운 판 + 흰 글자 (나는 금색 판) */
  function nameTag(name: string, cx: number, y: number, self: boolean) {
    const w = tagWidth(name, self);
    const x = Math.round(cx - w / 2);
    ctx.fillStyle = self ? '#f2c94c' : 'rgba(18,14,30,0.8)';
    ctx.fillRect(x + 2, y, w - 4, TAG_H);
    ctx.fillRect(x, y + 2, w, TAG_H - 4);
    ctx.fillStyle = self ? '#1d1630' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, Math.round(cx), y + TAG_H / 2 + 1);
  }

  function character(spec: AvatarSpec, x: number, dir: -1 | 0 | 1, now: number, seed: number, alpha = 1, scale = CHAR_SCALE) {
    const sheet = sheetFor(spec);
    const walking = dir !== 0;
    const frame = walking ? 2 + (Math.floor(now / 120) % 4) : (now + seed * 997) % 4200 < 140 ? 1 : 0;
    const w = Math.round(WALKER_W * scale);
    const h = Math.round(WALKER_H * scale);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,6,20,0.4)'; // 발 그림자
    ctx.fillRect(Math.round(x - w * 0.3), walkY - 3, Math.round(w * 0.6), 6);
    ctx.translate(Math.round(x), walkY - h + 2);
    if (dir < 0) ctx.scale(-1, 1); // 왼쪽으로 걸을 때 좌우 반전
    ctx.drawImage(sheet, (frame % WALKER_FRAMES) * WALKER_W, 0, WALKER_W, WALKER_H, -Math.round(w / 2), 0, w, h);
    ctx.restore();
  }

  return {
    /**
     * 한 프레임 그리기.
     * @param camera 보이는 범위 (게임 좌표). 캔버스 크기는 그 K배(에셋 픽셀)로 맞춘다.
     */
    draw(frame: LobbyFrame, camera: { left: number; top: number; viewW: number; viewH: number }) {
      const cw = Math.round(camera.viewW * K);
      const ch = Math.round(camera.viewH * K);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const dt = Math.min(0.1, Math.max(0, (frame.now - lastNow) / 1000));
      lastNow = frame.now;
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(1, 0, 0, 1, -Math.round(camera.left * K), -Math.round(camera.top * K));

      // 1~4. 배경 → 열차 → 지형 → 장식
      ctx.drawImage(art.background, 0, 0);
      ctx.drawImage(art.train.canvas, Math.round(art.train.x), Math.round(art.train.y));
      ctx.drawImage(art.terrain, 0, 0);
      for (const v of art.vines) ctx.drawImage(v.canvas, v.x, v.y);
      for (const p of art.planters) ctx.drawImage(p.canvas, p.x, p.y);
      ctx.drawImage(art.stationSign.canvas, art.stationSign.x, art.stationSign.y);
      for (const l of art.lamps) ctx.drawImage(l.canvas, l.x, l.y);
      // 5. 포털 (가까이 오면 같은 그림을 가산 혼합으로 한 번 더 겹쳐 밝게)
      ctx.drawImage(art.portal.canvas, art.portal.x, art.portal.y);
      const pulse = 0.12 + 0.08 * Math.sin(frame.now / 450);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = frame.portalReady ? 0.35 + pulse : pulse;
      ctx.drawImage(art.portal.canvas, art.portal.x, art.portal.y);
      ctx.restore();
      // 6. 간판 글자 (앱이 렌더링)
      label('입장하기', points.sign.x, points.sign.y, 34, '#fff1c8', '#3a1a0c');
      const sign = art.stationSign;
      label('소망역', sign.x + sign.canvas.width * 0.6, sign.y + sign.canvas.height * 0.5, 26, '#fbe6b4', '#2a1408');
      label('구원열차', art.train.x + art.train.canvas.width * 0.6, art.train.y + art.train.canvas.height * 0.68, 24, '#f2c94c', '#3a1408');

      // 7. 들어가는 중인 캐릭터: 포털 쪽으로 빨려 들어가며 작아짐 + 반짝임
      for (const e of frame.entering ?? []) {
        const k = Math.min(1, (frame.now - e.startedAt) / ENTER_FX_MS);
        const fromX = e.fromX * K;
        const x = fromX + (points.swirl.x - fromX) * Math.min(1, k * 1.6);
        character(e.avatar, x, 0, frame.now, 0, 1 - k, CHAR_SCALE * (1 - 0.6 * k));
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + k * 6;
          ctx.fillStyle = i % 2 ? '#ffe28a' : '#c8f8ff';
          ctx.fillRect(Math.round(x + Math.cos(a) * 46 * k), Math.round(walkY - 48 + Math.sin(a) * 46 * k), 4, 4);
        }
      }

      // 8. 캐릭터: 다른 사람 먼저, 나는 맨 앞. 위치 보정은 짧게 따라붙기
      const seen = new Set<string>();
      const ordered = [...frame.actors].sort((a, b) => Number(!!a.self) - Number(!!b.self) || a.x - b.x);
      for (const a of ordered) {
        seen.add(a.id);
        const target = a.x * K;
        const prev = smooth.get(a.id);
        const x = a.self || prev === undefined || Math.abs(prev - target) > 200 ? target : prev + (target - prev) * Math.min(1, dt * 8);
        smooth.set(a.id, x);
        character(a.avatar, x, a.dir, frame.now, a.id.length + a.name.length);
      }
      for (const id of smooth.keys()) if (!seen.has(id)) smooth.delete(id);

      // 9. 이름표 (겹치면 위 줄로)
      const tagY = walkY - WALKER_H * CHAR_SCALE - TAG_H - 4;
      const rows = layoutTags(ordered.map((a) => ({ id: a.id, x: smooth.get(a.id)!, w: tagWidth(a.name, !!a.self) })));
      for (const a of ordered) nameTag(a.name, smooth.get(a.id)!, tagY - (rows.get(a.id) ?? 0) * (TAG_H + 2), !!a.self);
      const me = ordered.find((a) => a.self);
      if (me) {
        const x = Math.round(smooth.get(me.id)!);
        const y = tagY - (rows.get(me.id) ?? 0) * (TAG_H + 2) - 16 + Math.round(Math.sin(frame.now / 200) * 3);
        ctx.fillStyle = '#ffe28a';
        for (let i = 0; i < 8; i++) ctx.fillRect(x - 8 + i, y + i, 16 - i * 2, 1);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
export type LobbyRenderer = ReturnType<typeof createLobbyRenderer>;

/** 포털 x (게임 좌표)와 에셋 배치가 일치하는지 테스트용 */
export const PORTAL_ART_X = PLACE.portal.cx / K;
export { PORTAL_X };

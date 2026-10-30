/**
 * 로비 그리기 (Canvas 2D, 휴대폰·프로젝터 공용).
 * 승인 레퍼런스(design-references/lobby/lobby-approved.png)를 따라 만든 픽셀 그림 층을 쌓는다:
 *   정적 기차역 배경(art/stationScene) → 포털 소용돌이·빛(art/stationEffects) → 캐릭터(art/chibiWalker) → 이름표
 * 960 × 540 원본 픽셀로 그린 뒤 CSS로 확대한다(image-rendering: pixelated).
 * - 프로젝터: 월드 전체를 고정 카메라로.
 * - 휴대폰: 화면 비율에 맞춘 창을 내 캐릭터를 따라 가로로만 움직인다.
 * Phaser를 쓰지 않는 이유: 참가자 휴대폰 번들을 작게 유지하고, 같은 코드를 두 화면에서 쓰기 위해서다.
 */
import type { AvatarSpec } from '../game/types';
import { FONT } from '../shared/fonts';
import { createWalkerSheet, WALKER_FRAMES, WALKER_H, WALKER_W } from './art/chibiWalker';
import { createStationEffects } from './art/stationEffects';
import { drawStationCanvas, PORTAL_OPEN } from './art/stationScene';
import { GROUND_Y, PORTAL_X, WORLD_W } from './geometry';

/** 포털 소용돌이 중심 (입장 연출이 빨려 들어가는 곳) */
export const PORTAL_CY = PORTAL_OPEN.cy + 10;
/** 포털 입장 연출 시간 */
export const ENTER_FX_MS = 900;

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

/** 휴대폰 카메라 왼쪽 끝: 내 캐릭터를 가운데에, 월드 밖은 보이지 않게 */
export function phoneCameraLeft(selfX: number, viewW: number): number {
  if (viewW >= WORLD_W) return (WORLD_W - viewW) / 2;
  return Math.min(WORLD_W - viewW, Math.max(0, selfX - viewW / 2));
}

/**
 * 휴대폰 창 크기 (원본 픽셀). 높이는 포털 간판부터 돌길 아래까지(포털·캐릭터·이름표가 함께 보이게) 고정,
 * 폭은 화면 비율을 따른다.
 */
export const PHONE_VIEW_H = 250;
export function phoneView(cssW: number, cssH: number): { viewW: number; viewH: number; top: number } {
  const viewH = PHONE_VIEW_H;
  const viewW = Math.round(Math.min(WORLD_W, (viewH * cssW) / Math.max(1, cssH)));
  return { viewW, viewH, top: GROUND_Y - 206 };
}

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

export function createLobbyRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const background = drawStationCanvas(FONT.base);
  const effects = createStationEffects();
  const smooth = new Map<string, number>(); // 표시 위치 (작은 보정을 부드럽게)
  let lastNow = 0;

  function tagWidth(name: string, self: boolean): number {
    ctx.font = `${self ? 700 : 400} 12px ${FONT.base}`;
    return Math.ceil(ctx.measureText(name).width) + 10;
  }

  /** 이름표: 머리 위 어두운 둥근 판 + 흰 글자 (나는 금색 판) */
  function nameTag(name: string, cx: number, y: number, self: boolean) {
    ctx.font = `${self ? 700 : 400} 12px ${FONT.base}`;
    const w = Math.ceil(ctx.measureText(name).width) + 10;
    const x = Math.round(cx - w / 2);
    ctx.fillStyle = self ? '#f2c94c' : 'rgba(18,14,30,0.78)';
    ctx.fillRect(x + 1, y, w - 2, 16);
    ctx.fillRect(x, y + 1, w, 14);
    ctx.fillStyle = self ? '#1d1630' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, Math.round(cx), y + 8.5);
  }

  function character(spec: AvatarSpec, x: number, dir: -1 | 0 | 1, now: number, seed: number, alpha = 1, scale = 1) {
    const sheet = sheetFor(spec);
    const walking = dir !== 0;
    const frame = walking ? 2 + (Math.floor(now / 120) % 4) : (now + seed * 997) % 4200 < 140 ? 1 : 0;
    const w = Math.round(WALKER_W * scale);
    const h = Math.round(WALKER_H * scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    // 그림자
    ctx.fillStyle = 'rgba(20,10,30,0.35)';
    ctx.fillRect(Math.round(x - w * 0.3), GROUND_Y - 1, Math.round(w * 0.6), 3);
    ctx.translate(Math.round(x), GROUND_Y - h + 1);
    if (dir < 0) ctx.scale(-1, 1); // 왼쪽으로 걸을 때 좌우 반전
    ctx.drawImage(sheet, (frame % WALKER_FRAMES) * WALKER_W, 0, WALKER_W, WALKER_H, -Math.round(w / 2), 0, w, h);
    ctx.restore();
  }

  return {
    /**
     * 한 프레임 그리기.
     * @param camera 보이는 범위 (휴대폰은 내 캐릭터를 따라감). 캔버스 크기는 view 크기와 같아야 한다.
     */
    draw(frame: LobbyFrame, camera: { left: number; top: number; viewW: number; viewH: number }) {
      if (canvas.width !== camera.viewW || canvas.height !== camera.viewH) {
        canvas.width = camera.viewW;
        canvas.height = camera.viewH;
      }
      const dt = Math.min(0.1, Math.max(0, (frame.now - lastNow) / 1000));
      lastNow = frame.now;
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(1, 0, 0, 1, -Math.round(camera.left), -Math.round(camera.top));
      ctx.drawImage(background, 0, 0);
      effects.draw(ctx, frame.now, !!frame.portalReady);

      // 들어가는 중인 캐릭터: 포털 쪽으로 빨려 들어가며 작아짐 + 반짝임
      for (const e of frame.entering ?? []) {
        const k = Math.min(1, (frame.now - e.startedAt) / ENTER_FX_MS);
        const x = e.fromX + (PORTAL_X - e.fromX) * Math.min(1, k * 1.6);
        character(e.avatar, x, 0, frame.now, 0, 1 - k, 1 - 0.6 * k);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + k * 6;
          ctx.fillStyle = i % 2 ? '#ffe28a' : '#c8f8ff';
          ctx.fillRect(Math.round(x + Math.cos(a) * 26 * k), Math.round(GROUND_Y - 26 + Math.sin(a) * 26 * k), 2, 2);
        }
      }

      // 캐릭터: 다른 사람 먼저, 나는 맨 앞. 위치 보정은 짧게 따라붙기
      const seen = new Set<string>();
      const ordered = [...frame.actors].sort((a, b) => Number(!!a.self) - Number(!!b.self) || a.x - b.x);
      for (const a of ordered) {
        seen.add(a.id);
        const prev = smooth.get(a.id);
        const x = a.self || prev === undefined || Math.abs(prev - a.x) > 120 ? a.x : prev + (a.x - prev) * Math.min(1, dt * 8);
        smooth.set(a.id, x);
        character(a.avatar, x, a.dir, frame.now, a.id.length + a.name.length);
      }
      for (const id of smooth.keys()) if (!seen.has(id)) smooth.delete(id);
      // 이름표는 캐릭터 위에. 가까이 붙어 있으면 이웃 이름표를 한 칸 위로 올려 겹치지 않게 한다
      const tagY = GROUND_Y - WALKER_H - 18;
      const rows = layoutTags(ordered.map((a) => ({ id: a.id, x: smooth.get(a.id)!, w: tagWidth(a.name, !!a.self) })));
      for (const a of ordered) nameTag(a.name, smooth.get(a.id)!, tagY - (rows.get(a.id) ?? 0) * 17, !!a.self);
      // 내 캐릭터 표시 화살표 (이름표 위)
      const me = ordered.find((a) => a.self);
      if (me) {
        const x = Math.round(smooth.get(me.id)!);
        const y = tagY - (rows.get(me.id) ?? 0) * 17 - 9 + Math.round(Math.sin(frame.now / 200) * 1.5);
        ctx.fillStyle = '#ffe28a';
        for (let i = 0; i < 5; i++) ctx.fillRect(x - 5 + i, y + i, 10 - i * 2, 1);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
export type LobbyRenderer = ReturnType<typeof createLobbyRenderer>;

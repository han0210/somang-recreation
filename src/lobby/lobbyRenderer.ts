/**
 * ⚠ 포털·가로등·이름표·캐릭터 모양은 기술 테스트용 임시 그림이다 (디자인 반려됨). 그리기 순서·카메라·애니메이션
 *   시간 처리는 유지하고, 모양은 승인된 에셋(docs/LOBBY_ASSETS.md)으로 교체한다.
 *
 * 로비 그리기 (Canvas 2D, 휴대폰·프로젝터 공용).
 * 논리 해상도로 그린 뒤 CSS로 확대한다(image-rendering: pixelated) → 픽셀이 또렷하고 가볍다.
 * - 프로젝터: 월드 전체(960 × 540)를 고정 카메라로.
 * - 휴대폰: 화면 비율에 맞춘 창(viewW × viewH)을 내 캐릭터를 따라 가로로만 움직인다.
 * Phaser를 쓰지 않는 이유: 참가자 휴대폰 번들을 작게 유지하고, 같은 코드를 두 화면에서 쓰기 위해서다.
 */
import type { AvatarSpec } from '../game/types';
import { BODY_H, BODY_W, createLobbySheet } from '../art/lobbyCharacter';
import { FONT } from '../shared/fonts';
import { GROUND_Y, PORTAL_X, WORLD_H, WORLD_W } from './geometry';
import { drawLobbyBackground, LANTERN_TOP, LANTERN_X } from './lobbyScene';

/** 캐릭터 확대 배율 (24 × 40 → 48 × 80) */
export const CHAR_SCALE = 2;
const CHAR_W = BODY_W * CHAR_SCALE;
const CHAR_H = BODY_H * CHAR_SCALE;
export const PORTAL_CY = GROUND_Y - 78;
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
 * 휴대폰 창 크기 (논리 픽셀). 높이는 땅과 포털이 보이도록 고정 범위에서 고르고, 폭은 화면 비율을 따른다.
 * 작은 휴대폰(가로 높이 ~320px)에서도 캐릭터가 화면 높이의 약 1/3이 되도록 한다.
 */
export function phoneView(cssW: number, cssH: number): { viewW: number; viewH: number; top: number } {
  const viewH = 300;
  const viewW = Math.round(Math.min(WORLD_W, (viewH * cssW) / Math.max(1, cssH)));
  return { viewW, viewH, top: WORLD_H - viewH };
}

const sheets = new Map<string, HTMLCanvasElement>();
const faces = new Map<string, HTMLImageElement | 'loading'>();

function sheetFor(spec: AvatarSpec): HTMLCanvasElement {
  const key = JSON.stringify(spec);
  let face: HTMLImageElement | undefined;
  if (spec.faceImage) {
    const f = faces.get(spec.faceImage);
    if (!f) {
      const img = new Image();
      faces.set(spec.faceImage, 'loading');
      img.onload = () => { faces.set(spec.faceImage!, img); sheets.delete(key); };
      img.src = spec.faceImage;
    } else if (f !== 'loading') face = f;
  }
  let sheet = sheets.get(key);
  if (!sheet) {
    sheet = createLobbySheet(spec, face);
    if (!spec.faceImage || face) sheets.set(key, sheet);
  }
  return sheet;
}

export function createLobbyRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const background = drawLobbyBackground();
  const smooth = new Map<string, number>(); // 표시 위치 (작은 보정을 부드럽게)
  let lastNow = 0;

  function nameTag(name: string, cx: number, y: number, self: boolean) {
    ctx.font = `${self ? 700 : 400} 12px ${FONT.base}`;
    const w = Math.ceil(ctx.measureText(name).width) + 10;
    ctx.fillStyle = self ? '#f2c94c' : 'rgba(20,16,38,0.82)';
    ctx.fillRect(Math.round(cx - w / 2), y, w, 17);
    ctx.fillStyle = self ? '#1d1630' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, Math.round(cx), y + 9);
  }

  function character(spec: AvatarSpec, x: number, dir: -1 | 0 | 1, now: number, seed: number, alpha = 1, scale = 1) {
    const sheet = sheetFor(spec);
    const walking = dir !== 0;
    const frame = walking ? 2 + (Math.floor(now / 140) % 2) : (now + seed * 997) % 4200 < 140 ? 1 : 0;
    const bob = walking ? Math.floor(now / 140) % 2 : 0;
    const w = CHAR_W * scale;
    const h = CHAR_H * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    // 그림자
    ctx.fillStyle = 'rgba(16,8,24,0.35)';
    ctx.fillRect(Math.round(x - w * 0.32), GROUND_Y - 2, Math.round(w * 0.64), 4);
    ctx.translate(Math.round(x), GROUND_Y - Math.round(h) - bob * 2);
    if (dir < 0) ctx.scale(-1, 1); // 왼쪽으로 걸을 때 좌우 반전
    ctx.drawImage(sheet, frame * BODY_W, 0, BODY_W, BODY_H, -Math.round(w / 2), 0, Math.round(w), Math.round(h));
    ctx.restore();
  }

  function portal(now: number, ready: boolean) {
    const t = now / 1000;
    const rx = 46;
    const ry = 70;
    // 바깥 빛
    const glow = ctx.createRadialGradient(PORTAL_X, PORTAL_CY, 10, PORTAL_X, PORTAL_CY, 130);
    glow.addColorStop(0, ready ? 'rgba(255,240,170,0.55)' : 'rgba(170,140,255,0.45)');
    glow.addColorStop(1, 'rgba(120,80,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(PORTAL_X - 140, PORTAL_CY - 150, 280, 260);
    // 안쪽 빛 (보라 → 하늘색), 천천히 숨쉬듯
    const inner = ctx.createRadialGradient(PORTAL_X, PORTAL_CY + 10, 4, PORTAL_X, PORTAL_CY, ry);
    inner.addColorStop(0, ready ? 'rgba(255,250,220,0.95)' : 'rgba(220,240,255,0.9)');
    inner.addColorStop(0.45, `rgba(140,200,255,${0.55 + 0.15 * Math.sin(t * 2)})`);
    inner.addColorStop(1, 'rgba(120,70,220,0.75)');
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.ellipse(PORTAL_X, PORTAL_CY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // 안쪽 소용돌이 (픽셀 점)
    for (let i = 0; i < 70; i++) {
      const a = i * 0.9 + t * (1.4 + (i % 3) * 0.3);
      const rr = ((i * 37) % 100) / 100;
      const x = PORTAL_X + Math.cos(a) * rx * rr;
      const y = PORTAL_CY + Math.sin(a) * ry * rr;
      ctx.fillStyle = i % 4 === 0 ? '#ffffff' : i % 2 ? '#9be7ff' : '#c7a0ff';
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    // 고리
    ctx.lineWidth = 6;
    ctx.strokeStyle = ready ? '#ffe28a' : '#b48cff';
    ctx.beginPath();
    ctx.ellipse(PORTAL_X, PORTAL_CY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.beginPath();
    ctx.ellipse(PORTAL_X, PORTAL_CY, rx - 5, ry - 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // 입장하기 간판
    const label = '입장하기';
    ctx.font = `700 18px ${FONT.base}`;
    const w = Math.ceil(ctx.measureText(label).width) + 24;
    const y = PORTAL_CY - ry - 40 + Math.round(Math.sin(t * 2) * 2);
    ctx.fillStyle = '#2a1d3f';
    ctx.fillRect(PORTAL_X - w / 2 - 2, y - 2, w + 4, 30);
    ctx.fillStyle = ready ? '#ffe28a' : '#f2c94c';
    ctx.fillRect(PORTAL_X - w / 2, y, w, 26);
    ctx.fillStyle = '#2a1d3f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, PORTAL_X, y + 14);
  }

  function lanterns(now: number) {
    for (const [i, lx] of LANTERN_X.entries()) {
      const flick = 0.85 + 0.15 * Math.sin(now / 230 + i * 1.7);
      const g = ctx.createRadialGradient(lx, LANTERN_TOP + 10, 2, lx, LANTERN_TOP + 10, 70);
      g.addColorStop(0, `rgba(255,214,120,${0.55 * flick})`);
      g.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx - 70, LANTERN_TOP - 60, 140, 140);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(lx - 4, LANTERN_TOP + 6, 8, 8);
    }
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
      ctx.fillStyle = '#140f38';
      ctx.fillRect(camera.left, camera.top, camera.viewW, camera.viewH);
      ctx.drawImage(background, 0, 0);
      lanterns(frame.now);
      portal(frame.now, !!frame.portalReady);

      // 들어가는 중인 캐릭터: 포털 쪽으로 빨려 들어가며 작아짐
      for (const e of frame.entering ?? []) {
        const k = Math.min(1, (frame.now - e.startedAt) / ENTER_FX_MS);
        const x = e.fromX + (PORTAL_X - e.fromX) * Math.min(1, k * 1.6);
        character(e.avatar, x, 0, frame.now, 0, 1 - k, 1 - 0.6 * k);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + k * 6;
          ctx.fillStyle = i % 2 ? '#ffe28a' : '#ffffff';
          ctx.fillRect(Math.round(x + Math.cos(a) * 30 * k), Math.round(GROUND_Y - 40 + Math.sin(a) * 30 * k), 3, 3);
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
      for (const a of ordered) nameTag(a.name, smooth.get(a.id)!, GROUND_Y + 6, !!a.self);
      // 내 캐릭터 표시 화살표
      const me = ordered.find((a) => a.self);
      if (me) {
        const x = Math.round(smooth.get(me.id)!);
        const y = GROUND_Y - CHAR_H - 18 + Math.round(Math.sin(frame.now / 200) * 2);
        ctx.fillStyle = '#ffe28a';
        for (let i = 0; i < 6; i++) ctx.fillRect(x - 6 + i, y + i, 12 - i * 2, 1);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
export type LobbyRenderer = ReturnType<typeof createLobbyRenderer>;

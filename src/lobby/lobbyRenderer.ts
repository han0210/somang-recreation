/**
 * 로비 그리기 (Canvas 2D, 휴대폰·프로젝터 공용).
 * 처음 로비(2026-11-12 승인 「주황색 지붕 소망역」, lobby/orangeRoof.ts): 역 배경 → 소망호 v2(2026-11-13) → 열린 뒤 객차 문 → 창 안 탑승자(창 모양으로 잘라 냄)
 *   → 창 유리 → 객차 문 계단 → 앱 글자(소망역·SOMANG STATION) → 캐릭터 → 이름표. 열차 글자 SOMANG EXPRESS는 v2 그림에 이미 있어 그리지 않는다.
 *   포털 없음: 탑승 목적지는 객차 문(계단), 탑승하면 계단을 올라 문으로 들어간 뒤 창가 자리에 앉는다(20자리). 열차는 움직이지 않는다.
 * 단계 사이 로비는 예전 승인 에셋(public/assets/lobby/, lobbyArt.ts)을 층으로 쌓는다:
 *   밤 배경 → 열차 → 플랫폼·다리(지형) → 장식(가로등·소망역 간판·화분·덩굴) → 포털
 *   → 앱이 쓰는 글자(입장하기·소망역) → 캐릭터 → 이름표. 열차는 소망호 v2(글자 포함 그림, 2026-11-13)
 * 좌표는 에셋 원본 해상도(1672 × 941) 기준이다. 캔버스 실제 픽셀은 화면의 기기 픽셀 수(CSS 크기 × devicePixelRatio)에 맞춰
 * 브라우저가 다시 늘리지 않게 하고(이중 리샘플링 방지), 모든 그림은 최근접(nearest)으로 그린다.
 * 한 장짜리 Idle PNG는 원본 1픽셀 = 기기 픽셀 정수 n개로 그려 픽셀 폭이 들쭉날쭉하지 않게 한다.
 * 게임 논리 좌표(960 × 540, geometry.ts)는 K배 해서 에셋 픽셀로 바꾼다.
 * 캐릭터는 기존 게임 캐릭터(chibiWalker, 32 × 48)를 정수 2배로 그린다.
 * 단, avatar.idleSprite(승인된 한 장짜리 64 × 64 Idle PNG, 지금은 로컬 로비 테스트 데이터만)가 있으면
 * 같은 2배·같은 발 기준선으로 그 PNG를 그린다. 못 불러오면 기존 캐릭터로 대신한다.
 * avatar.walkSprite(승인 캐릭터 걷기 시트, 지금은 테스트 출연자만)가 있으면 그것을 가장 먼저 쓴다:
 * 걷는 동안 프레임 2–5, 멈추면 0/1(깜빡임), 왼쪽은 같은 프레임 가로 반전, 멈춰도 마지막 방향 유지 (walkSprites.ts).
 */
import { stageLabel } from '../game/stageNames';
import type { AvatarSpec } from '../game/types';
import { FONT } from '../shared/fonts';
import { createWalkerSheet, WALKER_FRAMES, WALKER_H, WALKER_NECK_Y, WALKER_W, walkerBob } from './art/chibiWalker';
import { headPlacement, headSpriteFor } from './assets/headSprites';
import { baseFacingOf, slideBob, slideFlip } from './assets/slideMotion';
import { idleSpriteFor } from './assets/idleSprites';
import { characterRenderMode, drawWalkFrame, resolveFacing, walkFrameIndex, walkSpriteFor, walkUnitScale } from './assets/walkSprites';
import { IDLE_SPRITE_SIZE } from './assets/idleSprites';
import { K, type LobbyArt, PLACE, portalPoints, TRANSIT_TRAIN } from './assets/lobbyArt';
import { drawEndingBackdrop, type EndingArt } from './endingArt';
import { groundYOf, INITIAL_SCENE, type LobbyScene, PORTAL_X, WORLD_W } from './geometry';
import { seatOf, SX2 } from '../art/somangExpressV2';
import { DOOR_BOX, DOOR_RISE, DOOR_X, REF_H, REF_TO_ART, REF_W, STATION_SIGN, STEPS, trainBox, WALK_Y } from './orangeRoof';

/** 창가 탑승자 (열차 원본 픽셀): 머리 꼭대기 = 창 윗변 + 10, 전체 키 80 → 창(높이 61)에는 머리·상반신만 보인다 */
export const SEAT_HEAD_TOP = 10;
export const SEAT_AVATAR_H = 80;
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
  /**
   * 장면 (2026-11-06): 처음 로비(기본) 또는 단계 사이 로비. 단계 사이 로비 배경은 임시로 역 로비 그림을 쓰고(최종 미정), 단계 사이 로비는
   * 포털을 오른쪽 입구 자리로 옮기고 간판에 다음 스테이지 이름을 쓴다 (새 그림 없음).
   */
  scene?: LobbyScene;
  /**
   * 처음 로비: 이미 탑승한 사람 (창가 자리에 앉아 보임). 순서 = 자리 순서(뒤 객차 1번 창부터 두 명씩).
   * 보이는 자리는 20개(창 10 × 2) — 21번째부터는 그리지 않는다 (탑승·자격은 그대로, 화면 표시만 없음).
   */
  seated?: Array<{ id: string; avatar: AvatarSpec }>;
  /** 휴대폰 처음 로비 (2026-11-14 승인 모바일 UI): 탑승 문 위 「소망호 탑승」 표시. 없으면 그리지 않는다 (프로젝터는 넘기지 않음) */
  marker?: WorldMarker | null;
}

/** 월드에 붙는 표시 그림 (에셋 픽셀 좌표) + 앱이 쓰는 글자. 카메라와 함께 움직이고 캐릭터 뒤에 그린다 */
export interface WorldMarker {
  image: CanvasImageSource;
  x: number; y: number; w: number; h: number;
  text: string;
  /** 글자 가운데 (에셋 픽셀) */
  textX: number; textY: number; textSize: number;
}

/**
 * 처음 로비 창가 자리 (소망호 v2, 2026-11-13): 공개 상태에서 탑승(boarded)한 사람을 명단(좌석) 순서로.
 * 계단을 오르는 중(entering)인 사람은 연출이 끝난 뒤 앉는다. 다른 장면은 없음. 20자리 밖은 렌더러가 그리지 않는다.
 */
export function seatedIn(scene: LobbyScene, view: { participants: ReadonlyArray<{ id: string; boarded: boolean; avatar: AvatarSpec }> }, entering: ReadonlyArray<{ id: string }> = []): Array<{ id: string; avatar: AvatarSpec }> {
  if (scene.kind !== 'initial') return [];
  return view.participants.filter((p) => p.boarded && !entering.some((e) => e.id === p.id)).map((p) => ({ id: p.id, avatar: p.avatar }));
}

/** 입구 간판 글자: 처음 로비는 「입장하기」, 단계 사이 로비는 다음 스테이지 이름 */
export function portalSignText(scene: LobbyScene): { sign: string; banner: string | null } {
  if (scene.kind === 'initial' || !scene.destination) return { sign: '입장하기', banner: null };
  return { sign: scene.destination.title, banner: `${stageLabel(scene.destination.stageId)} 입구` };
}

/**
 * 캔버스 실제 픽셀 크기와 배율 s (기기 픽셀 / 에셋 픽셀).
 * 화면 크기를 모르면(레이아웃 전·테스트) 예전처럼 에셋 해상도(s = 1).
 */
export function backingScale(cssW: number, cssH: number, dpr: number, baseW: number, baseH: number): { w: number; h: number; s: number } {
  if (!(cssW > 0) || !(cssH > 0)) return { w: baseW, h: baseH, s: 1 };
  const w = Math.max(1, Math.round(cssW * (dpr > 0 ? dpr : 1)));
  const s = w / baseW;
  return { w, h: Math.max(1, Math.round(baseH * s)), s };
}

/** Idle PNG 원본 1픽셀의 기기 픽셀 수: 목표 배율(scale × s)에 가장 가까운 정수 (확대해 숨기지 않고 반올림만) */
/** 한 장짜리 PNG의 배율: 화면 크기를 64×64 × scale과 같게 (128 그림은 scale 2에서 1배) */
export function idleUnitScale(sprite: { width: number }, scale: number): number {
  return (scale * IDLE_SPRITE_SIZE) / sprite.width;
}

export function idlePixelSize(scale: number, s: number): number {
  return Math.max(1, Math.round(scale * s));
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
export function phoneView(cssW: number, cssH: number, scene: Pick<LobbyScene, 'kind'> = INITIAL_SCENE): { viewW: number; viewH: number; top: number } {
  const viewH = PHONE_VIEW_H;
  const viewW = Math.round(Math.min(WORLD_W, (viewH * cssW) / Math.max(1, cssH)));
  // 발 기준선 위 236까지 보인다 (처음 로비는 승강장이 더 아래라 그 장면의 기준선 기준)
  return { viewW, viewH, top: groundYOf(scene) - 236 };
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
function sheetFor(spec: AvatarSpec, headless = false): HTMLCanvasElement {
  const key = JSON.stringify({ ...spec, faceImage: undefined, headless });
  let sheet = sheets.get(key);
  if (!sheet) {
    sheet = createWalkerSheet(spec, { headless });
    sheets.set(key, sheet);
  }
  return sheet;
}

const TAG_FONT = 16; // 에셋 픽셀 (프로젝터: 승인 미리보기의 이름표 크기)

/**
 * @param options.tagFont 이름표 글자 크기 (에셋 픽셀). 휴대폰은 PHONE_TAG_FONT
 * @param options.selfTag 내 캐릭터 머리 위 이름표 (기본 true). 휴대폰 승인 모바일 UI(2026-11-14)는 false —
 *   이름은 왼쪽 위 이름 칩에 있고, 머리 위에는 작은 금색 화살표만 남긴다. 다른 참가자 이름표·프로젝터는 그대로.
 */
export function createLobbyRenderer(canvas: HTMLCanvasElement, art: LobbyArt, options: { tagFont?: number; endingArt?: EndingArt | null; selfTag?: boolean } = {}) {
  const selfTag = options.selfTag ?? true;
  const tagFont = options.tagFont ?? TAG_FONT;
  const TAG_H = Math.round(tagFont * 1.5);
  const ctx = canvas.getContext('2d')!;
  const smooth = new Map<string, number>(); // 표시 위치 (작은 보정을 부드럽게)
  const points = portalPoints();
  /** 이번 프레임 장면의 발 기준선 (에셋 픽셀). 처음 로비 = 주황색 지붕 소망역 903 × REF_TO_ART, 그 밖 = 기존 630 */
  let walkY: number = PLACE.walkY;
  let lastNow = 0;
  // 이번 프레임의 기기 배율·카메라 위치 (기기 픽셀). Idle PNG를 기기 픽셀 격자에 맞출 때 쓴다
  let dev = { s: 1, offX: 0, offY: 0 };
  // 걷기 시트 캐릭터의 마지막 방향 (사람별). 멈춰도 그 방향을 본다. 이동·동기화 데이터는 바꾸지 않고 그리기에만 쓴다
  const facings = new Map<string, -1 | 1>();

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

  /** 탑승 문 표시: 승인 PNG를 최근접으로 늘려 그리고 글자는 앱이 쓴다 */
  function drawMarker(m: WorldMarker) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(m.image, Math.round(m.x), Math.round(m.y), Math.round(m.w), Math.round(m.h));
    ctx.restore();
    label(m.text, m.textX, m.textY, m.textSize, '#f6e3bf', '#1e130d');
  }

  /** 캐릭터 머리 꼭대기에서 발 기준선까지의 높이 (에셋 픽셀, 이름표 위치용) */
  function characterHeight(spec: AvatarSpec): number {
    const walk = walkSpriteFor(spec.walkSprite);
    if (walk) return ((walk.footRow - walk.topRow + 1) * idlePixelSize(walkUnitScale(walk.frameWidth, CHAR_SCALE), dev.s)) / dev.s; // 모든 프레임 기준 → 이름표 고정
    const sprite = idleSpriteFor(spec.idleSprite);
    if (sprite) return ((sprite.footRow - sprite.topRow + 2) * idlePixelSize(idleUnitScale(sprite, CHAR_SCALE), dev.s)) / dev.s; // +1: 슬라이드 반동
    const head = headSpriteFor(spec.headSprite);
    if (head) return Math.max(WALKER_H * CHAR_SCALE, WALKER_H * CHAR_SCALE - headPlacement(head, 0, CHAR_SCALE, WALKER_NECK_Y, 1).dy); // 들썩임 포함 가장 높은 머리
    return WALKER_H * CHAR_SCALE;
  }

  /**
   * 한 장짜리 PNG + 슬라이드 이동 (추천안 A): 그림은 그대로, 움직이는 동안만 원본 1픽셀 위아래 반동,
   * 진행 방향이 그림 원래 방향(idleFacing)과 다르면 가로 반전(가운데 기준, 늘이기 없음). 멈추면 마지막 방향 유지.
   * 기기 픽셀 공간에서 원본 1픽셀 = 정수 n 기기 픽셀 (64 그림 = 2배, 128 그림 = 1배 → 화면 크기 같음), 최근접.
   * 발바닥 줄(footRow)을 기존 캐릭터와 같은 기준선(walkY + 2)에 맞춘다 (반동 중에도 그림자·기준선은 그대로).
   */
  function idleCharacter(sprite: NonNullable<ReturnType<typeof idleSpriteFor>>, x: number, alpha: number, scale: number,
    motion: { moving: boolean; flip: boolean; now: number } = { moving: false, flip: false, now: 0 }) {
    const { s, offX, offY } = dev;
    const n = idlePixelSize(idleUnitScale(sprite, scale), s);
    const cx = Math.round(x * s) - offX;
    const baseline = Math.round((walkY + 2) * s) - offY;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,6,20,0.4)'; // 발 그림자 (기존 캐릭터와 같은 크기)
    const shadowW = Math.round(WALKER_W * scale * 0.6 * s);
    ctx.fillRect(cx - Math.round(shadowW / 2), baseline - Math.round(5 * s), shadowW, Math.round(6 * s));
    const top = baseline - (sprite.footRow + 1 + slideBob(motion.moving, motion.now)) * n;
    if (motion.flip) {
      ctx.translate(cx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite.image, 0, 0, sprite.width, sprite.height, -(sprite.width * n) / 2, top, sprite.width * n, sprite.height * n);
    } else {
      ctx.drawImage(sprite.image, 0, 0, sprite.width, sprite.height, cx - (sprite.width * n) / 2, top, sprite.width * n, sprite.height * n);
    }
    ctx.restore();
  }

  /**
   * 걷기 시트 캐릭터: Idle PNG와 같은 기기 픽셀 격자·발 기준선·그림자, 프레임만 고르고 방향은 facing으로.
   */
  function walkCharacter(sprite: NonNullable<ReturnType<typeof walkSpriteFor>>, x: number, moving: boolean, facing: -1 | 1, now: number, seed: number, alpha: number, scale: number) {
    const { s, offX, offY } = dev;
    const n = idlePixelSize(walkUnitScale(sprite.frameWidth, scale), s); // 128 프레임 → 1배 (64 프레임 → 2배)
    const cx = Math.round(x * s) - offX;
    const baseline = Math.round((walkY + 2) * s) - offY;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,6,20,0.4)'; // 발 그림자 (기존 캐릭터와 같은 크기)
    const shadowW = Math.round(WALKER_W * scale * 0.6 * s);
    ctx.fillRect(cx - Math.round(shadowW / 2), baseline - Math.round(5 * s), shadowW, Math.round(6 * s));
    ctx.restore();
    drawWalkFrame(ctx, sprite, walkFrameIndex(moving, now, seed), facing, { cx, baseline, n, alpha });
  }

  /**
   * 캐릭터 하나. 우선순위: 걷기 시트 → Idle PNG → 기존 캐릭터 (아직 못 불러왔거나 실패하면 다음 것).
   * @param id 걷기 시트 캐릭터의 마지막 방향을 기억할 열쇠 (없으면 방향 기억 없음)
   */
  function character(spec: AvatarSpec, x: number, dir: -1 | 0 | 1, now: number, seed: number, alpha = 1, scale = CHAR_SCALE, id?: string) {
    const walk = walkSpriteFor(spec.walkSprite);
    const sprite = idleSpriteFor(spec.idleSprite);
    const mode = characterRenderMode(!!walk, !!sprite);
    if (mode === 'walk') {
      const facing = resolveFacing(id ? facings.get(id) : undefined, dir);
      if (id) facings.set(id, facing);
      walkCharacter(walk!, x, dir !== 0, facing, now, seed, alpha, scale);
      return;
    }
    if (mode === 'idle') {
      const base = baseFacingOf(spec.idleFacing);
      const facing = resolveFacing(id ? facings.get(id) ?? base : base, dir);
      if (id) facings.set(id, facing);
      idleCharacter(sprite!, x, alpha, scale, { moving: dir !== 0, flip: slideFlip(facing, base), now });
      return;
    }
    const head = headSpriteFor(spec.headSprite); // 테스트: 기존 몸 + 승인 머리 (못 불러오면 기존 머리)
    const sheet = sheetFor(spec, !!head);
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
    if (head) {
      const p = headPlacement(head, frame % WALKER_FRAMES, scale, WALKER_NECK_Y, walkerBob(frame));
      ctx.drawImage(head.image, p.sx, 0, head.frameWidth, head.frameHeight, Math.round(p.dx), Math.round(p.dy), p.dw, p.dh);
    }
    ctx.restore();
  }

  /** 처음 로비 배경층: 역 배경 → 소망호 v2(정차) → 열린 탑승 문 → 창가 탑승자 → 창 유리 → 계단 → 역명판 글자. 1920 기준 좌표를 REF_TO_ART배 */
  function drawOrangeRoof(seated: NonNullable<LobbyFrame['seated']>) {
    const o = art.orange;
    const v2 = art.trainV2;
    const f = REF_TO_ART;
    const t = trainBox();
    ctx.save();
    ctx.imageSmoothingEnabled = true; // 원본 해상도가 화면(1920)과 비슷한 그림: 부드럽게 (계단 현상 없이)
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(o.background, 0, 0, REF_W * f, REF_H * f);
    ctx.drawImage(v2.body, t.x * f, t.y * f, t.w * f, t.h * f);
    ctx.drawImage(v2.doorOpen, DOOR_BOX.x * f, DOOR_BOX.y * f, DOOR_BOX.w * f, DOOR_BOX.h * f);
    ctx.restore();
    if (seated.length) drawSeated(seated, { x: t.x * f, y: t.y * f, scale: t.scale * f });
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(v2.windowGlass, t.x * f, t.y * f, t.w * f, t.h * f);
    ctx.drawImage(v2.steps, STEPS.x * f, STEPS.y * f, STEPS.w * f, STEPS.h * f);
    ctx.restore();
    label('소망역', STATION_SIGN.cx * f, STATION_SIGN.ko.y * f, Math.round(STATION_SIGN.ko.size * f), '#fff1c8', '#3a1a0c');
    label('SOMANG STATION', STATION_SIGN.cx * f, STATION_SIGN.en.y * f, Math.round(STATION_SIGN.en.size * f), '#fbe6b4', '#3a1a0c');
  }

  /**
   * 창가 탑승자: 열차와 같은 원점·배율의 기기 픽셀 겹층에 사람마다 창 사각형으로 잘라 상반신을 그린 뒤,
   * window-clip 알파로 한 번 더 잘라(창 모양) 열차 위에 얹는다. 크기는 창 안에서만 작게(전역 캐릭터 크기는 그대로).
   * @param tr 열차 원점·배율 (에셋 픽셀)
   */
  const seatLayer = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  function drawSeated(seated: NonNullable<LobbyFrame['seated']>, tr: { x: number; y: number; scale: number }) {
    if (!seatLayer) return;
    const { s, offX, offY } = dev;
    const k = tr.scale * s; // 원본 열차 픽셀 → 기기 픽셀
    const W = Math.max(1, Math.ceil(SX2.w * k));
    const H = Math.max(1, Math.ceil(SX2.h * k));
    if (seatLayer.width !== W || seatLayer.height !== H) { seatLayer.width = W; seatLayer.height = H; }
    const lc = seatLayer.getContext('2d')!;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, W, H);
    seated.forEach((p, i) => {
      const slot = seatOf(i);
      if (!slot) return; // 21번째부터는 자리 없음
      const [rx, ry, rw, rh] = slot.rect;
      lc.save();
      lc.beginPath();
      lc.rect(rx * k, ry * k, rw * k, rh * k);
      lc.clip();
      seatedBust(lc, p.avatar, slot.seat[0] * k, (ry + SEAT_HEAD_TOP) * k, SEAT_AVATAR_H * k);
      lc.restore();
    });
    lc.globalCompositeOperation = 'destination-in';
    lc.imageSmoothingEnabled = true;
    lc.drawImage(art.trainV2.windowClip, 0, 0, W, H);
    lc.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(seatLayer, Math.round(tr.x * s) - offX, Math.round(tr.y * s) - offY);
    ctx.restore();
  }

  /** 앉은 사람 한 명 (서 있는 첫 프레임을 창 안 크기로 부드럽게 축소). 걷기 시트 → Idle PNG → 기존 캐릭터 순 */
  function seatedBust(lc: CanvasRenderingContext2D, spec: AvatarSpec, cx: number, top: number, height: number) {
    lc.imageSmoothingEnabled = true;
    lc.imageSmoothingQuality = 'high';
    const walk = walkSpriteFor(spec.walkSprite);
    if (walk) {
      const sh = walk.footRow + 1 - walk.topRow;
      const w = (walk.frameWidth * height) / sh;
      lc.drawImage(walk.image, 0, walk.topRow, walk.frameWidth, sh, cx - w / 2, top, w, height);
      return;
    }
    const idle = idleSpriteFor(spec.idleSprite);
    if (idle) {
      const sh = idle.footRow + 1 - idle.topRow;
      const w = (idle.width * height) / sh;
      lc.drawImage(idle.image, 0, idle.topRow, idle.width, sh, cx - w / 2, top, w, height);
      return;
    }
    lc.imageSmoothingEnabled = false; // 기존 작은 픽셀 캐릭터는 최근접
    const sheet = sheetFor(spec);
    const w = (WALKER_W * height) / WALKER_H;
    lc.drawImage(sheet, 0, 0, WALKER_W, WALKER_H, cx - w / 2, top, w, height);
  }

  /** 탑승 연출 (처음 로비): 앞 절반 동안 객차 문 앞까지 걷고, 뒤 절반 동안 계단을 올라 문 안으로 사라진다 */
  function boardTrain(e: EnteringActor, now: number) {
    const k = Math.min(1, (now - e.startedAt) / ENTER_FX_MS);
    const fromX = e.fromX * K;
    const doorX = DOOR_X * REF_TO_ART;
    const x = fromX + (doorX - fromX) * Math.min(1, k * 2);
    const rise = Math.max(0, k * 2 - 1) * DOOR_RISE * REF_TO_ART;
    const base = walkY;
    walkY = base - rise;
    character(e.avatar, x, k < 0.5 ? (doorX >= fromX ? 1 : -1) : 0, now, 0, 1 - Math.max(0, (k - 0.6) / 0.4), CHAR_SCALE, e.id);
    walkY = base;
  }

  return {
    /**
     * 한 프레임 그리기.
     * @param camera 보이는 범위 (게임 좌표). 캔버스 크기는 그 K배(에셋 픽셀)로 맞춘다.
     */
    draw(frame: LobbyFrame, camera: { left: number; top: number; viewW: number; viewH: number }) {
      const ratio = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
      const { w: cw, h: ch, s } = backingScale(canvas.clientWidth, canvas.clientHeight, ratio, Math.round(camera.viewW * K), Math.round(camera.viewH * K));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      dev = { s, offX: Math.round(camera.left * K * s), offY: Math.round(camera.top * K * s) };
      const dt = Math.min(0.1, Math.max(0, (frame.now - lastNow) / 1000));
      lastNow = frame.now;
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(s, 0, 0, s, -dev.offX, -dev.offY);

      const scene = frame.scene ?? INITIAL_SCENE;
      walkY = scene.kind === 'initial' ? WALK_Y * REF_TO_ART : PLACE.walkY;
      if (scene.kind === 'initial') {
        drawOrangeRoof(frame.seated ?? []);
      } else if (scene.kind === 'ending') {
        // Stage 3 엔딩 광장: 크리스마스 환경 + 앱 렌더링 초대장 (포털·열차·역 간판 없음)
        drawEndingBackdrop(ctx, scene.banner, frame.now, options.endingArt ?? null);
      } else {
      // 1~4. 배경 → 열차 → 지형 → 장식
      ctx.drawImage(art.background, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true; // 소망호 v2 (예전 열차 자리·폭·바퀴 줄 그대로, TRANSIT_TRAIN)
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(art.trainV2.body, TRANSIT_TRAIN.x, TRANSIT_TRAIN.y, TRANSIT_TRAIN.w, TRANSIT_TRAIN.h);
      ctx.restore();
      ctx.drawImage(art.terrain, 0, 0);
      for (const v of art.vines) ctx.drawImage(v.canvas, v.x, v.y);
      for (const p of art.planters) ctx.drawImage(p.canvas, p.x, p.y);
      ctx.drawImage(art.stationSign.canvas, art.stationSign.x, art.stationSign.y);
      for (const l of art.lamps) ctx.drawImage(l.canvas, l.x, l.y);
      // 5. 포털 (가까이 오면 같은 그림을 가산 혼합으로 한 번 더 겹쳐 밝게). 장면에 따라 가로 위치만 옮긴다
      const dx = Math.round((scene.portalX - PORTAL_X) * K);
      ctx.drawImage(art.portal.canvas, art.portal.x + dx, art.portal.y);
      const pulse = 0.12 + 0.08 * Math.sin(frame.now / 450);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = frame.portalReady ? 0.35 + pulse : pulse;
      ctx.drawImage(art.portal.canvas, art.portal.x + dx, art.portal.y);
      ctx.restore();
      // 6. 간판 글자 (앱이 렌더링). 단계 사이 로비: 간판 = 다음 스테이지 이름, 포털 위 띠 = 「STAGE n 입구」
      const text = portalSignText(scene);
      label(text.sign, points.sign.x + dx, points.sign.y, text.sign.length > 4 ? 24 : 34, '#fff1c8', '#3a1a0c'); // 간판 폭 안: 긴 이름은 작게
      if (text.banner) {
        const by = art.portal.y + 18;
        ctx.font = `700 26px ${FONT.base}`;
        const bw = Math.ceil(ctx.measureText(text.banner).width) + 36;
        ctx.fillStyle = 'rgba(29,22,48,0.85)';
        ctx.fillRect(Math.round(points.swirl.x + dx - bw / 2), by - 20, bw, 40);
        ctx.fillStyle = '#f2c94c';
        ctx.fillRect(Math.round(points.swirl.x + dx - bw / 2), by + 18, bw, 3);
        label(text.banner, points.swirl.x + dx, by, 26, '#ffe28a', '#1d1630');
      }
      const sign = art.stationSign;
      label('소망역', sign.x + sign.canvas.width * 0.6, sign.y + sign.canvas.height * 0.5, 26, '#fbe6b4', '#2a1408');
      // 열차 글자 SOMANG EXPRESS는 v2 그림에 이미 있다 (앱이 따로 그리지 않음)
      }

      // 7. 들어가는 중인 캐릭터. 처음 로비: 객차 문으로 걸어가 계단을 올라 사라짐 / 그 밖: 포털로 빨려 들어가며 작아짐 + 반짝임
      if (scene.kind === 'initial' && frame.marker) drawMarker(frame.marker);
      for (const e of scene.kind === 'initial' ? frame.entering ?? [] : []) boardTrain(e, frame.now);
      for (const e of scene.kind === 'initial' ? [] : frame.entering ?? []) {
        const k = Math.min(1, (frame.now - e.startedAt) / ENTER_FX_MS);
        const fromX = e.fromX * K;
        const x = fromX + (points.swirl.x + Math.round((scene.portalX - PORTAL_X) * K) - fromX) * Math.min(1, k * 1.6);
        character(e.avatar, x, 0, frame.now, 0, 1 - k, CHAR_SCALE * (1 - 0.6 * k), e.id);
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
        character(a.avatar, x, a.dir, frame.now, a.id.length + a.name.length, 1, CHAR_SCALE, a.id);
      }
      for (const id of smooth.keys()) if (!seen.has(id)) smooth.delete(id);
      for (const e of frame.entering ?? []) seen.add(e.id);
      for (const id of facings.keys()) if (!seen.has(id)) facings.delete(id);

      // 9. 이름표 (겹치면 위 줄로). 기본 높이는 기존 캐릭터 기준, 더 큰 캐릭터(Idle PNG)는 머리 위로 올린다
      const tagYOf = (a: LobbyActor) => walkY - Math.max(WALKER_H * CHAR_SCALE, characterHeight(a.avatar)) - TAG_H - 4;
      // 내 이름표를 숨기면(휴대폰) 다른 사람 이름표 줄 배치에서도 뺀다 (보이지 않는 판 때문에 위로 밀리지 않게)
      const tagged = ordered.filter((a) => selfTag || !a.self);
      const rows = layoutTags(tagged.map((a) => ({ id: a.id, x: smooth.get(a.id)!, w: tagWidth(a.name, !!a.self) })));
      for (const a of tagged) nameTag(a.name, smooth.get(a.id)!, tagYOf(a) - (rows.get(a.id) ?? 0) * (TAG_H + 2), !!a.self);
      const me = ordered.find((a) => a.self);
      if (me) {
        // 내 표시 화살표: 이름표가 있으면 그 위, 없으면 머리 바로 위
        const x = Math.round(smooth.get(me.id)!);
        const top = selfTag ? tagYOf(me) - (rows.get(me.id) ?? 0) * (TAG_H + 2) : tagYOf(me) + TAG_H - 2;
        const y = top - 16 + Math.round(Math.sin(frame.now / 200) * 3);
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

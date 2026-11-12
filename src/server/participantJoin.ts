/**
 * QR 참가자 탑승 처리 (Supabase Edge Function `participant-join`, 로그인 없이 호출).
 *
 * 참가자는 Supabase 계정이 없다. 대신 두 단계로 나눈다 (docs/LOBBY_GAME_FLOW.md 1.5):
 * 1) lookup: 이름으로 명단 후보 조회 (공개 화면에 이미 보이는 정보만 반환)
 * 2) confirm: 본인 확인(IDENTIFIED). 이름이 일치하면 기기 토큰을 발급해 로비에 들어갈 자격만 준다.
 *    게임 기록은 남기지 않는다. 다시 열었을 때는 이름을 다시 입력하고, 저장된 토큰으로 같은 참가자를 잇는다.
 * 3) enter: 로비 가운데 포털의 "입장하기"(ENTERED). 기존 엔진의 BOARD를 한 번만 기록한다.
 * 토큰만으로 참가자를 되살리는 요청(예전 resume)은 없다: 이름 화면을 건너뛰지 않기 위해서다.
 *
 * 보안 경계
 * - 이 함수가 기록할 수 있는 것은 "본인 확인된 기기의 참가자 BOARD" 하나뿐이다 (다른 명령 불가).
 * - 포털 거리 검사는 휴대폰이 보낸 위치로 한다. 위치 자체는 휴대폰이 정하므로 보안 장치가 아니라
 *   오작동(멀리서 누름) 방지용이다. 신원은 기기 토큰으로 서버가 판단한다.
 * - 참가자 1명당 활성 기기 1대 (DB 유일 인덱스). 토큰 원문은 저장하지 않고 SHA-256 해시만 저장한다.
 * - 잘못 연결된 기기는 운영자가 game-command의 release로 해제한다.
 */
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import type { AvatarSpec, GameCommand, GameContext, GameEvent, Participant } from '../game/types';
import type { AppendInput } from './commandService';
import { INITIAL_SCENE, nearPortal, PORTAL_ENTER_RANGE, TRANSIT_PORTAL_X } from '../lobby/geometry';

export interface DeviceRow {
  sessionId: string;
  participantId: string;
  tokenHash: string;
  revokedAt: string | null;
}

export interface JoinRepository {
  loadContent(sessionId: string): Promise<GameContext | null>;
  loadEvents(sessionId: string): Promise<GameEvent[]>;
  appendEvent(input: AppendInput): Promise<'ok' | 'conflict'>;
  findDeviceByHash(sessionId: string, tokenHash: string): Promise<DeviceRow | null>; // 활성 기기만
  activeDeviceFor(sessionId: string, participantId: string): Promise<DeviceRow | null>;
  /** 'conflict' = 그 참가자에게 이미 활성 기기가 있음 (동시 요청 포함) */
  insertDevice(row: Omit<DeviceRow, 'revokedAt'>): Promise<'ok' | 'conflict'>;
}

export interface JoinCandidate {
  participantId: string;
  name: string; // 화면 표시 이름 (displayName 우선)
  avatar: AvatarSpec;
  entered: boolean; // 포털로 입장함 (엔진의 boarded)
  claimed: boolean; // 다른 기기가 이미 연결됨
}

type JoinCode = 'BAD_REQUEST' | 'NOT_FOUND' | 'AMBIGUOUS' | 'ALREADY_CLAIMED' | 'TOKEN_INVALID' | 'REJECTED' | 'CONFLICT';

/** 입장한 곳: 처음 로비 포털 / 단계 사이 로비 입구 / 진행 중인 스테이지에 바로 참가 */
export type JoinScene = 'initial' | 'transit' | 'stage';

export interface JoinParticipant {
  id: string;
  name: string;
  avatar: AvatarSpec;
}

export type JoinBody =
  | { ok: true; candidates: JoinCandidate[] }
  | { ok: true; deviceToken: string; participant: JoinParticipant; entered: boolean }
  | { ok: true; participant: JoinParticipant; entered: true; alreadyEntered: boolean; scene?: JoinScene }
  | { ok: false; code: JoinCode; error: string };

export interface JoinResponse {
  status: number;
  body: JoinBody;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{40,100}$/;
const MAX_NAME = 30;
const MAX_ATTEMPTS = 3;

const fail = (status: number, code: JoinCode, error: string): JoinResponse => ({ status, body: { ok: false, code, error } });

/** 이름 비교용: 유니코드 정규화, 모든 공백 제거, 영문 소문자 */
export function normalizeName(name: string): string {
  return name.normalize('NFC').replace(/\s+/g, '').toLowerCase();
}

/** 기기 토큰: 32바이트 난수 (base64url) */
export function createDeviceToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const label = (p: Participant) => p.displayName ?? p.name;
const publicParticipant = (p: Participant) => ({ id: p.id, name: label(p), avatar: p.avatar });

export interface JoinRequestContext {
  payload: unknown;
  now: number;
}

export async function handleParticipantJoin(req: JoinRequestContext, repo: JoinRepository): Promise<JoinResponse> {
  const p = (typeof req.payload === 'object' && req.payload !== null ? req.payload : {}) as Record<string, unknown>;
  if (typeof p.sessionId !== 'string' || !UUID.test(p.sessionId)) return fail(400, 'BAD_REQUEST', '세션 정보가 올바르지 않습니다.');
  const sessionId = p.sessionId;
  const action = p.action;
  if (action !== 'lookup' && action !== 'confirm' && action !== 'enter') return fail(400, 'BAD_REQUEST', '알 수 없는 요청입니다.');

  const content = await repo.loadContent(sessionId);
  if (!content) return fail(404, 'NOT_FOUND', '진행 중인 게임을 찾을 수 없습니다.');

  const nameOk = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_NAME;

  if (action === 'lookup') {
    if (!nameOk(p.name)) return fail(400, 'BAD_REQUEST', '이름을 입력해 주세요.');
    const key = normalizeName(p.name);
    const matches = content.participants.filter((x) => normalizeName(x.name) === key);
    if (matches.length === 0) return fail(404, 'NOT_FOUND', '명단에서 이름을 찾지 못했습니다. 이름을 확인하거나 운영자에게 문의해 주세요.');
    // 동명이인을 화면 표시 이름으로 구분할 수 없으면 본인 확인을 운영자에게 맡긴다
    if (new Set(matches.map(label)).size < matches.length) {
      return fail(409, 'AMBIGUOUS', '같은 이름이 여러 명 있어요. 운영자에게 탑승을 요청해 주세요.');
    }
    const state = createGameEngine(content, await repo.loadEvents(sessionId)).state;
    const candidates: JoinCandidate[] = [];
    for (const m of matches) {
      candidates.push({
        participantId: m.id, name: label(m), avatar: m.avatar,
        entered: !!state.boarded[m.id],
        claimed: (await repo.activeDeviceFor(sessionId, m.id)) !== null,
      });
    }
    return { status: 200, body: { ok: true, candidates } };
  }

  if (action === 'enter') return enter(p, sessionId, content, req.now, repo);

  // confirm (본인 확인)
  if (typeof p.participantId !== 'string' || !nameOk(p.name)) return fail(400, 'BAD_REQUEST', '참가자 정보가 올바르지 않습니다.');
  const participant = content.participants.find((x) => x.id === p.participantId);
  // ID만 알아서는 확인할 수 없다: 입력한 이름이 그 참가자의 이름과 일치해야 한다
  if (!participant || normalizeName(participant.name) !== normalizeName(p.name)) {
    return fail(404, 'NOT_FOUND', '명단에서 이름을 찾지 못했습니다.');
  }
  const state = createGameEngine(content, await repo.loadEvents(sessionId)).state;
  if (state.phase === 'finished') return fail(422, 'REJECTED', '게임이 종료되었습니다.');
  const entered = !!state.boarded[participant.id];

  // 이 기기가 이미 이 참가자로 연결되어 있으면(재시도·재접속) 같은 토큰을 이어 쓴다
  if (typeof p.deviceToken === 'string' && TOKEN.test(p.deviceToken)) {
    const mine = await repo.findDeviceByHash(sessionId, await hashToken(p.deviceToken));
    if (mine && mine.participantId === participant.id) {
      return { status: 200, body: { ok: true, deviceToken: p.deviceToken, participant: publicParticipant(participant), entered } };
    }
  }
  if (await repo.activeDeviceFor(sessionId, participant.id)) return fail(409, 'ALREADY_CLAIMED', CLAIMED_MESSAGE);
  const token = createDeviceToken();
  const inserted = await repo.insertDevice({ sessionId, participantId: participant.id, tokenHash: await hashToken(token) });
  if (inserted === 'conflict') return fail(409, 'ALREADY_CLAIMED', CLAIMED_MESSAGE);
  return { status: 200, body: { ok: true, deviceToken: token, participant: publicParticipant(participant), entered } };
}

const CLAIMED_MESSAGE = '이미 다른 휴대폰으로 연결된 이름이에요. 본인이 맞다면 운영자에게 알려 주세요.';

/**
 * 입장: 기기 토큰 → 참가자 → 지금 공유 진행 단계에 맞는 엔진 명령 하나 (2026-11-06 단계 사이 로비).
 * - 처음 로비(게임 시작 전): 가운데 포털 근처에서 BOARD (기존 그대로)
 * - 단계 사이 로비(transit): 오른쪽 입구 근처에서 ENTER_STAGE (그 사람의 위치만, 처음 접속한 사람은 이때 참가자가 됨)
 * - 스테이지 진행 중(브리핑 포함) 처음 접속한 사람: 지금 스테이지에 바로 참가 (BOARD, 위치 확인 없음.
 *   이미 끝난 스테이지로 보내지 않는다)
 * 이 함수가 기록할 수 있는 것은 본인 확인된 기기의 참가자 BOARD/ENTER_STAGE뿐이다 (공유 진행은 바꾸지 못함).
 * 이미 입장했으면 기록 없이 성공(멱등). 동시에 여러 요청이 와도 이벤트 순번(seq) 충돌로 하나만 기록되고,
 * 나머지는 다시 읽어 "이미 입장"으로 끝난다. 운영자가 입장을 취소(UNBOARD)하면 다시 입장할 수 있다.
 */
async function enter(p: Record<string, unknown>, sessionId: string, content: GameContext, now: number, repo: JoinRepository): Promise<JoinResponse> {
  if (typeof p.deviceToken !== 'string' || !TOKEN.test(p.deviceToken)) return fail(401, 'TOKEN_INVALID', '이름을 다시 입력해 주세요.');
  const device = await repo.findDeviceByHash(sessionId, await hashToken(p.deviceToken));
  const participant = device && content.participants.find((x) => x.id === device.participantId);
  if (!device || !participant) return fail(401, 'TOKEN_INVALID', '이름을 다시 입력해 주세요.');
  const x = typeof p.x === 'number' && Number.isFinite(p.x) ? p.x : null;
  const ok = (alreadyEntered: boolean, scene: JoinScene): JoinResponse =>
    ({ status: 200, body: { ok: true, participant: publicParticipant(participant), entered: true, alreadyEntered, scene } });

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const engine = createGameEngine(content, await repo.loadEvents(sessionId));
    const s = engine.state;
    let cmd: GameCommand;
    let scene: JoinScene;
    if (s.phase === 'finished') return fail(422, 'REJECTED', '게임이 종료되었습니다.');
    if (s.phase === 'lobby') {
      // 처음 로비: 소망호 객차 문(계단) 앞에서 탑승 (2026-11-12, 예전 가운데 포털 대신). 거리 범위·BOARD 명령은 그대로
      if (x === null || !nearPortal(x, PORTAL_ENTER_RANGE, INITIAL_SCENE.portalX)) return fail(422, 'REJECTED', '소망호 문 앞으로 가서 탑승해 주세요.');
      if (s.boarded[participant.id]) return ok(true, 'initial');
      cmd = { type: 'BOARD', participantId: participant.id };
      scene = 'initial';
    } else if (s.stagePhase === 'transit') {
      if (x === null || !nearPortal(x, PORTAL_ENTER_RANGE, TRANSIT_PORTAL_X)) return fail(422, 'REJECTED', '오른쪽 입구 가까이 가서 입장해 주세요.');
      if (s.transitEntered[participant.id]) return ok(true, 'transit');
      cmd = { type: 'ENTER_STAGE', participantId: participant.id };
      scene = 'transit';
    } else {
      if (s.boarded[participant.id]) return ok(true, 'stage');
      cmd = { type: 'BOARD', participantId: participant.id }; // 진행 중 처음 접속: 지금 스테이지에 참가
      scene = 'stage';
    }
    const result = engine.dispatch(cmd, now);
    if (!result.ok) return fail(422, 'REJECTED', result.error);
    if (result.duplicate) return ok(true, scene);
    const stored = await repo.appendEvent({ sessionId, event: result.event, actor: null, view: toPublicView(engine.state, content) });
    if (stored === 'ok') return ok(false, scene);
    // 충돌: 다른 명령(또는 같은 사람의 중복 요청)이 먼저 기록됨 → 다시 읽고 판단 (그 사이 단계가 바뀌었을 수도 있다)
  }
  return fail(409, 'CONFLICT', '잠시 후 다시 시도해 주세요.');
}

/**
 * QR 참가자 탑승 처리 (Supabase Edge Function `participant-join`, 로그인 없이 호출).
 *
 * 참가자는 Supabase 계정이 없다. 대신:
 * 1) lookup: 이름으로 명단 후보 조회 (공개 화면에 이미 보이는 정보만 반환)
 * 2) confirm: 이름이 그 참가자와 일치하면 기기 토큰을 발급하고, 기존 엔진의 BOARD로 탑승을 기록
 * 3) resume: 휴대폰에 저장된 토큰으로 다시 열었을 때 참가자·탑승 상태 확인
 *
 * 보안 경계
 * - 이 함수가 기록할 수 있는 것은 "이름이 일치한 참가자의 BOARD" 하나뿐이다 (다른 명령 불가).
 * - 참가자 1명당 활성 기기 1대 (DB 유일 인덱스). 토큰 원문은 저장하지 않고 SHA-256 해시만 저장한다.
 * - 잘못 연결된 기기는 운영자가 game-command의 release로 해제한다.
 */
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import type { AvatarSpec, GameContext, GameEvent, Participant } from '../game/types';
import type { AppendInput } from './commandService';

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
  boarded: boolean;
  claimed: boolean; // 다른 기기가 이미 연결됨
}

type JoinCode = 'BAD_REQUEST' | 'NOT_FOUND' | 'AMBIGUOUS' | 'ALREADY_CLAIMED' | 'TOKEN_INVALID' | 'REJECTED' | 'CONFLICT';

export type JoinBody =
  | { ok: true; candidates: JoinCandidate[] }
  | { ok: true; deviceToken: string; participant: { id: string; name: string; avatar: AvatarSpec }; boarded: boolean }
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
  if (action !== 'lookup' && action !== 'confirm' && action !== 'resume') return fail(400, 'BAD_REQUEST', '알 수 없는 요청입니다.');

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
        boarded: !!state.boarded[m.id],
        claimed: (await repo.activeDeviceFor(sessionId, m.id)) !== null,
      });
    }
    return { status: 200, body: { ok: true, candidates } };
  }

  if (action === 'resume') {
    if (typeof p.deviceToken !== 'string' || !TOKEN.test(p.deviceToken)) return fail(401, 'TOKEN_INVALID', '다시 등록해 주세요.');
    const device = await repo.findDeviceByHash(sessionId, await hashToken(p.deviceToken));
    const participant = device && content.participants.find((x) => x.id === device.participantId);
    if (!device || !participant) return fail(401, 'TOKEN_INVALID', '다시 등록해 주세요.');
    const state = createGameEngine(content, await repo.loadEvents(sessionId)).state;
    return { status: 200, body: { ok: true, deviceToken: p.deviceToken, participant: publicParticipant(participant), boarded: !!state.boarded[participant.id] } };
  }

  // confirm
  if (typeof p.participantId !== 'string' || !nameOk(p.name)) return fail(400, 'BAD_REQUEST', '참가자 정보가 올바르지 않습니다.');
  const participant = content.participants.find((x) => x.id === p.participantId);
  // ID만 알아서는 탑승할 수 없다: 입력한 이름이 그 참가자의 이름과 일치해야 한다
  if (!participant || normalizeName(participant.name) !== normalizeName(p.name)) {
    return fail(404, 'NOT_FOUND', '명단에서 이름을 찾지 못했습니다.');
  }

  // 이 기기가 이미 이 참가자로 연결되어 있으면(재시도·재접속) 새 토큰 없이 탑승만 보장
  let deviceToken: string | null = null;
  if (typeof p.deviceToken === 'string' && TOKEN.test(p.deviceToken)) {
    const mine = await repo.findDeviceByHash(sessionId, await hashToken(p.deviceToken));
    if (mine && mine.participantId === participant.id) deviceToken = p.deviceToken;
  }
  if (!deviceToken && (await repo.activeDeviceFor(sessionId, participant.id))) {
    return fail(409, 'ALREADY_CLAIMED', '이미 다른 휴대폰으로 탑승했어요. 본인이 맞다면 운영자에게 알려 주세요.');
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const engine = createGameEngine(content, await repo.loadEvents(sessionId));
    const alreadyBoarded = !!engine.state.boarded[participant.id];
    if (!alreadyBoarded) {
      const check = createGameEngine(content, engine.events).dispatch({ type: 'BOARD', participantId: participant.id }, req.now);
      if (!check.ok) return fail(422, 'REJECTED', check.error); // 예: 게임 종료 후
    }
    if (!deviceToken) {
      const token = createDeviceToken();
      const inserted = await repo.insertDevice({ sessionId, participantId: participant.id, tokenHash: await hashToken(token) });
      if (inserted === 'conflict') return fail(409, 'ALREADY_CLAIMED', '이미 다른 휴대폰으로 탑승했어요. 본인이 맞다면 운영자에게 알려 주세요.');
      deviceToken = token;
    }
    if (alreadyBoarded) {
      return { status: 200, body: { ok: true, deviceToken, participant: publicParticipant(participant), boarded: true } };
    }
    // 기존 엔진으로 BOARD 기록. commandId로 같은 기기의 재시도는 한 번만 적용된다
    const result = engine.dispatch({ type: 'BOARD', participantId: participant.id, commandId: `join:${participant.id}:${(await hashToken(deviceToken)).slice(0, 16)}` }, req.now);
    if (!result.ok) return fail(422, 'REJECTED', result.error);
    if (result.duplicate) return { status: 200, body: { ok: true, deviceToken, participant: publicParticipant(participant), boarded: true } };
    const stored = await repo.appendEvent({ sessionId, event: result.event, actor: null, view: toPublicView(engine.state, content) });
    if (stored === 'ok') return { status: 200, body: { ok: true, deviceToken, participant: publicParticipant(participant), boarded: true } };
    // 충돌: 다른 명령이 먼저 기록됨 → 다시 읽고 재시도 (기기는 이미 등록됨)
  }
  return fail(409, 'CONFLICT', '잠시 후 다시 시도해 주세요.');
}

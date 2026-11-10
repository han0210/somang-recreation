/**
 * 엔딩 광장 최종 순위 오버레이 (운영자 ON/OFF, 2026-11-10).
 * 예전: 「최종 순위 발표」 = FINISH_GAME → phase finished → 엔딩 광장이 사라지고 별도 순위 화면.
 * 지금: ESCAPE_RANKING {visible} → 엔딩 광장(공개 상태 escape.plaza)은 그대로, plaza.rankingVisible만 바뀜.
 */
import { describe, expect, it } from 'vitest';
import { rankingLayout } from '../projector/finalRankingLayout';
import { handleParticipantJoin } from '../server/participantJoin';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { type FinalAction } from './finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM as ROOM } from './finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { participantLocation, toPublicView } from './publicView';
import type { GameCommand } from './types';

const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const ring = (lock: string, index: number) => mech({ kind: 'ring', lock, index, delta: 1 });
const dial = (lock: string, code: string): GameCommand[] => [...code].flatMap((d, i) => Array.from({ length: Number(d) }, () => ring(lock, i)));
const room2 = (a: unknown) => ({ type: 'ESCAPE_MECH', roomId: 'room2', action: a }) as GameCommand;
const RANK_ON: GameCommand = { type: 'ESCAPE_RANKING', visible: true };
const RANK_OFF: GameCommand = { type: 'ESCAPE_RANKING', visible: false };

/** p1·p2·p3 입장, Stage 1에서 p1·p2 같은 점수(공동 1위), p3 0점 → Stage 3 엔딩 광장 */
const toPlaza: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' }, { type: 'BOARD', participantId: 'p3' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }, { type: 'GRANT_EXP', participantId: 'p2' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
  ...[[0, 1], [1, 3], [2, 3]].flatMap(([a, b]) => [room2({ kind: 'photo', slot: a }), room2({ kind: 'photo', slot: b })]),
  ...[0, 1, 2, 3].flatMap((i) => [room2({ kind: 'symbol', slot: i }), room2({ kind: 'symbol', slot: i })]),
  room2({ kind: 'takeKey' }), room2({ kind: 'openBox' }),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'medallion', index: i }))),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'ring', index: i, delta: 1 }))),
  room2({ kind: 'unlock' }),
  ...[7, 8, 9, 10].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
  ...dial('hope', '4526'), mech({ kind: 'unlock', lock: 'hope' }), ...dial('start', '3521'), mech({ kind: 'unlock', lock: 'start' }),
  mech({ kind: 'tile', lock: 'start', index: 1 }), mech({ kind: 'tile', lock: 'hope', index: 2 }), mech({ kind: 'confirmTiles' }),
  { type: 'ESCAPE_ADVANCE', toStep: 11 },
];

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxAllRooms);
  for (const c of [...toPlaza, ...extra]) {
    const r = e.dispatch(c, 1000);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return e;
}
const view = (e: ReturnType<typeof engineAt>) => toPublicView(e.state, ctxAllRooms);
const plaza = (e: ReturnType<typeof engineAt>) => view(e).escape!.plaza!;

describe('엔딩 광장 최종 순위 ON/OFF', () => {
  it('엔딩 광장에 들어오면 기본은 숨김', () => {
    expect(plaza(engineAt()).rankingVisible).toBe(false);
  });
  it('ON → 표시, OFF → 숨김, 여러 번 반복해도 엔딩 광장·게임 진행 중 그대로 (장면 전환 없음)', () => {
    const e = engineAt();
    const stepBefore = e.state.escape!.stepIndex;
    for (let i = 0; i < 3; i++) {
      expect(e.dispatch(RANK_ON).ok).toBe(true);
      expect(plaza(e).rankingVisible).toBe(true);
      expect(e.dispatch(RANK_OFF).ok).toBe(true);
      expect(plaza(e).rankingVisible).toBe(false);
    }
    const v = view(e);
    expect(v.phase).toBe('playing'); // FINISH_GAME 아님
    expect(v.escape!.step.kind).toBe('ending');
    expect(e.state.escape!.stepIndex).toBe(stepBefore);
    expect(participantLocation(v, 'p1')).toBe('ending'); // 휴대폰도 계속 광장
  });
  it('같은 상태로 다시 보내면 거부 (기록 안 쌓임), 광장 밖에서는 거부', () => {
    const e = engineAt();
    expect(e.dispatch(RANK_OFF).ok).toBe(false);
    e.dispatch(RANK_ON);
    expect(e.dispatch(RANK_ON).ok).toBe(false);
    const before = createGameEngine(ctxAllRooms);
    for (const c of toPlaza.slice(0, -1)) before.dispatch(c, 1000);
    expect(before.dispatch(RANK_ON).ok).toBe(false); // 초대장 단계(광장 전)
    expect(createGameEngine(ctxAllRooms).dispatch(RANK_ON).ok).toBe(false); // 로비
  });
  it('단체 사진 상태는 그대로: 멈춤 중 ON/OFF해도 멈춤 유지, 사진이 자동으로 시작되지 않음', () => {
    const e = engineAt();
    e.dispatch(RANK_ON);
    expect(plaza(e).photo).toBeNull(); // 순위 표시가 사진을 시작하지 않음
    e.dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }, 50_000);
    const photo = plaza(e).photo;
    e.dispatch(RANK_OFF);
    e.dispatch(RANK_ON);
    expect(plaza(e).photo).toEqual(photo);
    expect(plaza(e).invitation).toEqual(view(engineAt()).escape!.plaza!.invitation); // 현수막(장면) 그대로
  });
  it('순위 자료는 기존 공개 상태 ranking 그대로 (점수 변화 없음, 공동 순위, 순위 대상만)', () => {
    const e = engineAt();
    const before = view(e).ranking;
    e.dispatch(RANK_ON);
    const v = view(e);
    expect(v.ranking).toEqual(before);
    expect(v.ranking.map((r) => [r.id, r.rank, r.points])).toEqual([['p1', 1, 50], ['p2', 1, 50], ['p3', 3, 0]]);
    const { podium, rest } = rankingLayout(v.ranking);
    expect(podium.map((p) => p.id).sort()).toEqual(['p1', 'p2']); // 공동 1위 둘 다 시상대
    expect(rest.map((p) => p.id)).toEqual(['p3']); // 0점은 시상대 제외 (기존 시상 규칙)
    expect(v.ranking.some((r) => r.id === 'p4')).toBe(false); // 입장하지 않은 0점 참가자는 순위 대상 아님
  });
  it('새로고침·재접속(기록 재생)해도 ON/OFF 상태가 같다', () => {
    const e = engineAt([RANK_ON]);
    const replayed = replayEvents(e.events, ctxAllRooms);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxAllRooms).escape!.plaza!.rankingVisible).toBe(true);
    e.dispatch(RANK_OFF);
    expect(toPublicView(replayEvents(e.events, ctxAllRooms).state, ctxAllRooms).escape!.plaza!.rankingVisible).toBe(false);
  });
  it('운영자만: 비운영자 403, 참가자 휴대폰 경로(participant-join)는 순위 표시를 바꿀 수 없음', async () => {
    const events = [...engineAt().events];
    const repo: GameRepository = {
      loadContent: async () => ctxAllRooms, loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) { events.push(event); return 'ok'; },
      resetSession: async () => undefined, revokeDevices: async () => 0,
    };
    let n = 0;
    const send = (command: GameCommand, isOperator: boolean, userId: string | null = 'x') => handleGameCommand({
      userId, isOperator, payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...command, commandId: `c-${++n}` } }, now: 99,
    }, repo);
    expect((await send(RANK_ON, false)).status).toBe(403);
    expect((await send(RANK_ON, false, null)).status).toBe(401);
    const join = await handleParticipantJoin({
      payload: { sessionId: '11111111-1111-4111-8111-111111111111', action: 'ranking', visible: true }, now: 1,
    }, { ...repo, findDeviceByHash: async () => null, activeDeviceFor: async () => null, insertDevice: async () => 'ok' });
    expect(join.status).toBe(400);
    expect(toPublicView(createGameEngine(ctxAllRooms, events).state, ctxAllRooms).escape!.plaza!.rankingVisible).toBe(false);
    expect((await send(RANK_ON, true)).status).toBe(200);
    expect(toPublicView(createGameEngine(ctxAllRooms, events).state, ctxAllRooms).escape!.plaza!.rankingVisible).toBe(true);
  });
});

/**
 * 단계 사이 로비 화면 판정 (프로젝터·휴대폰·운영자 공용 순수 함수, 2026-11-06).
 * 2026-11-14부터 새 세션은 로비 없이 바로 다음 스테이지로 간다. 이 화면들은 예전 기록(로비 상태)을 복원한 세션에서만 쓰인다.
 * 화면은 공유 상태만 따른다: 입장 연출은 새로 enteredNext가 된 사람만, 처음 연 화면·장면이 바뀐 직후는 연출 없음.
 */
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import type { GameEvent, StageClear } from '../game/types';
import { INITIAL_SCENE, transitScene, TRANSIT_PORTAL_X } from '../lobby/geometry';
import { portalSignText } from '../lobby/lobbyRenderer';
import { stillInScene } from '../join/PhoneLobby';
import { transitRoster } from '../host/TransitPanel';
import { detectEntries, enteredIn } from './ProjectorLobby';

function transitView() {
  const c = officialContent();
  const e = createGameEngine(c);
  for (const id of ['b01', 'b02', 's01']) e.dispatch({ type: 'BOARD', participantId: id });
  e.dispatch({ type: 'START_GAME' });
  e.dispatch({ type: 'START_STAGE', stageId: 2 });
  e.dispatch({ type: 'BEGIN_STAGE' });
  for (let i = 0; i < c.questions.filter((q) => q.stageId === 2).length; i++) {
    e.dispatch({ type: 'REVEAL_ANSWER' });
    e.dispatch({ type: 'NEXT_QUESTION' });
  }
  // 예전 세션 기록으로 (완료 기록에 direct 없음 → 단계 사이 로비)
  const legacy = e.events.map((x) => {
    const cl = (x as { clears?: StageClear }).clears;
    if (!cl?.direct) return x;
    const { direct: _d, ...rest } = cl;
    return { ...x, clears: rest } as GameEvent;
  });
  const old = createGameEngine(c, legacy);
  expect(old.state.stagePhase).toBe('transit');
  return { c, e: old };
}

describe('단계 사이 로비 화면 판정', () => {
  it('입구 간판: 처음 로비는 「입장하기」, 단계 사이 로비는 다음 스테이지 이름 + 「STAGE n 입구」(마지막은 FINAL STAGE)', () => {
    expect(portalSignText(INITIAL_SCENE)).toEqual({ sign: '입장하기', banner: null });
    expect(portalSignText(transitScene(3, 'ESCAPE ROOM'))).toEqual({ sign: 'ESCAPE ROOM', banner: 'FINAL STAGE 입구' });
    expect(portalSignText(transitScene(2, 'SPEED QUIZ'))).toEqual({ sign: 'SPEED QUIZ', banner: 'STAGE 2 입구' });
  });
  it('프로젝터 입장 연출: 새로 입구로 들어간 사람만 (처음 로비 입장 기록은 단계 사이 로비에서 연출하지 않음)', () => {
    const { c, e } = transitView();
    const scene = transitScene(3, 'ESCAPE ROOM');
    const v0 = toPublicView(e.state, c);
    const prev = new Set(v0.participants.filter(enteredIn(scene)).map((p) => p.id));
    expect(prev.size).toBe(0); // 모두 boarded지만 아직 입구 입장은 없음
    e.dispatch({ type: 'ENTER_STAGE', participantId: 'b02' });
    const r = detectEntries(prev, toPublicView(e.state, c), new Map([['b02', 700]]), 5, scene);
    expect(r.started.map((s) => [s.id, s.fromX])).toEqual([['b02', 700]]);
    const again = detectEntries(r.boarded, toPublicView(e.state, c), new Map(), 6, scene);
    expect(again.started).toEqual([]); // 같은 상태 재전송은 연출 없음
    const unknownX = detectEntries(new Set(), toPublicView(e.state, c), new Map(), 7, scene);
    expect(unknownX.started[0]!.fromX).toBe(TRANSIT_PORTAL_X); // 위치를 모르면 입구에서 반짝임
  });
  it('휴대폰: 이 장면에 아직 남은 사람만 다른 참가자로 보임, 운영자 상태판: 입구 입장 / 로비 / 미참가', () => {
    const { c, e } = transitView();
    e.dispatch({ type: 'ENTER_STAGE', participantId: 's01' });
    const v = toPublicView(e.state, c);
    const scene = transitScene(3, 'ESCAPE ROOM');
    const shown = v.participants.filter((p) => p.boarded && stillInScene(scene, p)).map((p) => p.id);
    expect(shown).toEqual(['b01', 'b02']);
    expect(stillInScene(INITIAL_SCENE, { boarded: true })).toBe(false);
    const name = (id: string) => c.participants.find((p) => p.id === id)!.name;
    expect(transitRoster(v)).toEqual({ entered: [name('s01')], waiting: [name('b01'), name('b02')], notJoined: c.participants.length - 3 });
  });
});

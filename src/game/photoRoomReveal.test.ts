/**
 * ROOM 1: 가면을 맞히면 그 얼굴만 원본 사진으로 드러난다 (2026-11-10 요청).
 * 원본 사진 주소는 "이 브라우저에만 있는 로컬 사진 키(local:)"일 때만, 가면을 하나 이상 맞힌 뒤 공개 상태에 실린다.
 * 외부 주소(https·/…)면 문이 열리기 전에는 절대 보내지 않는다 (주소만 알면 안 맞힌 얼굴까지 보이므로).
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { createGameEngine } from './engine';
import { withPhotoRoom } from './escape';
import { ctxEscape, TEST_SCRIPT } from './escapeFixtures';
import { maskPuzzleId, passwordPuzzleId, type PhotoRoom } from './photoRoom';
import { ctxPhotoRoom, TEST_ROOM } from './photoRoomFixtures';
import { toPublicView } from './publicView';
import type { GameCommand, GameContext } from './types';
import { PhotoRoomScreen, revealImageStyle } from '../projector/PhotoRoomScreen';

const LOCAL_ROOM: PhotoRoom = { ...TEST_ROOM, maskedPhotoUrl: 'local:room1-masked', revealedPhotoUrl: 'local:room1-original' };
const ctxLocal: GameContext = { ...ctxEscape, escape: withPhotoRoom(TEST_SCRIPT, LOCAL_ROOM) };
const toRoom: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
];
const solve = (no: number, answer: string): GameCommand => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, no), answer });
function at(ctx: GameContext, extra: GameCommand[]) {
  const e = createGameEngine(ctx);
  for (const c of [...toRoom, ...extra]) { const r = e.dispatch(c); if (!r.ok) throw new Error(`${c.type}: ${r.error}`); }
  return toPublicView(e.state, ctx);
}

describe('맞힌 가면의 얼굴 공개', () => {
  it('로컬 사진: 아무것도 못 맞혔으면 원본 키가 없다', () => {
    expect(at(ctxLocal, []).escape!.photoRoom!.facePhotoUrl).toBeNull();
    expect(JSON.stringify(at(ctxLocal, []))).not.toContain('room1-original');
  });
  it('로컬 사진: 하나 맞히면 원본 키가 실린다', () => {
    const v = at(ctxLocal, [solve(2, '테스트나')]);
    expect(v.escape!.photoRoom!.facePhotoUrl).toBe('local:room1-original');
  });
  it('원본 사진을 아직 못 읽었으면(이 브라우저에 없음) 가면을 그대로 둔다 — 얼굴 자리가 비지 않음', () => {
    const v = at(ctxLocal, [solve(2, '테스트나')]);
    const html = renderToStaticMarkup(createElement(PhotoRoomScreen, { view: v }));
    expect(html).not.toContain('pr-face-reveal');
    expect(html.match(/class="pr-face-mask"/g)).toHaveLength(5);
  });
  it('공개 타원 안의 원본 사진 위치: 타원 가운데가 사진의 같은 지점을 가리킨다', () => {
    const box = { left: 0.1, top: 0.4, width: 0.2, height: 0.25 };
    const st = revealImageStyle(box);
    const n = (v: unknown) => parseFloat(String(v)) / 100;
    // 타원 좌표 0.5(가운데) → 사진 좌표 = (0.5 - left') / width'
    const photoX = (0.5 - n(st.left)) / n(st.width);
    const photoY = (0.5 - n(st.top)) / n(st.height);
    expect(photoX).toBeCloseTo(box.left + box.width / 2, 6);
    expect(photoY).toBeCloseTo(box.top + box.height / 2, 6);
  });
  it('외부 주소 사진: 문이 열리기 전에는 원본 주소를 보내지 않는다 (가면 유지)', () => {
    const e = createGameEngine(ctxPhotoRoom);
    for (const c of [{ type: 'BOARD', participantId: 'p1' }, ...toRoom.slice(1), solve(1, '테스트가')] as GameCommand[]) e.dispatch(c);
    const v = toPublicView(e.state, ctxPhotoRoom);
    expect(v.escape!.photoRoom!.facePhotoUrl).toBeNull();
    expect(JSON.stringify(v)).not.toContain('original-secret');
  });
  it('문이 열리면 사진 전체가 원본이므로 따로 보낼 필요가 없다', () => {
    const all = ['테스트가', '테스트나', '테스트다', '테스트라', '테스트마'].map((n, i) => solve(i + 1, n));
    const v = at(ctxLocal, [...all, { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' }]);
    expect(v.escape!.photoRoom!.photoUrl).toBe('local:room1-original');
    expect(v.escape!.photoRoom!.facePhotoUrl).toBeNull();
  });
});

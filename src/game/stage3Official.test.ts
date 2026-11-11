/**
 * 공식 Stage 3 콘텐츠 조립·진행 테스트 (private/stage3-story·room1·2·3.json이 있을 때만).
 * 공식 명단 + Stage 3 대본으로 서버 검사를 통과하는지, 실제 정답으로 ROOM 1 → 2 → 3 → 엔딩 광장 → 최종 순위까지 가는지 확인한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { validateGameContent } from '../server/contentSeed';
import { createGameEngine } from './engine';
import { isScriptFinal } from './escape';
import type { FinalRoom } from './finalRoom';
import { maskPuzzleId, passwordPuzzleId, type PhotoRoom } from './photoRoom';
import { participantLocation, toPublicView } from './publicView';
import { SYMBOL_CYCLE, type SeasonsRoom } from './seasonsRoom';
import { buildStage3Script, type Stage3Story, withStage3Escape } from './stage3Script';
import type { GameCommand, GameContext } from './types';

const FILES = ['stage3-story', 'stage3-room1', 'stage3-room2', 'stage3-room3'].map((n) => `private/${n}.json`);
const HAS = FILES.every((f) => existsSync(f));

describe.skipIf(!HAS)('공식 Stage 3 「사라진 종착역」', () => {
  const [story, room1, room2, room3] = FILES.map((f) => JSON.parse(readFileSync(f, 'utf8'))) as [Stage3Story, PhotoRoom, SeasonsRoom, FinalRoom];
  const script = buildStage3Script(story, { room1, room2, room3 });
  const ctx: GameContext = withStage3Escape(officialContent(), script);

  it('서버 콘텐츠 검사 통과, Stage 3 = 방탈출(ESCAPE ROOM), 데모 퀴즈 문제 제거, 최종 대본', () => {
    const r = validateGameContent(ctx as never);
    expect(r.errors).toEqual([]);
    expect(ctx.stages.find((s) => s.id === 3)).toMatchObject({ title: 'ESCAPE ROOM', mode: 'escape' });
    expect(ctx.questions.some((q) => q.stageId === 3)).toBe(false);
    expect(script.steps).toHaveLength(12);
    expect(isScriptFinal(script)).toBe(true);
  });

  it('실제 정답으로 ROOM 1 → 2 → 3 → 엔딩 광장 → 최종 순위 (공개 상태에 정답 없음)', () => {
    const e = createGameEngine(ctx);
    const run = (c: GameCommand) => { const r = e.dispatch(c, 1000); if (!r.ok) throw new Error(`${c.type} ${JSON.stringify(c)}: ${r.error}`); };
    const adv = () => run({ type: 'ESCAPE_ADVANCE', toStep: e.state.escape!.stepIndex + 1 });
    const pub = () => toPublicView(e.state, ctx);
    const p0 = ctx.participants[0]!.id;
    run({ type: 'BOARD', participantId: p0 });
    run({ type: 'START_GAME' });
    for (const stageId of [2, 3] as const) { // 복구 경로(수동 시작)로 Stage 3까지
      if (e.state.stagePhase === 'briefing') run({ type: 'BEGIN_STAGE' });
      run({ type: 'START_STAGE', stageId });
    }
    if (e.state.stagePhase === 'briefing') run({ type: 'BEGIN_STAGE' });
    expect(pub().escape!.step.kind).toBe('travel');
    expect(participantLocation(pub(), p0)).toBe('stage'); // 방탈출 중 이동 없음
    const secrets = ['26816', room2.password, ...room3.locks.map((l) => l.code), '"21"'];
    const noSecrets = () => { const j = JSON.stringify(pub()); for (const s of secrets) expect(j).not.toContain(s); };
    noSecrets();
    adv(); adv(); // 장애물 → ROOM 1
    expect(pub().escape!.photoRoom).not.toBeNull();
    for (const m of room1.masks) run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(room1, m.no), answer: m.answer! });
    noSecrets();
    run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(room1), answer: room1.password.answer });
    adv(); adv(); adv(); adv(); // 해결 → 이동 → 장애물 → ROOM 2
    const m2 = (action: unknown) => run({ type: 'ESCAPE_MECH', roomId: room2.id, action } as GameCommand);
    // 사진: 선택 정렬로 정답 순서 만들기 (맞바꾸기)
    const seasonOf = new Map(room2.photos.map((p) => [p.id, p.season]));
    let order = [...room2.startPhotoOrder];
    for (let i = 0; i < 4; i++) {
      const j = order.findIndex((id) => seasonOf.get(id) === room2.solutionOrder[i]);
      if (j !== i) { m2({ kind: 'photo', slot: i }); m2({ kind: 'photo', slot: j }); [order[i], order[j]] = [order[j]!, order[i]!]; }
    }
    room2.startSymbols.forEach((s, i) => {
      const n = (SYMBOL_CYCLE.indexOf(room2.solutionOrder[i]!) - SYMBOL_CYCLE.indexOf(s) + 4) % 4;
      for (let k = 0; k < n; k++) m2({ kind: 'symbol', slot: i });
    });
    m2({ kind: 'takeKey' }); m2({ kind: 'openBox' });
    room2.medallions.forEach((m, i) => { for (let k = 0; k < (m.target - m.start + 4) % 4; k++) m2({ kind: 'medallion', index: i }); });
    expect(pub().escape!.seasonsRoom!.view).toBe('lock');
    [...room2.password].forEach((d, i) => { for (let k = 0; k < Number(d); k++) m2({ kind: 'ring', index: i, delta: 1 }); });
    noSecrets();
    m2({ kind: 'unlock' });
    adv(); adv(); adv(); adv(); // 해결 → 이동 → 장애물 → ROOM 3
    const m3 = (action: unknown) => run({ type: 'ESCAPE_MECH', roomId: room3.id, action } as GameCommand);
    for (const l of room3.locks) { [...l.code].forEach((d, i) => { for (let k = 0; k < Number(d); k++) m3({ kind: 'valve', lock: l.id, index: i, from: k }); }); }
    noSecrets();
    for (const l of room3.locks) m3({ kind: 'power', lock: l.id });
    expect(pub().escape!.finalRoom).toMatchObject({ solved: false, invitation: null, hope: { active: true } });
    (['inner', 'inner', 'outer'] as const).forEach((ring, click) => m3({ kind: 'hopeRing', ring, attempt: 0, click }));
    expect(pub().escape!.finalRoom).toMatchObject({ solved: true, invitation: { title: '11월 21일 — 소망부 마지막 교제' } });
    adv(); // 엔딩 광장
    expect(pub().escape!.plaza!.invitation!.title).toBe('11월 21일 — 소망부 마지막 교제');
    expect(participantLocation(pub(), p0)).toBe('ending');
    run({ type: 'FINISH_GAME' });
    expect(pub().phase).toBe('finished');
  });
});

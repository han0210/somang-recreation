/**
 * 공식 참가자 명단 (Patience of hope, 20명) 검증.
 * 이름·순서·구분은 프로젝트 소유자가 확정한 그대로여야 한다.
 */
import { describe, expect, it } from 'vitest';
import { createGameEngine, createInitialState } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { DEMO_PARTICIPANTS } from './participants';
import { OFFICIAL_BROTHERS, OFFICIAL_ROSTER, OFFICIAL_SISTERS, officialContent, officialParticipants, validateOfficialRoster } from './officialRoster';

const BROTHERS = ['유영훈', '김의종', '김하선', '노태열', '정병관', '안준혁', '정의찬', '김예훈', '백창대', '최현근'];
const SISTERS = ['남원빈', '박예은', '반예선', '류수정', '양은하', '안우리', '박유빈', '윤소정', '이차영', '이혜진'];

describe('공식 명단', () => {
  it('정확히 20명, 형제 10명·자매 10명, 이름·순서가 확정본과 같다', () => {
    expect(OFFICIAL_ROSTER).toHaveLength(20);
    expect(OFFICIAL_BROTHERS).toEqual(BROTHERS);
    expect(OFFICIAL_SISTERS).toEqual(SISTERS);
    expect(OFFICIAL_ROSTER.filter((p) => p.group === 'brother').map((p) => p.name)).toEqual(BROTHERS);
    expect(OFFICIAL_ROSTER.filter((p) => p.group === 'sister').map((p) => p.name)).toEqual(SISTERS);
  });
  it('ID·이름 중복 없음, ID는 고정 (형제 b01–b10, 자매 s01–s10)', () => {
    const ids = OFFICIAL_ROSTER.map((p) => p.id);
    expect(new Set(ids).size).toBe(20);
    expect(new Set(OFFICIAL_ROSTER.map((p) => p.name)).size).toBe(20);
    expect(ids).toEqual([...Array.from({ length: 10 }, (_, i) => `b${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 10 }, (_, i) => `s${String(i + 1).padStart(2, '0')}`)]);
  });
  it('참가자 데이터: 좌석 0–19 순서, 캐릭터 정보 있음, 표시 이름 별도 없음', () => {
    const ps = officialParticipants();
    expect(ps.map((p) => p.seat)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    expect(ps.every((p) => p.avatar && p.displayName === undefined)).toBe(true);
  });
  it('데모 참가자 이름이 하나도 없다', () => {
    const demo = new Set(DEMO_PARTICIPANTS.map((p) => p.name));
    expect(OFFICIAL_ROSTER.some((p) => demo.has(p.name))).toBe(false);
    expect(validateOfficialRoster(officialContent()).errors).toEqual([]);
  });
  it('초기 상태: 모두 EXP 0, 레벨 1, 미입장, 지급 기록 없음', () => {
    const view = toPublicView(createInitialState(), officialContent());
    expect(view.participants).toHaveLength(20);
    expect(view.participants.every((p) => p.points === 0 && !p.boarded && !('level' in p))).toBe(true);
    expect(createInitialState().grants).toEqual([]);
  });
  it('공식 명단과 다르면 검증 실패 (누락·추가·오타·데모 이름·구분 오류)', () => {
    const base = officialContent();
    const missing = { ...base, participants: base.participants.slice(1) };
    const typo = { ...base, participants: base.participants.map((p, i) => (i === 0 ? { ...p, name: '유영 훈' } : p)) };
    const demo = { ...base, participants: [...base.participants.slice(0, 19), { ...DEMO_PARTICIPANTS[0]!, seat: 19 }] };
    const wrongGroup = { ...base, participants: base.participants.map((p, i) => (i === 0 ? { ...p, group: 'sister' as const } : p)) };
    const dupId = { ...base, participants: base.participants.map((p, i) => (i === 1 ? { ...p, id: 'b01' } : p)) };
    for (const bad of [missing, typo, demo, wrongGroup, dupId]) expect(validateOfficialRoster(bad).errors.length).toBeGreaterThan(0);
  });
  it('EXP 지급과 Undo는 공식 명단에서도 개인별로 동작 (팀 점수 없음)', () => {
    const engine = createGameEngine(officialContent());
    expect(engine.dispatch({ type: 'BOARD', participantId: 'b01' }).ok).toBe(true);
    expect(engine.dispatch({ type: 'START_GAME' }).ok).toBe(true);
    // Stage 1(십자말): 브리핑 → 게임 시작 → 낱말 선택 → 정답 처리(+점수)
    expect(engine.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
    const q = officialContent().questions.find((x) => x.stageId === 1)!.id;
    expect(engine.dispatch({ type: 'SELECT_QUESTION', questionId: q }).ok).toBe(true);
    const grant = engine.dispatch({ type: 'SOLVE_CLUE', questionId: q, participantId: 'b01' });
    expect(grant.ok).toBe(true);
    expect(engine.state.exp.b01).toBeGreaterThan(0);
    expect(engine.state.exp.s01 ?? 0).toBe(0);
    const grantId = engine.state.grants.at(-1)!.id;
    expect(engine.dispatch({ type: 'REVOKE_GRANT', grantId }).ok).toBe(true);
    expect(engine.state.exp.b01).toBe(0);
  });
});

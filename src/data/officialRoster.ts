/**
 * Patience of hope 공식 참가자 명단 (프로젝트 소유자 확정, 2026-10-30, 20명).
 * 이름·순서·구분을 바꾸지 않는다. 명단 변경은 소유자 승인 후 이 파일만 고친다.
 * 2026-11-14 소유자 결정: b08 임동호 → 김예훈 (ID·좌석·구분은 그대로).
 *
 * - ID: 형제 b01–b10, 자매 s01–s10 (명단 순서, 고정). 캐릭터 에셋 파일 이름에도 이 ID를 쓴다.
 * - 좌석(seat): 0–19 명단 순서 (형제 0–9, 자매 10–19).
 * - 구분(group)은 명단 정리용이다. EXP·레벨·순위는 개인별이고 팀 점수는 없다.
 * - 캐릭터: 기존 방식(AvatarSpec)을 그대로 쓴다. 지금 값은 데모와 같은 규칙으로 정한 임시값이며,
 *   승인된 캐릭터 에셋이 오면 ID로 연결한다 (docs/LOBBY_ASSETS.md). 새 그림을 만들지 않는다.
 *
 * 이 파일은 콘텐츠 도구(서버 등록 SQL)와 테스트에서만 쓴다. 공개 화면·휴대폰 번들은 서버의 공개 상태로 명단을 받는다.
 */
import type { GameContext, Participant, ParticipantGroup } from '../game/types';
import { castSpritesFor } from './approvedCast';
import { GAME_CONTEXT } from './index';
import { DEMO_PARTICIPANTS } from './participants';

export const OFFICIAL_BROTHERS = ['유영훈', '김의종', '김하선', '노태열', '정병관', '안준혁', '정의찬', '김예훈', '백창대', '최현근'] as const;
export const OFFICIAL_SISTERS = ['남원빈', '박예은', '반예선', '류수정', '양은하', '안우리', '박유빈', '윤소정', '이차영', '이혜진'] as const;

export interface OfficialEntry {
  id: string;
  name: string;
  group: ParticipantGroup;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const OFFICIAL_ROSTER: readonly OfficialEntry[] = [
  ...OFFICIAL_BROTHERS.map((name, i) => ({ id: `b${pad(i + 1)}`, name, group: 'brother' as const })),
  ...OFFICIAL_SISTERS.map((name, i) => ({ id: `s${pad(i + 1)}`, name, group: 'sister' as const })),
];

/**
 * 게임 데이터 형식의 공식 참가자 20명.
 * 캐릭터: 기존 캐릭터 정보(임시값, 위 설명 참고) + 승인 그림이 있는 사람만 걷기 시트·대체 그림(approvedCast.ts,
 * 2026-11-12 리허설 4명 → 2026-11-14 승인 걷기 시트가 있는 20명 전원). 그림을 못 불러오면 기존 캐릭터로 그린다.
 */
export function officialParticipants(): Participant[] {
  return OFFICIAL_ROSTER.map((entry, seat) => ({
    id: entry.id,
    name: entry.name,
    seat,
    group: entry.group,
    avatar: { ...DEMO_PARTICIPANTS[seat]!.avatar, ...(castSpritesFor(entry.name) ?? {}) },
  }));
}

/**
 * 이미 만든 콘텐츠 파일(private/content-official*.json)의 참가자 캐릭터만 지금 공식 명단 값으로 바꾼다.
 * 문제·정답·스테이지 등 다른 내용은 그대로 둔다 (입력은 바꾸지 않고 새 객체를 돌려준다).
 * 명단(ID·이름·순서·구분)이 공식 명단과 다르면 아무것도 바꾸지 않고 오류를 돌려준다.
 * @returns content 새 콘텐츠, changed 캐릭터가 바뀐 사람 이름, errors 오류
 */
export function withOfficialAvatars<T extends Pick<GameContext, 'participants' | 'questions'>>(content: T): { content: T; changed: string[]; errors: string[] } {
  const { errors } = validateOfficialRoster(content);
  if (errors.length) return { content, changed: [], errors };
  const official = officialParticipants();
  const changed: string[] = [];
  const participants = content.participants.map((p, i) => {
    const avatar = official[i]!.avatar;
    if (JSON.stringify(p.avatar) !== JSON.stringify(avatar)) changed.push(p.name);
    return { ...p, avatar: { ...avatar } };
  });
  return { content: { ...content, participants }, changed, errors: [] };
}

/**
 * 공식 명단 + 현재 문제·스테이지 설정.
 * 주의: 문제·정답은 아직 데모 데이터다. 실제 문제가 준비되면 private/content.json에서 교체한다.
 */
export function officialContent(): GameContext {
  return { ...GAME_CONTEXT, participants: officialParticipants() };
}

/**
 * 콘텐츠의 참가자가 공식 명단과 정확히 같은지 검사 (공식 세션 등록 전 필수).
 * 순서·이름·ID·구분이 모두 같아야 하고, 데모 이름이 섞이면 안 된다.
 */
export function validateOfficialRoster(content: Pick<GameContext, 'participants' | 'questions'>): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const ps = content.participants;
  if (ps.length !== OFFICIAL_ROSTER.length) errors.push(`공식 명단은 ${OFFICIAL_ROSTER.length}명입니다 (현재 ${ps.length}명).`);
  OFFICIAL_ROSTER.forEach((entry, i) => {
    const p = ps[i];
    if (!p) return;
    if (p.id !== entry.id || p.name !== entry.name || p.group !== entry.group || p.seat !== i) {
      errors.push(`${i + 1}번째 참가자가 공식 명단과 다릅니다: 기대 ${entry.id}/${entry.name}/${entry.group}/좌석 ${i}, 실제 ${p.id}/${p.name}/${p.group ?? '구분 없음'}/좌석 ${p.seat}`);
    }
  });
  if (new Set(ps.map((p) => p.id)).size !== ps.length) errors.push('참가자 ID가 중복됩니다.');
  if (new Set(ps.map((p) => p.name)).size !== ps.length) errors.push('참가자 이름이 중복됩니다.');
  const demo = new Set(DEMO_PARTICIPANTS.map((p) => p.name));
  const demoNames = ps.filter((p) => demo.has(p.name)).map((p) => p.name);
  if (demoNames.length) errors.push(`데모 참가자 이름이 있습니다: ${demoNames.join(', ')}`);
  for (const g of ['brother', 'sister'] as const) {
    const n = ps.filter((p) => p.group === g).length;
    if (n !== 10) errors.push(`${g === 'brother' ? '형제' : '자매'} 인원이 10명이 아닙니다 (${n}명).`);
  }
  const demoQuestionIds = new Set(GAME_CONTEXT.questions.map((q) => q.id));
  if (content.questions.some((q) => demoQuestionIds.has(q.id))) {
    warnings.push('문제·정답에 데모 데이터가 남아 있습니다. 실제 문제로 교체한 뒤 행사용 세션을 만드세요 (명단 확인용 리허설은 가능).');
  }
  return { errors, warnings };
}

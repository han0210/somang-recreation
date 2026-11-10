/**
 * Stage 1 문제 문장 수정 (정답 음절을 직접 알려 주는 문구만, 2026-11-03 개정: 판 번호에 기대지 않는 자연스러운 문구, P13 원문 복원).
 * - 정답·관계·좌표는 그대로. 검증된 정의 파일(Codex 원본)은 고치지 않고, 콘텐츠 도구에서 원문이 정확히 같을 때만 바꾼다.
 *   원문이 달라졌으면(정의가 새로 고쳐졌으면) 바꾸지 않고 경고한다 → 이 표를 다시 검토한다.
 * - 연관 회원은 운영자 화면에 그대로 표시되어 구두 힌트를 줄 수 있다.
 */
export interface ClueRevision {
  id: string;
  original: string;
  revised: string;
  reason: string;
}

export const STAGE1_CLUE_REVISIONS: readonly ClueRevision[] = [
  {
    id: 'P09',
    original: '김한승 형제님이 기도를 부탁한 두 조카 중, 이름 끝 글자가 ‘영’인 분은?',
    revised: '김한승 형제님이 기도를 부탁한 두 조카 중 한 명의 이름은?',
    reason: '정답의 끝 음절(영)을 문제에서 직접 알려 줌. 두 조카는 교차 글자·보기(다른 조카 이름은 보기에 없음)·김한승 형제님의 구두 힌트로 구분',
  },
  {
    id: 'P10',
    original: '김한승 형제님이 기도를 부탁한 두 조카 중, 이름 끝 글자가 ‘준’인 분은?',
    revised: '김한승 형제님이 기도를 부탁한 두 조카 중 한 명의 이름은?',
    reason: '정답의 끝 음절(준)을 문제에서 직접 알려 줌. 두 조카는 교차 글자·보기(다른 조카 이름은 보기에 없음)·김한승 형제님의 구두 힌트로 구분',
  },
  // P13(양은하 자매님의 남동생)은 원문 유지 (2026-11-03 운영 결정): 누나 이름이 정답 앞 두 음절과 같지만,
  // 관계를 그대로 살리는 것이 우선이고 정답이 모호해지는 문제는 아니다.
];

/** 정의의 문제 문장 → 수정 적용 결과 (원문이 정확히 같을 때만) */
export function reviseClue(id: string, clue: string): { clue: string; revision: ClueRevision | null; warning: string | null } {
  const r = STAGE1_CLUE_REVISIONS.find((x) => x.id === id);
  if (!r) return { clue, revision: null, warning: null };
  if (clue.normalize('NFC') !== r.original.normalize('NFC')) {
    return { clue, revision: null, warning: `${id}: 정의의 문제 문장이 바뀌어 문구 수정을 적용하지 않았습니다. 정답 음절 노출 여부를 다시 확인해 주세요.` };
  }
  return { clue: r.revised, revision: r, warning: null };
}

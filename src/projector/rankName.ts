/**
 * FINAL STAGE ROOM 1 공개 화면 「현재 순위」용 이름 가림 (2026-11-10 요구: masked name).
 * 사진 속 가면 정답이 참가자 이름이라, 순위판에 실명을 그대로 띄우면 추리 대상과 겹친다.
 * 첫 글자와 마지막 글자만 남기고 가운데를 ○로 바꾼다: 김하선 → 김○선, 남궁민수 → 남○○수, 이현 → 이○.
 * 이름 자체(운영자·서버 데이터)는 바꾸지 않는다. 화면 표시만 가린다.
 */
export function maskRankName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length <= 1) return chars.join('');
  if (chars.length === 2) return `${chars[0]}○`;
  return `${chars[0]}${'○'.repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}

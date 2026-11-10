/**
 * Stage 1 십자말 보기(4지) 만들기 — 콘텐츠 도구 전용 (공개 화면 번들에 들어가지 않는다).
 *
 * 규칙
 * - 문제마다 보기 4개, 정답 1개. 중복 없음. 모두 정답과 같은 종류·같은 글자 수(판의 칸 수)라
 *   칸 수만 보고 걸러지지 않는다.
 * - 인명 문제(P..): 정답 1개 + 가상 이름 3개. 다른 실명(기도 대상·행사 참석자·참가자)은 오답으로 쓰지 않는다.
 *   가상 이름은 정답과 음절 2개를 같은 자리에 공유하고 바꾸는 자리를 서로 다르게 한다 (아래 생성기).
 * - 성경 문제(B..): 같은 종류(책/인물)·같은 글자 수의 성경 낱말을 ID별로 정해 둔다 (아래 표). 정답 자체는
 *   이 파일에 적지 않는다 (정답은 비공개 정의 파일에만).
 * - 순서는 문제 ID로 정한 고정 순서라 세션 내내, 다시 만들어도 같다. 정답 위치도 문제마다 고르게 흩어진다.
 * - 정의 파일에 보기(choices)가 직접 있으면 그것을 검증해서 그대로 쓴다 (사람이 고친 보기 우선).
 */
import type { PuzzleDefinition } from './stage1Crossword';

export const CHOICE_COUNT = 4;

/** 성경 문제 오답 보기 (문제 ID → 같은 종류·같은 글자 수의 성경 낱말 3개) */
export const BIBLE_DISTRACTORS: Readonly<Record<string, readonly [string, string, string]>> = {
  B01: ['레위기', '신명기', '창세기'], // 모세오경의 다른 책
  B02: ['예레미야', '스룹바벨', '히스기야'], // 예루살렘 재건·성벽과 관련된 인물
  B03: ['이스마엘', '여디디야', '엘리에셀'], // 비슷한 소리·하나님이 주신 다른 이름
  B04: ['므두셀라', '멜기세덱', '엘리에셀'], // 족장 시대 인물
  B05: ['엘르아살', '비느하스', '여호사밧'], // 모세·아론 이후 지도자, 비슷한 소리
  B06: ['스바냐', '오바댜', '말라기'], // 같은 소선지서 예언자 (3글자) — 2026-11-03 추가 문제
};

const syllables = (s: string) => [...s.normalize('NFC')];

/** 32비트 FNV-1a (고정 순서용) */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (const ch of text) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** 문제 ID로 정한 고정 섞기 (같은 ID → 항상 같은 순서) */
export function stableShuffle<T>(items: readonly T[], seed: string): T[] {
  let s = hash(seed) || 1;
  const rand = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

/**
 * 인명 오답: 실제 이름을 재료로 쓰지 않는 가상 이름 생성기.
 * - 정답과 같은 글자 수, 정답과 같은 자리의 음절 정확히 2개를 공유하고 나머지 1개만 바꾼다.
 * - 오답 3개는 바꾸는 자리를 서로 다르게 한다: 끝 글자 / 성 / 가운데 글자 (예: 이영민 → 이영주·임영민·이정민).
 * - 성은 흔한 성 목록, 이름 자리는 음절 목록에서 고정 시드 순서로 고르되 **바뀐 이름(두 글자)이 흔한 이름 목록에 있을 때만** 쓴다
 *   (2026-11-03 검토: 라호웅·김수이·유빈원·김원윤처럼 어색한 조합 제외). 기본 음절 목록에서 못 찾으면 보조 음절 목록을 본다.
 *   기본 목록과 시드는 그대로라, 이미 자연스러운 오답은 바뀌지 않는다.
 * - 이 프로젝트가 아는 실명(퍼즐 정답, 연관 회원, 참가자 명단, 이전 초안의 정답)과 같으면 버린다.
 *   이름 자리를 바꾼 경우, 바뀐 이름(두 글자)이 알려진 실명의 이름과 같아도 버린다 (실존 인물의 이름을 옮겨 쓰지 않음).
 *   세상에 실제로 없는 이름이라는 보장은 하지 않는다 (알려진 실명 목록과의 중복만 검사).
 */
export const SURNAME_POOL = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'] as const;
export const GIVEN_POOL = ['민', '서', '지', '현', '준', '우', '진', '영', '수', '은', '하', '윤', '재', '성', '호', '연', '혜', '경', '원', '희', '주', '태', '석', '훈', '빈', '아', '정', '선', '승', '예'] as const;
/** 기본 음절로 자연스러운 이름을 만들 수 없을 때만 쓰는 보조 음절 (예: 송이 → 소이, 영웅 → 대웅) */
export const EXTRA_GIVEN_POOL = ['소', '대', '도', '동', '상', '용', '기', '시', '유', '나', '다', '채', '형'] as const;
/**
 * 오답의 이름(두 글자)으로 쓸 수 있는 흔한 이름. 이름 자리를 바꾼 오답은 결과가 이 목록에 있어야 한다.
 * 실존 여부 목록이 아니라 '어색하지 않은 조합' 목록이다. 운영자 검토로 넣고 뺀다.
 */
export const COMMON_GIVEN_NAMES: ReadonlySet<string> = new Set([
  // 끝 글자 '정·영·경·민·현·준·윤·호·원·혜·이·웅·식' 등 (가운데 자리 교체용)
  '수정', '은정', '윤정', '현정', '혜정', '미정', '소정', '민정',
  '하영', '지영', '수영', '서영', '민영', '혜영', '은영', '주영', '소영', '나영', '준영', '미영', '진영',
  '수경', '현경', '은경', '혜경', '민경', '선경',
  '정민', '수민', '지민', '현민', '성민', '승민', '태민', '재민', '준민', '영민',
  '지현', '수현', '민현', '서현', '도현', '승현', '재현', '태현', '성현', '동현', '상현', '대현',
  '민준', '서준', '예준', '현준', '유준', '희준', '성준', '형준', '태준', '도준', '영준', '이준', '용준',
  '서윤', '하윤', '도윤', '시윤', '지윤', '경윤', '태윤', '재윤',
  '지호', '영호', '정호', '성호', '민호', '준호', '진호', '태호', '상호', '윤호',
  '지원', '승원', '재원', '태원', '성원', '채원', '주원', '혜원', '예원', '기원',
  '은혜', '수혜', '지혜',
  '소이', '송이',
  '성웅', '현웅', '대웅', '지웅',
  '동식', '경식', '성식', '재식', '윤식',
  // 앞 글자 '민·윤·미·영·기·송·이·진·하·용·재·은·지·태' 등 (끝 자리 교체용)
  '민영', '민지', '민서', '민아', '민희', '민재', '민성', '민우', '민호', '민경',
  '윤석', '윤호', '윤성', '윤서', '윤우',
  '미영', '미숙', '미진', '미선', '미연', '미현', '미경',
  '영준', '영수', '영호', '영진', '영주', '영서', '영민',
  '기성', '기현', '기준', '기태',
  '송희', '송연', '송아',
  '이준', '이서', '이수', '이현',
  '진우', '진수', '진호', '진혁', '진주', '진아', '진희',
  '하은', '하윤', '하린', '하람', '하진', '하준',
  '용준', '용석', '용수', '용현', '용진', '용호',
  '재민', '재현', '재훈', '재우', '재석', '재희', '재성', '재영', '재경',
  '은정', '은지', '은영', '은서', '은수', '은희', '은주', '은민',
  '지수', '지민', '지영', '지은', '지원', '지현', '지우', '지혜',
  '태민', '태현', '태준', '태호', '태진', '태영',
]);
/** 이전 초안에서 빠진 실명 정답 (문자 코드로만 보관 — 검증 스크립트와 같은 방식) */
const PREVIOUS_DRAFT_NAMES = [String.fromCharCode(49436, 48120, 47000)];

/** 자연스럽지 않은 조합: 같은 음절 연속(예: 민민), 이름 자리를 바꿨는데 흔한 이름 목록에 없는 조합 */
function natural(name: string[], changed: number): boolean {
  for (let i = 1; i < name.length; i++) if (name[i] === name[i - 1]) return false;
  return changed === 0 || COMMON_GIVEN_NAMES.has(name.slice(1).join(''));
}

/** 실명의 이름(두 글자) 부분 — 성 1글자 + 이름 2글자인 3글자 이름만 */
function givenNamesOf(names: ReadonlySet<string>): Set<string> {
  return new Set([...names].map((n) => [...n]).filter((n) => n.length === 3).map((n) => n.slice(1).join('')));
}

export interface FictionalDistractor {
  name: string;
  changedIndex: number; // 바꾼 자리 (0 = 성)
  sharedIndexes: number[]; // 정답과 같은 음절이 있는 자리
}

/** 3글자 인명 정답 → 가상 오답 3개 (바꾸는 자리: 끝 → 성 → 가운데, 문제 ID로 고정 시드) */
export function fictionalDistractors(id: string, answer: string, knownRealNames: ReadonlySet<string>): FictionalDistractor[] {
  const a = syllables(answer);
  if (a.length !== 3) throw new Error(`${id}: 인명 오답 생성은 3글자 이름만 지원합니다 (${a.length}글자).`);
  const used = new Set<string>([answer.normalize('NFC')]);
  const realGiven = givenNamesOf(knownRealNames);
  const out: FictionalDistractor[] = [];
  for (const changed of [2, 0, 1]) {
    const seed = `fictional:${id}:${changed}`;
    const candidates = changed === 0
      ? stableShuffle(SURNAME_POOL.filter((x) => x !== a[changed]), seed)
      : [...stableShuffle(GIVEN_POOL.filter((x) => x !== a[changed]), seed), ...stableShuffle(EXTRA_GIVEN_POOL.filter((x) => x !== a[changed]), `${seed}:extra`)];
    const pick = candidates
      .map((x) => { const n = [...a]; n[changed] = x; return n; })
      .find((n) => natural(n, changed) && !used.has(n.join('')) && !knownRealNames.has(n.join(''))
        && (changed === 0 || !realGiven.has(n.slice(1).join(''))));
    if (!pick) throw new Error(`${id}: ${changed}번째 자리를 바꾼 자연스러운 가상 오답을 만들 수 없습니다 (흔한 이름 목록 확인).`);
    used.add(pick.join(''));
    out.push({ name: pick.join(''), changedIndex: changed, sharedIndexes: [0, 1, 2].filter((i) => i !== changed) });
  }
  return out;
}

/** 이 프로젝트가 아는 실명 목록: 퍼즐 인명 정답 + 연관 회원 + 참가자 명단 + 이전 초안 정답 */
export function knownRealNames(def: PuzzleDefinition, participantNames: readonly string[]): Set<string> {
  const names = new Set<string>(PREVIOUS_DRAFT_NAMES);
  for (const p of def.placements) {
    if (p.id.startsWith('P')) names.add(p.answer.normalize('NFC'));
    if (p.associatedMember) names.add(p.associatedMember.normalize('NFC').replace(/\s*(형제님|자매님|형제|자매|님)$/u, '').trim());
  }
  for (const n of participantNames) names.add(n.normalize('NFC'));
  return names;
}

/** 보기 검증 (오류 목록, 비어 있으면 통과) */
/**
 * @param options.sameLength 십자말: 보기 글자 수 = 정답 칸 수
 * @param options.plainText Stage 2 4지선다: 띄어쓰기·숫자 허용 (빈 보기만 거부). 기본은 십자말 규칙(공백 없는 한글)
 */
export function checkChoices(id: string, answer: string, choices: readonly string[], options: { sameLength?: boolean; plainText?: boolean } = {}): string[] {
  const errors: string[] = [];
  const norm = choices.map((c) => c.normalize('NFC').trim());
  if (norm.length !== CHOICE_COUNT) errors.push(`${id}: 보기는 ${CHOICE_COUNT}개여야 합니다 (${norm.length}개).`);
  if (new Set(norm).size !== norm.length) errors.push(`${id}: 보기가 중복됩니다.`);
  if (norm.filter((c) => c === answer.normalize('NFC')).length !== 1) errors.push(`${id}: 보기에 정답이 정확히 한 번 있어야 합니다.`);
  if (options.plainText) {
    if (norm.some((c) => c.length === 0 || c.length > 40)) errors.push(`${id}: 보기는 1–40자여야 합니다.`);
  } else if (norm.some((c) => !/^[가-힣]+$/u.test(c))) errors.push(`${id}: 보기는 공백 없는 한글이어야 합니다.`);
  if (options.sameLength && norm.some((c) => syllables(c).length !== syllables(answer).length)) errors.push(`${id}: 보기의 글자 수가 정답(칸 수)과 다릅니다.`);
  return errors;
}

/**
 * 정의 → 문제 ID별 보기 4개 (고정 순서). 만들 수 없거나 검증에 실패하면 예외 (임의로 채우지 않는다).
 */
export function buildChoices(def: PuzzleDefinition, participantNames: readonly string[] = []): Map<string, string[]> {
  const real = knownRealNames(def, participantNames);
  const out = new Map<string, string[]>();
  for (const p of def.placements) {
    const answer = p.answer.normalize('NFC');
    const given = (p as { choices?: string[] }).choices;
    let wrong: string[];
    if (given) {
      wrong = given.map((c) => c.normalize('NFC')).filter((c) => c !== answer);
    } else if (p.id.startsWith('B')) {
      const table = BIBLE_DISTRACTORS[p.id];
      if (!table) throw new Error(`${p.id}: 성경 문제 오답 보기가 정해져 있지 않습니다.`);
      wrong = [...table];
    } else {
      wrong = fictionalDistractors(p.id, answer, real).map((d) => d.name);
    }
    // 사람이 고친 보기·성경 보기도 포함해, 인명 문제의 오답에 알려진 실명이 섞이면 거부
    if (p.id.startsWith('P')) {
      const leaked = wrong.filter((w) => real.has(w));
      if (leaked.length) throw new Error(`${p.id}: 오답 보기에 실명 목록의 이름이 있습니다.`);
    }
    const choices = given ? given.map((c) => c.normalize('NFC')) : stableShuffle([answer, ...wrong], `choices:${p.id}`);
    const errors = checkChoices(p.id, answer, choices, { sameLength: true });
    if (errors.length) throw new Error(errors.join('\n'));
    out.set(p.id, choices);
  }
  return out;
}

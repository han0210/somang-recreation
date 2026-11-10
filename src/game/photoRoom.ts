/**
 * Stage 3 방탈출 Room 1 「가려진 하계수양회 단체사진」 규칙 모듈 (순수 로직).
 *
 * 흐름: 단체사진 속 가면 5개 → 공유 단서로 추리해 가면마다 이름 1개 확정 (이름은 한 번만 사용)
 *       → 맞히면 그 가면의 숫자 1개 공개 → 5개 모두 확정되면 비밀번호 입력 잠금 해제 → 정답이면 문이 열린다.
 *
 * 설계 원칙
 * - 가면 = EscapePuzzle('matching') 5개, 비밀번호 = EscapePuzzle('code') 1개로 만든다 (buildPhotoRoomPuzzles).
 *   진행·힌트·제출·운영자 권한은 기존 Stage 3 명령(ESCAPE_*)을 그대로 쓴다.
 * - 사진 속 위치·인물 대응은 확인된 사실만 넣는다. 모르는 값은 null로 두고 status 'pending'으로 표시한다.
 *   (임의로 채우지 않는다 — CLAUDE.md §10 "Never invent church or member facts")
 * - solvePhotoRoom: 단서 규칙을 120가지 배정(5!)에 적용해 "해답이 정확히 1개인지"를 확인한다.
 * - 공개 상태(toPublicPhotoRoom)에는 풀리기 전의 이름·숫자·비밀번호·원본 사진 주소를 넣지 않는다.
 */
import type { EscapePuzzle, EscapeState } from './escapeTypes';

// ───────────────────────── 데이터 모델 ─────────────────────────

/** 사진 안 위치 (사진 크기에 대한 0~1 비율) */
export interface PhotoRect { x: number; y: number; w: number; h: number }

export type FactStatus = 'verified' | 'pending';

/**
 * 가면 자리의 사진 속 사실. 확인되지 않은 항목은 null (빈 배열 []은 "확인 결과 없음"을 뜻한다).
 * - row: 줄 번호 (1 = 맨 앞줄)
 * - holds: 들고 있는 물건 (예: '꽃다발', '하계수양회 팻말')
 * - neighbors: 바로 옆에 보이는 (가려지지 않은) 사람 이름
 */
export interface PhotoMaskFacts {
  row: number | null;
  holds: string[] | null;
  neighbors: string[] | null;
}

export interface PhotoMask {
  no: number; // 사진 속 위치 기준 번호 1~5 (번호 규칙은 numbering에 적는다)
  rect: PhotoRect | null; // 미확인이면 null
  answer: string | null; // 이 자리의 실제 인물 (확인 전 null)
  digit: number; // 맞히면 공개되는 숫자 0~9
  facts: PhotoMaskFacts;
  status: FactStatus; // 위치·인물 대응이 확인되었는지
  hints?: string[]; // 이 가면 전용 추가 힌트 (운영자가 공개하기 전에는 숨김). 없으면 기본 힌트
}

/** 단서 규칙: 이름 = 보기 속 인물. 배정(가면 ↔ 이름)이 이 규칙을 만족하는지 검사한다 */
export type PhotoClueRule =
  | { kind: 'holds'; name: string; object: string } // name은 object를 들고 있다
  | { kind: 'neighbor'; name: string; of: string } // name은 (가려지지 않은) of 바로 옆에 있다
  | { kind: 'row'; name: string; row: number } // name은 row번째 줄에 있다
  | { kind: 'notRow'; name: string; row: number }
  | { kind: 'sameRow'; name: string; other: string }
  | { kind: 'leftOf'; name: string; other: string } // name이 other보다 왼쪽 (사진 속 가면 위치 기준)
  | { kind: 'notMask'; name: string; maskNo: number }; // 소거 단서

export interface PhotoClue {
  id: string;
  text: string; // 공개 화면 문구 (미확인 단서는 [확인 필요]로 시작)
  rules: PhotoClueRule[] | null; // 미확인이면 null
  status: FactStatus;
  sourceRef?: string; // 확인 출처 (예: '사용자 확인 2026-11-09')
}

export interface PhotoRoomPassword {
  answer: string; // 숫자 5자리
  hints: string[]; // 1단계씩 공개
  finalClue: string; // 5개 모두 확정된 뒤 공개되는 마지막 단서
  allowRevealSolution?: boolean; // 기본 false: 운영자 "정답 공개"로도 비밀번호를 보여 주지 않는다
}

export interface PhotoRoom {
  id: string;
  chapterId: string; // 이 방이 속한 챕터 (조사 단계에서 진행)
  title: string;
  /**
   * 공개 화면용 사진: 가면이 이미지에 직접 입혀진 파일이어야 한다.
   * (원본 위에 CSS로 가리면 공개 화면 기기에서 원본 주소로 얼굴을 볼 수 있다)
   * 원본 사진은 Git에 넣지 않는다 (CLAUDE.md §8.5). null = 아직 준비되지 않음
   */
  maskedPhotoUrl: string | null;
  revealedPhotoUrl: string | null; // 문이 열린 뒤 보여 줄 원본(가면 없는) 사진. 선택
  photoSize: { w: number; h: number } | null;
  numbering: string; // 가면 번호 규칙 설명 (예: '앞줄부터, 줄 안에서는 왼쪽부터')
  names: string[]; // 보기 이름 5개 (화면 표시 순서 = 섞인 순서)
  masks: PhotoMask[];
  clues: PhotoClue[];
  landmarks?: { name: string; note: string; status: FactStatus }[]; // 가려지지 않은 기준 인물 (운영자 참고)
  password: PhotoRoomPassword;
  /**
   * 개인 EXP (2026-11-10 요구: FINAL STAGE도 정답 지급·힌트 차감). 없으면 PROVISIONAL_PHOTO_ROOM_SCORING.
   * 값은 아직 확정 승인 전 — 설정 파일(private/stage3-room1.json의 scoring)에서만 바꾼다.
   */
  scoring?: Partial<PhotoRoomScoring>;
}

export interface PhotoRoomScoring {
  maskCorrect: number; // 가면 1개 정답자에게 지급
  hint: number; // 힌트 1개 공개 시 요청자에게서 차감 (양수로 적는다)
  password: number; // 비밀번호(문 열기) 정답자에게 지급
}

/** 잠정 점수 (2026-11-10 논의값, 최종 승인 전). 다른 곳에 숫자를 직접 쓰지 말고 photoRoomScoring()을 쓴다 */
export const PROVISIONAL_PHOTO_ROOM_SCORING: PhotoRoomScoring = { maskCorrect: 50, hint: 25, password: 100 };

export function photoRoomScoring(room: Pick<PhotoRoom, 'scoring'>): PhotoRoomScoring {
  const s = { ...PROVISIONAL_PHOTO_ROOM_SCORING, ...(room.scoring ?? {}) };
  for (const k of ['maskCorrect', 'hint', 'password'] as const) {
    if (!Number.isInteger(s[k]) || s[k] < 0) throw new Error(`사진 방 점수 설정이 올바르지 않습니다: ${k}`);
  }
  return s;
}

/** 이 브라우저에만 저장된 로컬 사진 키(local:…)인지 (src/shared/localPhotos.ts 규칙과 같음. 엔진은 React 모듈을 불러오지 않으려고 따로 둔다) */
function isLocalPhotoRef(ref: string | null | undefined): boolean {
  return typeof ref === 'string' && /^local:[a-z0-9][a-z0-9_-]{0,40}$/i.test(ref);
}

/** 방 힌트 = 공유 단서(clues) 순서대로 1~n번. 운영자가 공개해야 보인다 */
export const roomHintId = (room: Pick<PhotoRoom, 'id'>, no: number) => `${room.id}-hint-${no}`;

export const DEFAULT_MASK_HINT = '공유 단서 중 이 가면의 줄·옆 사람·들고 있는 물건과 맞는 단서를 찾아보세요.';

// ───────────────────────── 퍼즐 ID ─────────────────────────

export const maskPuzzleId = (room: Pick<PhotoRoom, 'id'>, no: number) => `${room.id}-mask-${no}`;
export const passwordPuzzleId = (room: Pick<PhotoRoom, 'id'>) => `${room.id}-password`;

/** 퍼즐 ID가 이 방의 가면이면 가면 번호, 아니면 null */
export function maskNoOf(room: PhotoRoom, puzzleId: string): number | null {
  const m = room.masks.find((x) => maskPuzzleId(room, x.no) === puzzleId);
  return m ? m.no : null;
}

/** 숫자 비교용 정규화: 공백·구분 기호 제거 */
const digitsOnly = (s: string) => s.normalize('NFC').replace(/[\s\-_.,·:;/|]+/g, '');
const sameName = (a: string, b: string) => a.normalize('NFC').replace(/\s+/g, '') === b.normalize('NFC').replace(/\s+/g, '');

// ───────────────────────── 단서 판정·유일해 검사 ─────────────────────────

export type Truth = 'true' | 'false' | 'unknown';

/** assignment: 가면 번호 → 이름 */
export function evaluateRule(rule: PhotoClueRule, room: PhotoRoom, assignment: Map<number, string>): Truth {
  const maskOf = (name: string) => {
    for (const [no, n] of assignment) if (sameName(n, name)) return room.masks.find((m) => m.no === no) ?? null;
    return null;
  };
  const a = maskOf(rule.name);
  if (!a) return 'false'; // 보기에 없는 이름을 가리키는 단서
  const known = <T>(v: T | null, f: (x: T) => boolean): Truth => (v === null ? 'unknown' : f(v) ? 'true' : 'false');
  switch (rule.kind) {
    case 'holds': return known(a.facts.holds, (h) => h.includes(rule.object));
    case 'neighbor': return known(a.facts.neighbors, (n) => n.some((x) => sameName(x, rule.of)));
    case 'row': return known(a.facts.row, (r) => r === rule.row);
    case 'notRow': return known(a.facts.row, (r) => r !== rule.row);
    case 'notMask': return a.no === rule.maskNo ? 'false' : 'true';
    case 'sameRow': {
      const b = maskOf(rule.other);
      if (!b) return 'false';
      return a.facts.row === null || b.facts.row === null ? 'unknown' : a.facts.row === b.facts.row ? 'true' : 'false';
    }
    case 'leftOf': {
      const b = maskOf(rule.other);
      if (!b) return 'false';
      if (!a.rect || !b.rect) return 'unknown';
      return a.rect.x + a.rect.w / 2 < b.rect.x + b.rect.w / 2 ? 'true' : 'false';
    }
  }
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}

export interface SolveReport {
  /** 확인된 단서를 하나도 어기지 않는 배정 (판정 불가 단서는 통과로 친다) */
  candidates: Array<Record<number, string>>;
  /** 모든 단서가 확인되었고 판정 가능한 상태에서 해답이 정확히 1개 */
  unique: boolean;
  /** 판정 불가(사실 미확인) 또는 규칙 없는(미확인) 단서 ID */
  undecidedClueIds: string[];
}

/**
 * 120가지 배정에 단서를 적용한다. 미확인 단서(rules null)는 제약으로 쓰지 않는다.
 * unique는 "미확인 단서·미확인 사실이 하나도 없고 해답이 1개"일 때만 true다.
 */
export function solvePhotoRoom(room: PhotoRoom): SolveReport {
  const nos = room.masks.map((m) => m.no);
  const undecided = new Set<string>();
  const candidates: Array<Record<number, string>> = [];
  for (const perm of permutations(room.names)) {
    const assignment = new Map(nos.map((no, i) => [no, perm[i]!] as const));
    let ok = true;
    for (const c of room.clues) {
      if (!c.rules) { undecided.add(c.id); continue; }
      for (const r of c.rules) {
        const t = evaluateRule(r, room, assignment);
        if (t === 'unknown') undecided.add(c.id);
        if (t === 'false') ok = false;
      }
    }
    if (ok) candidates.push(Object.fromEntries(assignment));
  }
  const pending = room.clues.some((c) => c.status === 'pending') || room.masks.some((m) => m.status === 'pending');
  return { candidates, unique: candidates.length === 1 && undecided.size === 0 && !pending, undecidedClueIds: [...undecided] };
}

// ───────────────────────── 설정 검증 ─────────────────────────

export interface PhotoRoomReport {
  errors: string[]; // 하나라도 있으면 사용할 수 없는 설정
  warnings: string[];
  pending: string[]; // 확인이 필요한 항목 (최종 아님)
  solve: SolveReport;
}

const MASK_COUNT = 5;

/**
 * 방 설정 검사.
 * - 구조: 가면 5개·번호 1~5·보기 이름 5개(중복 없음)·숫자 0~9·비밀번호 숫자 5자리·힌트 3개
 * - 숫자: 가면 숫자 묶음 = 비밀번호 숫자 묶음 (중복 6 포함), 가면 번호 순·보기 순서로 읽어도 비밀번호가 되지 않음
 * - 정답: 확인된 정답은 보기 이름이고 서로 겹치지 않음, 확인된 단서와 모순되지 않음
 * - 유일해: 모든 항목이 확인된 뒤에는 해답이 정확히 1개이고 그것이 정답 배정과 같아야 한다
 */
export function validatePhotoRoom(room: PhotoRoom): PhotoRoomReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pending: string[] = [];

  // 구조
  if (room.masks.length !== MASK_COUNT) errors.push(`가면은 ${MASK_COUNT}개여야 합니다 (현재 ${room.masks.length}개)`);
  const nos = room.masks.map((m) => m.no).sort((a, b) => a - b);
  if (nos.join() !== '1,2,3,4,5') errors.push('가면 번호는 1~5가 하나씩이어야 합니다');
  if (room.names.length !== MASK_COUNT) errors.push(`보기 이름은 ${MASK_COUNT}개여야 합니다`);
  if (new Set(room.names.map((n) => n.replace(/\s+/g, ''))).size !== room.names.length) errors.push('보기 이름이 중복됩니다');
  for (const m of room.masks) {
    if (!Number.isInteger(m.digit) || m.digit < 0 || m.digit > 9) errors.push(`가면 ${m.no}: 숫자는 0~9 한 자리여야 합니다`);
    if (m.rect && [m.rect.x, m.rect.y, m.rect.w, m.rect.h].some((v) => !(v >= 0 && v <= 1))) errors.push(`가면 ${m.no}: 위치는 0~1 비율이어야 합니다`);
  }

  // 비밀번호·숫자
  const pw = digitsOnly(room.password.answer);
  if (!/^\d{5}$/.test(pw)) errors.push('비밀번호는 숫자 5자리여야 합니다');
  const sortDigits = (s: string) => [...s].sort().join('');
  const maskDigits = [...room.masks].sort((a, b) => a.no - b.no).map((m) => String(m.digit)).join('');
  if (sortDigits(maskDigits) !== sortDigits(pw)) errors.push(`가면 숫자(${sortDigits(maskDigits)})가 비밀번호 숫자 묶음(${sortDigits(pw)})과 다릅니다`);
  const reversed = [...pw].reverse().join('');
  if (maskDigits === pw || maskDigits === reversed) errors.push('가면 번호 순서로 숫자를 읽으면 비밀번호가 드러납니다 (숫자를 섞어 주세요)');
  if (room.password.hints.length < 3) errors.push('비밀번호 힌트는 3개 이상이어야 합니다');
  if (!room.password.finalClue.trim()) errors.push('마지막 단서 문구가 없습니다');

  // 정답 배정
  const byNo = new Map(room.masks.map((m) => [m.no, m] as const));
  const answers = room.masks.filter((m) => m.answer !== null).map((m) => m.answer!);
  for (const a of answers) if (!room.names.some((n) => sameName(n, a))) errors.push(`정답 "${a}"이(가) 보기 이름에 없습니다`);
  if (new Set(answers.map((a) => a.replace(/\s+/g, ''))).size !== answers.length) errors.push('같은 이름이 두 가면의 정답입니다');
  if (answers.length === MASK_COUNT) {
    const nameDigits = room.names.map((n) => String(room.masks.find((m) => m.answer && sameName(m.answer, n))?.digit ?? '')).join('');
    if (nameDigits === pw || nameDigits === reversed) errors.push('보기 이름 순서로 숫자를 읽으면 비밀번호가 드러납니다 (보기 순서를 섞어 주세요)');
  }
  for (const m of room.masks) {
    if (m.status === 'pending') pending.push(`가면 ${m.no}: 사진 속 위치·인물 대응 미확인${m.answer ? '' : ' (정답 없음)'}${m.rect ? '' : ' (가면 위치 없음)'}`);
    else if (!m.answer) errors.push(`가면 ${m.no}: 확인(verified) 상태인데 정답이 없습니다`);
  }
  for (const c of room.clues) {
    if (c.status === 'pending') pending.push(`단서 ${c.id}: 미확인`);
    else if (!c.rules || c.rules.length === 0) errors.push(`단서 ${c.id}: 확인(verified) 단서인데 규칙이 없습니다`);
    if (c.status === 'verified' && !c.sourceRef?.trim()) warnings.push(`단서 ${c.id}: 확인 출처(sourceRef)가 없습니다`);
    for (const r of c.rules ?? []) {
      const names = 'other' in r ? [r.name, r.other] : [r.name];
      for (const n of names) if (!room.names.some((x) => sameName(x, n))) errors.push(`단서 ${c.id}: 보기에 없는 이름 "${n}"`);
      if (r.kind === 'notMask' && !byNo.has(r.maskNo)) errors.push(`단서 ${c.id}: 없는 가면 ${r.maskNo}`);
    }
  }
  if (room.clues.length !== MASK_COUNT) warnings.push(`공유 단서는 ${MASK_COUNT}개를 목표로 합니다 (현재 ${room.clues.length}개)`);
  if (!room.maskedPhotoUrl) pending.push('공개 화면용 사진(가면이 입혀진 이미지) 없음');
  if (!room.photoSize) pending.push('사진 크기 없음');

  // 유일해
  const solve = solvePhotoRoom(room);
  if (solve.candidates.length === 0) errors.push('확인된 단서를 모두 만족하는 배정이 없습니다 (단서가 서로 모순)');
  if (answers.length === MASK_COUNT) {
    const truth = Object.fromEntries(room.masks.map((m) => [m.no, m.answer!]));
    const matches = solve.candidates.some((c) => room.masks.every((m) => sameName(c[m.no]!, truth[m.no]!)));
    if (!matches) errors.push('정답 배정이 확인된 단서와 맞지 않습니다');
  }
  if (pending.length === 0 && !solve.unique) errors.push(`해답이 하나로 정해지지 않습니다 (가능한 배정 ${solve.candidates.length}개)`);
  return { errors, warnings, pending, solve };
}

/** 오류·미확인 항목이 없고 해답이 유일할 때만 실제 진행에 쓸 수 있는 최종 설정 */
export function isPhotoRoomFinal(room: PhotoRoom): boolean {
  const r = validatePhotoRoom(room);
  return r.errors.length === 0 && r.pending.length === 0 && r.solve.unique;
}

// ───────────────────────── 퍼즐 생성 ─────────────────────────

/**
 * 방 설정 → Stage 3 퍼즐 6개 (가면 5 + 비밀번호 1).
 * 정답이 아직 없는 가면은 acceptedAnswers가 비어 대본 검증(validateEscapeScript)에서 오류가 난다 = 미완성 설정으로는 진행할 수 없다.
 */
export function buildPhotoRoomPuzzles(room: PhotoRoom): EscapePuzzle[] {
  const masks = [...room.masks].sort((a, b) => a.no - b.no);
  const maskPuzzles: EscapePuzzle[] = masks.map((m) => ({
    id: maskPuzzleId(room, m.no),
    chapterId: room.chapterId,
    type: 'matching',
    title: `가면 ${m.no}`,
    prompt: `가면 ${m.no} 뒤의 인물은 누구일까요?`,
    evidenceIds: [],
    acceptedAnswers: m.answer ? [m.answer] : [],
    hints: m.hints && m.hints.length > 0 ? m.hints : [DEFAULT_MASK_HINT],
    solutionPath: ['공유 단서로 줄·위치·들고 있는 물건·옆 사람 확인', '소거로 남은 이름 확정'],
    major: false,
  }));
  return [
    ...maskPuzzles,
    {
      id: passwordPuzzleId(room),
      chapterId: room.chapterId,
      type: 'code',
      title: '첫 번째 문의 비밀번호',
      prompt: room.password.finalClue,
      evidenceIds: [],
      requiresPuzzleIds: maskPuzzles.map((p) => p.id),
      acceptedAnswers: [room.password.answer],
      hints: room.password.hints,
      solutionPath: ['가면 5개의 숫자 확보', '숫자가 날짜임을 추리', '사진 촬영일을 YYMDD로 배열'],
    },
  ];
}

// ───────────────────────── 명령 보조 검증 ─────────────────────────

/**
 * 이 방의 퍼즐에 대한 추가 검증 (escape.ts validateEscapeCommand에서 호출). 문제가 없으면 null.
 * - 가면: 보기에 있는 이름만, 이미 다른 가면에 확정된 이름은 다시 쓸 수 없음
 * - 비밀번호: 숫자 5자리만, 운영자 "정답 공개"는 설정에서 허용한 경우만
 */
export function photoRoomCommandError(
  room: PhotoRoom,
  es: EscapeState,
  cmd: { type: 'ESCAPE_SUBMIT_ANSWER'; puzzleId: string; answer: string } | { type: 'ESCAPE_REVEAL_SOLUTION'; puzzleId: string },
): string | null {
  const no = maskNoOf(room, cmd.puzzleId);
  if (no !== null && cmd.type === 'ESCAPE_SUBMIT_ANSWER') {
    const answer = cmd.answer.trim();
    if (!room.names.some((n) => sameName(n, answer))) return '보기에 있는 이름만 선택할 수 있습니다.';
    const used = usedNames(room, es);
    if (used.some((n) => sameName(n, answer))) return '이미 다른 가면에 확정된 이름입니다. 이름은 한 번만 사용할 수 있습니다.';
  }
  if (cmd.puzzleId === passwordPuzzleId(room)) {
    if (cmd.type === 'ESCAPE_REVEAL_SOLUTION' && !room.password.allowRevealSolution) return '비밀번호는 정답 공개로 열 수 없습니다. 힌트를 공개해 주세요.';
    if (cmd.type === 'ESCAPE_SUBMIT_ANSWER' && !/^\d{5}$/.test(digitsOnly(cmd.answer))) return '비밀번호는 숫자 5자리입니다.';
  }
  return null;
}

/** 확정된 가면의 이름 (정답 처리된 가면 = 정답 이름) */
function usedNames(room: PhotoRoom, es: EscapeState): string[] {
  return room.masks.filter((m) => m.answer && es.solvedPuzzleIds.includes(maskPuzzleId(room, m.no))).map((m) => m.answer!);
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicPhotoRoom {
  id: string;
  title: string;
  photoUrl: string | null; // 문이 열리기 전에는 가면이 입혀진 사진만
  photoSize: { w: number; h: number } | null;
  masks: { no: number; rect: PhotoRect | null; solved: boolean; name: string | null; digit: number | null }[];
  /**
   * 힌트 1~n번 (공유 단서를 운영자가 하나씩 공개, 2026-11-10). 공개 전에는 문구가 없다 (text null).
   * paidBy: 요청한 참가자 ID (EXP 차감된 사람), cost: 차감한 EXP
   */
  hints: { no: number; revealed: boolean; text: string | null; paidBy: string | null; cost: number | null }[];
  /** 공개된 숫자 (가면 번호 순, 미확정은 null) — 정답 순서가 아니다 */
  digits: (number | null)[];
  /**
   * 맞힌 가면 자리에만 원본 얼굴을 보여 주기 위한 원본 사진 주소 (2026-11-10).
   * 이 브라우저에만 있는 로컬 사진 키(local:)일 때만, 가면을 하나 이상 맞혔고 문이 열리기 전에만 싣는다.
   * 외부 주소면 null (주소만 알면 안 맞힌 얼굴까지 보이므로 문이 열릴 때까지 보내지 않는다).
   */
  facePhotoUrl: string | null;
  passwordUnlocked: boolean;
  finalClue: string | null; // 5개 모두 확정 후에만
  passwordHints: string[]; // 공개된 힌트만
  passwordHintCount: number;
  lastPasswordAttempt: { answer: string; correct: boolean } | null;
  doorOpen: boolean;
  password: string | null; // 문이 열린 뒤에만
}

/**
 * 공개 화면용 상태. 제외: 풀리지 않은 가면의 이름·숫자, 비밀번호(열리기 전), 원본 사진(열리기 전), 미공개 힌트.
 * 이름 후보, 미확인 정답, 단서 규칙, 공개되지 않은 힌트 문구는 공개 화면 상태에 포함하지 않는다.
 */
export function toPublicPhotoRoom(room: PhotoRoom, es: EscapeState): PublicPhotoRoom {
  const solved = (id: string) => es.solvedPuzzleIds.includes(id);
  const masks = [...room.masks].sort((a, b) => a.no - b.no).map((m) => {
    const ok = solved(maskPuzzleId(room, m.no));
    return { no: m.no, rect: m.rect, solved: ok, name: ok ? m.answer : null, digit: ok ? m.digit : null };
  });
  const pwId = passwordPuzzleId(room);
  const unlocked = masks.every((m) => m.solved);
  const open = solved(pwId);
  const hintLevel = es.hintLevels[pwId] ?? 0;
  const lastPw = [...es.attempts].reverse().find((a) => a.puzzleId === pwId);
  return {
    id: room.id,
    title: room.title,
    photoUrl: open && room.revealedPhotoUrl ? room.revealedPhotoUrl : room.maskedPhotoUrl,
    photoSize: room.photoSize,
    masks,
    hints: room.clues.map((c, i) => {
      const rec = es.roomHints?.[roomHintId(room, i + 1)];
      return { no: i + 1, revealed: !!rec, text: rec ? c.text : null, paidBy: rec?.by ?? null, cost: rec?.cost ?? null };
    }),
    digits: masks.map((m) => m.digit),
    facePhotoUrl: !open && masks.some((m) => m.solved) && isLocalPhotoRef(room.revealedPhotoUrl) ? room.revealedPhotoUrl! : null,
    passwordUnlocked: unlocked,
    finalClue: unlocked ? room.password.finalClue : null,
    passwordHints: unlocked ? room.password.hints.slice(0, hintLevel) : [],
    passwordHintCount: room.password.hints.length,
    lastPasswordAttempt: lastPw ? { answer: lastPw.answer, correct: lastPw.correct } : null,
    doorOpen: open,
    password: open ? room.password.answer : null,
  };
}

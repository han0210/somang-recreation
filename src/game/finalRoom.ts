/**
 * Stage 3 방탈출 ROOM 3 「마지막 약속」 규칙 모듈 (순수 로직).
 *
 * 진행 (모두 운영자 클릭 · 참가자는 공개 화면을 보며 말로 추리 · 캐릭터 이동 없음):
 *   3-A 소망의 봉인 / 3-B 시작의 봉인: 가운데 장치 양옆의 숫자 고리 자물쇠 4자리 (서로 독립, 어느 쪽부터 풀어도 됨)
 *   3-C 기억의 조각: 두 자물쇠가 모두 열리면 가운데 장치가 열리고, 두 기록의 숫자가 조각(타일)으로 놓인다.
 *       운영자가 조각 2개를 순서대로 고르고 「맞추기」 → 정해진 기록·자리·순서가 모두 맞아야 정답 (숫자 문자열만 같아서는 안 됨)
 *   완료 → 초대장 공개 → (운영자) 다음 단계 = 엔딩 광장
 *
 * 설계: ROOM 2와 같은 ESCAPE_MECH 명령·EscapeState.mech 상태를 쓴다 (roomId로 방 구분).
 * 공개 상태에는 열리지 않은 자물쇠 번호, 정답 조각 위치, 최종 숫자(풀기 전)를 넣지 않는다.
 */
import type { EscapePuzzle, EscapeState } from './escapeTypes';

export interface FinalLock {
  id: string; // 'hope' | 'start' 등 (공개 화면에 나감 — 정답 아님)
  title: string; // 소망의 봉인
  clue: string;
  code: string; // 숫자 4자리 (운영자 전용)
  recordLabel: string; // 열린 뒤 조각 줄 이름: 소망의 기록
  /** 이전 방의 비밀번호와 같아야 하는 경우 그 방 ID (대본 검사에서 비교) */
  sameAsRoomId?: string;
}

export interface FinalTileRef { lock: string; index: number } // index: 0부터 (왼쪽 첫 숫자 = 0)

export interface FinalRoom {
  id: string;
  chapterId: string;
  title: string;
  locks: FinalLock[]; // 2개: [왼쪽, 오른쪽]
  tileClue: string;
  tileAnswer: FinalTileRef[]; // 고르는 순서대로 (운영자 전용)
  finalNumber: string; // 정답 조각 숫자를 이은 값 (검사용, 풀린 뒤 공개)
  invitation: { title: string; message: string; call: string };
  hints: { locks: Record<string, string[]>; tiles: string[] };
  /** 이전 챕터 단서와의 연결 (대본 검사: 챕터 3 퍼즐은 챕터 1·2 단서를 써야 함). 없으면 빈 배열 */
  evidenceIds?: string[];
}

export interface FinalRoomState {
  rings: Record<string, number[]>;
  open: Record<string, boolean>;
  last: Record<string, { code: string; correct: boolean } | null>;
  tiles: FinalTileRef[]; // 지금 고른 조각 (순서대로, 최대 2)
  lastTiles: { correct: boolean } | null;
  solved: boolean;
}

export type FinalAction =
  | { kind: 'ring'; lock: string; index: number; delta: 1 | -1 }
  | { kind: 'unlock'; lock: string }
  | { kind: 'tile'; lock: string; index: number } // 고르기 (이미 고른 조각이면 빼기)
  | { kind: 'resetTiles' }
  | { kind: 'confirmTiles' };

const DIGITS = 4;
const TILE_COUNT = 2;

export const finalPuzzleIds = (room: Pick<FinalRoom, 'id' | 'locks'>) => ({
  lock: (lockId: string) => `${room.id}-${lockId}`,
  tiles: `${room.id}-tiles`,
});

// ───────────────────────── 설정 검증 ─────────────────────────

export interface FinalReport { errors: string[]; warnings: string[] }

export function validateFinalRoom(room: FinalRoom): FinalReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (room.locks.length !== 2) errors.push('자물쇠는 2개여야 합니다 (가운데 장치 양옆)');
  const ids = room.locks.map((l) => l.id);
  if (new Set(ids).size !== ids.length) errors.push('자물쇠 ID가 중복됩니다');
  for (const l of room.locks) {
    if (!/^[a-z][a-z0-9-]{0,20}$/.test(l.id)) errors.push(`자물쇠 ${l.id}: ID 형식 오류`);
    if (!new RegExp(`^\\d{${DIGITS}}$`).test(l.code)) errors.push(`자물쇠 ${l.id}: 번호는 숫자 ${DIGITS}자리여야 합니다`);
    if (!l.clue.trim() || !l.title.trim() || !l.recordLabel.trim()) errors.push(`자물쇠 ${l.id}: 제목·단서·기록 이름이 필요합니다`);
    if ((room.hints.locks[l.id] ?? []).length < 1) errors.push(`자물쇠 ${l.id}: 힌트가 1개 이상 필요합니다`);
  }
  if (room.tileAnswer.length !== TILE_COUNT) errors.push(`정답 조각은 ${TILE_COUNT}개여야 합니다`);
  for (const t of room.tileAnswer) {
    if (!ids.includes(t.lock) || !Number.isInteger(t.index) || t.index < 0 || t.index >= DIGITS) errors.push(`정답 조각 ${t.lock}[${t.index}]: 없는 자리입니다`);
  }
  if (new Set(room.tileAnswer.map((t) => `${t.lock}:${t.index}`)).size !== room.tileAnswer.length) errors.push('같은 조각을 두 번 고를 수 없습니다');
  if (errors.length === 0) {
    const digits = room.tileAnswer.map((t) => room.locks.find((l) => l.id === t.lock)!.code[t.index]).join('');
    if (digits !== room.finalNumber) errors.push(`정답 조각 숫자(${digits})가 최종 숫자(${room.finalNumber})와 다릅니다`);
  }
  if (room.hints.tiles.length < 3) errors.push('조각 힌트는 3개 이상이어야 합니다');
  const inv = room.invitation;
  if (![inv.title, inv.message, inv.call].every((t) => t.trim())) errors.push('초대장 문구가 비어 있습니다');
  // 공개 단서에 자물쇠 번호가 그대로 있으면 안 된다 (숫자만 모아 비교 — 코드에 번호를 적지 않음)
  const clueDigits = [room.tileClue, ...room.locks.map((l) => l.clue)].join('').replace(/\D/g, '');
  for (const l of room.locks) if (clueDigits.includes(l.code)) errors.push(`공개 단서에 자물쇠 ${l.id}의 번호가 들어 있습니다`);
  if (room.locks.some((l) => l.code === '0000')) warnings.push('번호 0000은 처음 고리 상태와 같아 바로 열립니다');
  return { errors, warnings };
}

export const isFinalRoomFinal = (room: FinalRoom) => validateFinalRoom(room).errors.length === 0;

// ───────────────────────── 퍼즐 생성 ─────────────────────────

export function buildFinalPuzzles(room: FinalRoom): EscapePuzzle[] {
  const ids = finalPuzzleIds(room);
  return [
    ...room.locks.map((l): EscapePuzzle => ({
      id: ids.lock(l.id), chapterId: room.chapterId, type: 'code', title: l.title, prompt: l.clue,
      evidenceIds: [], acceptedAnswers: [l.code], hints: room.hints.locks[l.id] ?? [],
      solutionPath: ['이전 스테이지·방에서 찾은 답 떠올리기', '숫자 고리로 입력'], major: false,
    })),
    {
      id: ids.tiles, chapterId: room.chapterId, type: 'deduction', title: '기억의 조각', prompt: room.tileClue,
      evidenceIds: [...(room.evidenceIds ?? [])], requiresPuzzleIds: room.locks.map((l) => ids.lock(l.id)),
      acceptedAnswers: [room.tileAnswer.map((t) => `${t.lock}:${t.index}`).join(',')], hints: room.hints.tiles,
      solutionPath: ['두 기록 구분', '단서가 가리키는 기록·자리 찾기', '정해진 순서로 두 조각 고르기'],
    },
  ];
}

// ───────────────────────── 진행 ─────────────────────────

export function initialFinalState(room: FinalRoom): FinalRoomState {
  return {
    rings: Object.fromEntries(room.locks.map((l) => [l.id, Array.from({ length: DIGITS }, () => 0)])),
    open: Object.fromEntries(room.locks.map((l) => [l.id, false])),
    last: Object.fromEntries(room.locks.map((l) => [l.id, null])),
    tiles: [],
    lastTiles: null,
    solved: false,
  };
}

export const finalStateOf = (room: FinalRoom, es: EscapeState): FinalRoomState =>
  (es.mech?.[room.id] as FinalRoomState | undefined) ?? initialFinalState(room);

export type FinalResult = { ok: true; next: FinalRoomState; solves: string[] } | { ok: false; error: string };

const isIndex = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;

/** 조작 검증 + 다음 상태 (순수 함수). 끝난 단계 재조작·순서 건너뛰기는 거부 (중복 진행 방지) */
export function reduceFinal(room: FinalRoom, s: FinalRoomState, action: FinalAction): FinalResult {
  const fail = (error: string): FinalResult => ({ ok: false, error });
  const done = (next: FinalRoomState, solves: string[] = []): FinalResult => ({ ok: true, next, solves });
  const ids = finalPuzzleIds(room);
  if (!action || typeof action !== 'object') return fail('잘못된 조작입니다.');
  if (s.solved) return fail('ROOM 3은 이미 완료되었습니다.');
  const lockOf = (id: unknown) => room.locks.find((l) => l.id === id) ?? null;
  const bothOpen = room.locks.every((l) => s.open[l.id]);

  switch (action.kind) {
    case 'ring': {
      const lock = lockOf(action.lock);
      if (!lock) return fail('없는 자물쇠입니다.');
      if (s.open[lock.id]) return fail('이미 열린 자물쇠입니다.');
      if (!isIndex(action.index, DIGITS) || (action.delta !== 1 && action.delta !== -1)) return fail('잘못된 고리 조작입니다.');
      const ring = [...(s.rings[lock.id] ?? [])];
      ring[action.index] = (ring[action.index]! + action.delta + 10) % 10;
      return done({ ...s, rings: { ...s.rings, [lock.id]: ring } });
    }
    case 'unlock': {
      const lock = lockOf(action.lock);
      if (!lock) return fail('없는 자물쇠입니다.');
      if (s.open[lock.id]) return fail('이미 열린 자물쇠입니다.');
      const code = (s.rings[lock.id] ?? []).join('');
      const correct = code === lock.code;
      return done(
        { ...s, last: { ...s.last, [lock.id]: { code, correct } }, open: { ...s.open, [lock.id]: correct } },
        correct ? [ids.lock(lock.id)] : [],
      );
    }
    case 'tile': {
      if (!bothOpen) return fail('두 봉인을 모두 연 뒤에 조각을 고를 수 있습니다.');
      const lock = lockOf(action.lock);
      if (!lock || !isIndex(action.index, DIGITS)) return fail('없는 조각입니다.');
      const at = s.tiles.findIndex((t) => t.lock === lock.id && t.index === action.index);
      if (at >= 0) return done({ ...s, tiles: s.tiles.filter((_, i) => i !== at), lastTiles: null }); // 다시 누르면 빼기
      if (s.tiles.length >= TILE_COUNT) return fail(`조각은 ${TILE_COUNT}개까지 고를 수 있습니다. 초기화하거나 하나를 빼 주세요.`);
      return done({ ...s, tiles: [...s.tiles, { lock: lock.id, index: action.index }], lastTiles: null });
    }
    case 'resetTiles':
      if (!bothOpen) return fail('아직 조각이 없습니다.');
      if (s.tiles.length === 0 && s.lastTiles === null) return fail('이미 비어 있습니다.');
      return done({ ...s, tiles: [], lastTiles: null }); // 자물쇠는 그대로
    case 'confirmTiles': {
      if (!bothOpen) return fail('두 봉인을 모두 연 뒤에 맞출 수 있습니다.');
      if (s.tiles.length !== TILE_COUNT) return fail(`조각 ${TILE_COUNT}개를 순서대로 골라 주세요.`);
      // 숫자 문자열이 아니라 기록(자물쇠)·자리·순서를 비교한다
      const correct = room.tileAnswer.every((t, i) => s.tiles[i]!.lock === t.lock && s.tiles[i]!.index === t.index);
      return done({ ...s, lastTiles: { correct }, solved: correct }, correct ? [ids.tiles] : []);
    }
    default:
      return fail('잘못된 조작입니다.');
  }
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicFinalRoom {
  id: string;
  title: string;
  locks: {
    id: string; title: string; clue: string; recordLabel: string;
    rings: number[]; open: boolean;
    lastWrong: string | null; // 마지막 틀린 시도 (정답은 아님)
    record: number[] | null; // 열린 뒤에만 (= 이미 맞힌 번호)
  }[];
  tilesActive: boolean; // 두 자물쇠가 모두 열림 → 가운데 장치
  tileClue: string | null;
  selected: { lock: string; index: number; digit: number }[];
  lastTilesWrong: boolean;
  solved: boolean;
  finalNumber: string | null; // 풀린 뒤에만
  invitation: FinalRoom['invitation'] | null; // 풀린 뒤에만
  hints: { locks: Record<string, string[]>; tiles: string[] };
}

export function toPublicFinalRoom(room: FinalRoom, es: EscapeState): PublicFinalRoom {
  const s = finalStateOf(room, es);
  const ids = finalPuzzleIds(room);
  const tilesActive = room.locks.every((l) => s.open[l.id]);
  const revealed = (id: string, list: string[]) => list.slice(0, es.hintLevels[id] ?? 0);
  return {
    id: room.id,
    title: room.title,
    locks: room.locks.map((l) => {
      const last = s.last[l.id];
      return {
        id: l.id, title: l.title, clue: l.clue, recordLabel: l.recordLabel,
        rings: [...(s.rings[l.id] ?? [])], open: !!s.open[l.id],
        lastWrong: last && !last.correct ? last.code : null,
        record: s.open[l.id] ? [...l.code].map(Number) : null,
      };
    }),
    tilesActive,
    tileClue: tilesActive ? room.tileClue : null,
    selected: tilesActive ? s.tiles.map((t) => ({ ...t, digit: Number(room.locks.find((l) => l.id === t.lock)!.code[t.index]) })) : [],
    lastTilesWrong: s.lastTiles?.correct === false,
    solved: s.solved,
    finalNumber: s.solved ? room.finalNumber : null,
    invitation: s.solved ? room.invitation : null,
    hints: {
      locks: Object.fromEntries(room.locks.map((l) => [l.id, revealed(ids.lock(l.id), room.hints.locks[l.id] ?? [])])),
      tiles: revealed(ids.tiles, room.hints.tiles),
    },
  };
}

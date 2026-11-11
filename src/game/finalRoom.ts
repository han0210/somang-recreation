/**
 * Stage 3 방탈출 ROOM 3 「마지막 약속」 규칙 모듈 (순수 로직).
 *
 * 진행 (모두 운영자 클릭 · 참가자는 공개 화면을 보며 말로 추리 · 캐릭터 이동 없음):
 *   왼쪽 「소망의 기록」 / 오른쪽 「시작의 기록」: 8단 밸브 4개짜리 회로 (서로 독립, 어느 쪽부터 풀어도 됨)
 *     - 밸브 클릭 = 시계 방향 45° = 상태 +1 (mod 8). 처음은 모두 0.
 *     - 「동력 연결」(power) = 네 밸브를 정확히 8단 값으로 비교 (mod 4 비교 아님: 7≠3, 4≠0).
 *       틀리면 밸브 위치 그대로 (운영자가 고쳐서 다시), 맞으면 그 쪽 봉인만 풀린다.
 *   가운데 HOPE 이중 고리: 두 회로가 모두 풀린 뒤에만.
 *     - 안쪽·바깥쪽 고리를 따로 시계 방향 45°씩 (상태 +1 mod 8, 정렬 = 0). 처음 안쪽 6 · 바깥쪽 7.
 *     - 한 번의 시도 = 두 고리 합쳐 클릭 3번. 3번째 클릭에서 두 고리가 모두 0이면 성공,
 *       아니면 틀린 모습을 기록하고 두 고리만 처음 상태로 (풀린 회로는 그대로).
 *   완료 → 초대장 공개 → (운영자) 다음 단계 = 엔딩 광장 (자동 이동 없음)
 *
 * 동기화: ROOM 2와 같은 ESCAPE_MECH 명령 · EscapeState.mech[roomId] 상태 (서버 엔진이 순서대로 검증·기록 → 모든 화면이 같은 상태).
 *   밸브·고리 클릭에는 운영자가 본 상태(from / attempt·click)를 함께 보낸다 → 늦게 도착한 클릭·중복 클릭이
 *   다른 상태에 적용되지 않는다 (화면이 최신이 아니면 거부).
 * 공개 상태에는 회로 목표값·밸브별 정답 여부를 넣지 않는다 (풀린 뒤에도 "열림"만).
 */
import type { EscapePuzzle, EscapeState } from './escapeTypes';

/** 밸브 한 개의 단 수 (45° × 8 = 360°) */
export const VALVE_STATES = 8;
export const VALVE_COUNT = 4;
/** HOPE 고리 단 수 · 시도당 클릭 수 · 처음 상태 (정렬 = 0) — 승인된 고정 규칙 (2026-11-11) */
export const HOPE_RING_STATES = 8;
export const HOPE_CLICKS = 3;
export const HOPE_START = { inner: 6, outer: 7 } as const;
export type HopeRing = keyof typeof HOPE_START;

export interface FinalLock {
  id: string; // 'hope' | 'start' 등 (공개 화면에 나감 — 정답 아님)
  title: string; // 봉인 이름: 소망의 봉인
  clue: string;
  code: string; // 밸브 목표 4자리 (각 0–7, 운영자 전용)
  recordLabel: string; // 회로 이름: 소망의 기록
  /** 이전 방의 비밀번호와 같아야 하는 경우 그 방 ID (대본 검사에서 비교) */
  sameAsRoomId?: string;
}

export interface FinalRoom {
  id: string;
  chapterId: string;
  title: string;
  locks: FinalLock[]; // 2개: [왼쪽, 오른쪽]
  /** 가운데 HOPE 장치 안내 문구 (두 회로가 풀린 뒤 공개) */
  hopeClue: string;
  invitation: { title: string; message: string; call: string };
  hints: { locks: Record<string, string[]>; hope: string[] };
  /** 이전 챕터 단서와의 연결 (대본 검사: 챕터 3 퍼즐은 챕터 1·2 단서를 써야 함). 없으면 빈 배열 */
  evidenceIds?: string[];
}

export interface HopeState {
  inner: number;
  outer: number;
  clicks: number; // 이번 시도에서 쓴 클릭 (0–2, 3번째에서 판정 후 0)
  attempt: number; // 지금 시도 번호 (0부터, 틀릴 때마다 +1)
  lastWrong: { inner: number; outer: number; attempt: number } | null; // 직전 틀린 시도의 마지막 모습 (연출용)
}

export interface FinalRoomState {
  valves: Record<string, number[]>;
  open: Record<string, boolean>;
  lastWrong: Record<string, number[] | null>; // 회로별 마지막 실패 위치 (목표 아님)
  hope: HopeState;
  solved: boolean;
}

export type FinalAction =
  | { kind: 'valve'; lock: string; index: number; from: number } // from = 운영자 화면의 지금 단 (다르면 거부)
  | { kind: 'power'; lock: string } // 회로 동력 연결 (확인)
  | { kind: 'hopeRing'; ring: HopeRing; attempt: number; click: number } // attempt·click = 운영자 화면의 시도 번호·쓴 클릭 수
  | { kind: 'resetHope' }; // 가운데 시도만 처음으로 (회로는 그대로)

export const finalPuzzleIds = (room: Pick<FinalRoom, 'id' | 'locks'>) => ({
  lock: (lockId: string) => `${room.id}-${lockId}`,
  rings: `${room.id}-rings`,
});

const codeOf = (lock: FinalLock) => [...lock.code].map(Number);

// ───────────────────────── 설정 검증 ─────────────────────────

export interface FinalReport { errors: string[]; warnings: string[] }

export function validateFinalRoom(room: FinalRoom): FinalReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (room.locks.length !== 2) errors.push('회로는 2개여야 합니다 (가운데 장치 양옆)');
  const ids = room.locks.map((l) => l.id);
  if (new Set(ids).size !== ids.length) errors.push('회로 ID가 중복됩니다');
  for (const l of room.locks) {
    if (!/^[a-z][a-z0-9-]{0,20}$/.test(l.id)) errors.push(`회로 ${l.id}: ID 형식 오류`);
    if (!new RegExp(`^[0-${VALVE_STATES - 1}]{${VALVE_COUNT}}$`).test(l.code)) errors.push(`회로 ${l.id}: 목표는 0–${VALVE_STATES - 1} 숫자 ${VALVE_COUNT}자리여야 합니다 (밸브 ${VALVE_STATES}단)`);
    if (!l.clue.trim() || !l.title.trim() || !l.recordLabel.trim()) errors.push(`회로 ${l.id}: 제목·단서·기록 이름이 필요합니다`);
    if ((room.hints.locks[l.id] ?? []).length < 1) errors.push(`회로 ${l.id}: 힌트가 1개 이상 필요합니다`);
  }
  if (!room.hopeClue?.trim()) errors.push('가운데 HOPE 장치 안내 문구가 비어 있습니다');
  if ((room.hints.hope ?? []).length < 1) errors.push('HOPE 장치 힌트가 1개 이상 필요합니다');
  const inv = room.invitation;
  if (![inv.title, inv.message, inv.call].every((t) => t?.trim())) errors.push('초대장 문구가 비어 있습니다');
  // 공개 단서에 회로 목표가 그대로 있으면 안 된다 (숫자만 모아 비교 — 코드에 목표를 적지 않음)
  const clueDigits = [room.hopeClue ?? '', ...room.locks.map((l) => l.clue)].join('').replace(/\D/g, '');
  for (const l of room.locks) if (clueDigits.includes(l.code)) errors.push(`공개 단서에 회로 ${l.id}의 목표가 들어 있습니다`);
  if (room.locks.some((l) => /^0+$/.test(l.code))) warnings.push('목표 0000은 처음 밸브 상태와 같아 바로 열립니다');
  return { errors, warnings };
}

export const isFinalRoomFinal = (room: FinalRoom) => validateFinalRoom(room).errors.length === 0;

// ───────────────────────── 퍼즐 생성 ─────────────────────────

export function buildFinalPuzzles(room: FinalRoom): EscapePuzzle[] {
  const ids = finalPuzzleIds(room);
  return [
    ...room.locks.map((l): EscapePuzzle => ({
      id: ids.lock(l.id), chapterId: room.chapterId, type: 'code', title: l.recordLabel, prompt: l.clue,
      evidenceIds: [], acceptedAnswers: [l.code], hints: room.hints.locks[l.id] ?? [],
      solutionPath: ['이전 스테이지·방에서 찾은 답 떠올리기', `밸브 4개를 ${VALVE_STATES}단 위치로 맞추고 동력 연결`], major: false,
    })),
    {
      id: ids.rings, chapterId: room.chapterId, type: 'deduction', title: 'HOPE 이중 고리', prompt: room.hopeClue,
      evidenceIds: [...(room.evidenceIds ?? [])], requiresPuzzleIds: room.locks.map((l) => ids.lock(l.id)),
      acceptedAnswers: ['HOPE'], hints: room.hints.hope ?? [],
      solutionPath: ['두 고리의 글자 조각 살피기', `세 번의 클릭을 두 고리에 나눠 HOPE를 바로 세우기`],
    },
  ];
}

// ───────────────────────── 진행 ─────────────────────────

const freshHope = (attempt: number, lastWrong: HopeState['lastWrong']): HopeState =>
  ({ inner: HOPE_START.inner, outer: HOPE_START.outer, clicks: 0, attempt, lastWrong });

export function initialFinalState(room: FinalRoom): FinalRoomState {
  return {
    valves: Object.fromEntries(room.locks.map((l) => [l.id, Array.from({ length: VALVE_COUNT }, () => 0)])),
    open: Object.fromEntries(room.locks.map((l) => [l.id, false])),
    lastWrong: Object.fromEntries(room.locks.map((l) => [l.id, null])),
    hope: freshHope(0, null),
    solved: false,
  };
}

export const finalStateOf = (room: FinalRoom, es: EscapeState): FinalRoomState =>
  (es.mech?.[room.id] as FinalRoomState | undefined) ?? initialFinalState(room);

export type FinalResult = { ok: true; next: FinalRoomState; solves: string[] } | { ok: false; error: string };

const isIndex = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
const STALE = '화면이 최신 상태가 아닙니다. 잠시 후 다시 눌러 주세요.';

/** 조작 검증 + 다음 상태 (순수 함수). 끝난 단계 재조작·순서 건너뛰기·늦게 온 클릭은 거부 (중복 진행 방지) */
export function reduceFinal(room: FinalRoom, s: FinalRoomState, action: FinalAction): FinalResult {
  const fail = (error: string): FinalResult => ({ ok: false, error });
  const done = (next: FinalRoomState, solves: string[] = []): FinalResult => ({ ok: true, next, solves });
  const ids = finalPuzzleIds(room);
  if (!action || typeof action !== 'object') return fail('잘못된 조작입니다.');
  if (s.solved) return fail('ROOM 3은 이미 완료되었습니다.');
  const lockOf = (id: unknown) => room.locks.find((l) => l.id === id) ?? null;
  const bothOpen = room.locks.every((l) => s.open[l.id]);

  switch (action.kind) {
    case 'valve': {
      const lock = lockOf(action.lock);
      if (!lock) return fail('없는 회로입니다.');
      if (s.open[lock.id]) return fail('이미 풀린 회로입니다.');
      if (!isIndex(action.index, VALVE_COUNT)) return fail('없는 밸브입니다.');
      const valves = [...(s.valves[lock.id] ?? [])];
      if (action.from !== valves[action.index]) return fail(STALE);
      valves[action.index] = (valves[action.index]! + 1) % VALVE_STATES; // 시계 방향 45° 한 칸 (7 → 0)
      return done({ ...s, valves: { ...s.valves, [lock.id]: valves } });
    }
    case 'power': {
      const lock = lockOf(action.lock);
      if (!lock) return fail('없는 회로입니다.');
      if (s.open[lock.id]) return fail('이미 풀린 회로입니다.');
      const now = [...(s.valves[lock.id] ?? [])];
      const target = codeOf(lock);
      // 정확한 8단 값 비교 (mod 4 아님)
      const correct = now.length === VALVE_COUNT && now.every((v, i) => v === target[i]);
      return done(
        { ...s, open: { ...s.open, [lock.id]: correct }, lastWrong: { ...s.lastWrong, [lock.id]: correct ? null : now } },
        correct ? [ids.lock(lock.id)] : [],
      );
    }
    case 'hopeRing': {
      if (!bothOpen) return fail('두 회로를 모두 연결한 뒤에 HOPE 고리를 돌릴 수 있습니다.');
      if (action.ring !== 'inner' && action.ring !== 'outer') return fail('없는 고리입니다.');
      const h = s.hope;
      if (action.attempt !== h.attempt || action.click !== h.clicks) return fail(STALE);
      const turned = { ...h, [action.ring]: (h[action.ring] + 1) % HOPE_RING_STATES, clicks: h.clicks + 1 };
      if (turned.clicks < HOPE_CLICKS) return done({ ...s, hope: turned });
      // 3번째 클릭: 두 고리가 모두 정렬(0)인지 — 실제 고리 상태로 판정 (숫자 맞추기 아님)
      if (turned.inner === 0 && turned.outer === 0) return done({ ...s, hope: { ...turned, lastWrong: null }, solved: true }, [ids.rings]);
      return done({ ...s, hope: freshHope(h.attempt + 1, { inner: turned.inner, outer: turned.outer, attempt: h.attempt }) });
    }
    case 'resetHope': {
      if (!bothOpen) return fail('아직 HOPE 장치가 열리지 않았습니다.');
      if (s.hope.clicks === 0) return fail('이미 처음 상태입니다.');
      return done({ ...s, hope: freshHope(s.hope.attempt + 1, null) }); // 회로는 그대로
    }
    default:
      return fail('잘못된 조작입니다.');
  }
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicFinalRoom {
  id: string;
  title: string;
  circuits: {
    id: string; seal: string; title: string; clue: string;
    valves: number[]; // 0–7 (밸브 모양만, 목표 아님)
    open: boolean;
    wrong: boolean; // 지금 위치로 이미 연결해 봤고 실패 (어느 밸브가 틀렸는지는 없음)
  }[];
  hope: {
    active: boolean; // 두 회로가 모두 풀림
    clue: string | null;
    inner: number; outer: number; // 0 = 정렬
    clicksLeft: number;
    attempt: number;
    lastWrong: HopeState['lastWrong'];
  };
  solved: boolean;
  invitation: FinalRoom['invitation'] | null; // 풀린 뒤에만
  hints: { locks: Record<string, string[]>; hope: string[] };
}

export function toPublicFinalRoom(room: FinalRoom, es: EscapeState): PublicFinalRoom {
  const s = finalStateOf(room, es);
  const ids = finalPuzzleIds(room);
  const active = room.locks.every((l) => s.open[l.id]);
  const revealed = (id: string, list: string[]) => list.slice(0, es.hintLevels[id] ?? 0);
  return {
    id: room.id,
    title: room.title,
    circuits: room.locks.map((l) => {
      const valves = [...(s.valves[l.id] ?? [])];
      const last = s.lastWrong[l.id];
      return {
        id: l.id, seal: l.title, title: l.recordLabel, clue: l.clue, valves, open: !!s.open[l.id],
        wrong: !s.open[l.id] && !!last && last.join() === valves.join(),
      };
    }),
    hope: {
      active,
      clue: active ? room.hopeClue : null,
      inner: s.hope.inner, outer: s.hope.outer,
      clicksLeft: s.solved ? 0 : HOPE_CLICKS - s.hope.clicks,
      attempt: s.hope.attempt,
      lastWrong: s.hope.lastWrong,
    },
    solved: s.solved,
    invitation: s.solved ? room.invitation : null,
    hints: {
      locks: Object.fromEntries(room.locks.map((l) => [l.id, revealed(ids.lock(l.id), room.hints.locks[l.id] ?? [])])),
      hope: revealed(ids.rings, room.hints.hope ?? []),
    },
  };
}

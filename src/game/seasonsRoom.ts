/**
 * Stage 3 방탈출 ROOM 2 「사계절의 봉인」 규칙 모듈 (순수 로직).
 *
 * 진행 (모두 운영자 클릭, 참가자는 공개 화면을 보며 말로 추리):
 *   2-A 사진 4장 순서 바꾸기(두 번 클릭 = 맞바꾸기) + 사진 아래 계절 문양 돌리기
 *       → 사진 순서와 문양이 모두 맞으면 열쇠가 나타남 → 열쇠 줍기 → 상자 열기
 *   2-B 메달 4개를 90°씩 시계 방향으로 돌려 문양을 바로 세움 (초기화 가능)
 *       → 맞으면 숫자 고리 자물쇠 화면이 자동으로 열림 (뒤로가기 / 숫자 고리로 돌아가기)
 *   출구 숫자 고리 4개를 돌리고 「잠금 해제」 → 비밀번호가 맞으면 ROOM 2 완료
 *
 * 설계
 * - 장치 상태는 EscapeState.mech[roomId]에 둔다. 명령은 ESCAPE_MECH 하나이고, 검증 때 계산한 다음 상태(next)와
 *   새로 풀린 퍼즐(solves)을 이벤트에 고정한다 (재생 시 다시 계산해 같은지 확인 — engine.ts sameDerivedBody).
 * - 방의 3단계는 각각 EscapePuzzle로도 존재한다 (room2-photos / room2-medallions / room2-lock).
 *   그래서 기존 힌트 공개(ESCAPE_REVEAL_HINT)와 챕터 해결 판정(필수 퍼즐 모두 해결 → 다음 단계)을 그대로 쓴다.
 *   이 퍼즐들은 장치로만 풀 수 있다 (답 제출·정답 공개 명령은 거부).
 * - 비밀번호 = 메달마다 "처음 상태에서 목표까지 시계 방향으로 돌려야 하는 횟수"(0~3). 누적 클릭 수가 아니다.
 * - 공개 상태에는 사진의 계절, 정답 순서, 메달 목표 방향, 비밀번호를 넣지 않는다.
 */
import type { EscapePuzzle, EscapeState } from './escapeTypes';

// ───────────────────────── 데이터 모델 ─────────────────────────

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
/** 문양을 누를 때 바뀌는 순서 */
export const SYMBOL_CYCLE: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'];
export const SEASON_LABEL: Record<Season, string> = { winter: '겨울', spring: '봄', summer: '여름', autumn: '가을' };

export interface SeasonsPhoto {
  id: string; // 공개 화면에 나가는 ID — 계절을 짐작할 수 없는 값으로 (예: p1)
  url: string | null; // null = 아직 사진 없음
  season: Season | null; // 정답 정보 (운영자 전용). null = 미확인
  status: 'verified' | 'pending';
  note?: string; // 운영자 참고 (촬영 행사 등, 확인된 내용만)
}

export interface SeasonsMedallion {
  season: Season; // 메달에 새겨진 계절 문양 (보이는 그림)
  start: number; // 처음 방향 (0~3, 시계 방향 90° 단위)
  target: number; // 문양이 바로 서는 방향 (0~3)
}

export interface SeasonsRoom {
  id: string;
  chapterId: string;
  title: string;
  photos: SeasonsPhoto[]; // 4장
  solutionOrder: Season[]; // 정답 순서 (기본: 겨울 → 봄 → 여름 → 가을)
  startPhotoOrder: string[]; // 처음 사진 배치 (사진 ID, 왼쪽부터)
  startSymbols: Season[]; // 처음 문양 (자리별)
  photoClue: string; // 환경 단서 (정답 순서를 직접 말하지 않음)
  medallions: SeasonsMedallion[]; // 4개 (왼쪽부터)
  medallionClue: string;
  lockClue: string;
  password: string; // 숫자 4자리 = 메달별 필요 회전 수
  hints: { photos: string[]; medallions: string[]; lock: string[] };
  /** 이전 챕터 단서와의 연결 (대본 검사: 챕터 2 퍼즐은 챕터 1 단서를 하나 이상 써야 함). 없으면 빈 배열 */
  evidenceIds?: string[];
}

export interface SeasonsState {
  photoOrder: string[];
  selectedSlot: number | null; // 사진 맞바꾸기 첫 클릭
  symbols: Season[];
  photosSolved: boolean;
  keyTaken: boolean;
  boxOpened: boolean;
  medallions: number[]; // 현재 방향 0~3
  medallionsSolved: boolean; // 한 번 풀리면 계속 유지 (다시 돌려도 자격 유지)
  view: 'photos' | 'medallions' | 'lock';
  rings: number[]; // 숫자 고리 4개 (0~9)
  lastUnlock: { code: string; correct: boolean } | null;
  completed: boolean;
}

export type SeasonsAction =
  | { kind: 'photo'; slot: number } // 선택 / 같은 자리 다시 누르면 취소 / 다른 자리면 맞바꾸기
  | { kind: 'symbol'; slot: number } // 문양 다음 계절로
  | { kind: 'takeKey' }
  | { kind: 'openBox' }
  | { kind: 'medallion'; index: number } // 시계 방향 90°
  | { kind: 'resetMedallions' }
  | { kind: 'view'; to: 'medallions' | 'lock' } // 뒤로가기 / 숫자 고리로 돌아가기
  | { kind: 'ring'; index: number; delta: 1 | -1 }
  | { kind: 'unlock' };

const N = 4;

// ───────────────────────── 퍼즐 ID ─────────────────────────

export const seasonsPuzzleIds = (room: Pick<SeasonsRoom, 'id'>) => ({
  photos: `${room.id}-photos`,
  medallions: `${room.id}-medallions`,
  lock: `${room.id}-lock`,
});

/** 메달별 필요 회전 수 (처음 → 목표, 시계 방향) */
export const requiredTurns = (m: Pick<SeasonsMedallion, 'start' | 'target'>) => (((m.target - m.start) % N) + N) % N;
export const derivedPassword = (room: Pick<SeasonsRoom, 'medallions'>) => room.medallions.map(requiredTurns).join('');

// ───────────────────────── 설정 검증 ─────────────────────────

export interface SeasonsReport { errors: string[]; warnings: string[]; pending: string[] }

export function validateSeasonsRoom(room: SeasonsRoom): SeasonsReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pending: string[] = [];
  const isSeason = (s: unknown): s is Season => SYMBOL_CYCLE.includes(s as Season);
  const distinct4 = (xs: readonly unknown[]) => xs.length === N && new Set(xs).size === N;

  if (room.photos.length !== N) errors.push(`사진은 ${N}장이어야 합니다`);
  if (!distinct4(room.photos.map((p) => p.id))) errors.push('사진 ID가 중복됩니다');
  if (!distinct4(room.solutionOrder) || !room.solutionOrder.every(isSeason)) errors.push('정답 순서는 네 계절이 한 번씩이어야 합니다');
  if (room.startPhotoOrder.length !== N || [...room.startPhotoOrder].sort().join() !== room.photos.map((p) => p.id).sort().join()) {
    errors.push('처음 사진 배치는 사진 4장의 ID를 한 번씩 써야 합니다');
  }
  if (room.startSymbols.length !== N || !room.startSymbols.every(isSeason)) errors.push('처음 문양은 자리 4개 모두 계절이어야 합니다');

  const seasons = room.photos.map((p) => p.season);
  for (const p of room.photos) {
    if (p.status === 'pending' || p.season === null) pending.push(`사진 ${p.id}: 계절 미확인`);
    if (!p.url) pending.push(`사진 ${p.id}: 사진 파일 없음`);
    else if (!/^local:[a-z0-9][a-z0-9_-]{0,40}$/i.test(p.url) && !/^https:\/\//.test(p.url) && !(p.url.startsWith('/') && !p.url.startsWith('//'))) {
      errors.push(`사진 ${p.id}: 주소 형식이 잘못되었습니다 (local:키, https://…, /… 중 하나)`);
    }
    if (p.url && SYMBOL_CYCLE.some((s) => p.url!.toLowerCase().includes(s) || p.url!.includes(SEASON_LABEL[s]))) {
      errors.push(`사진 ${p.id}: 주소에 계절 이름이 들어 있어 정답이 드러납니다`);
    }
    if (/winter|spring|summer|autumn|겨울|봄|여름|가을/i.test(p.id)) errors.push(`사진 ${p.id}: ID에 계절 이름이 들어 있어 정답이 드러납니다`);
  }
  if (seasons.every((s) => s !== null) && !distinct4(seasons)) errors.push('사진 4장의 계절은 서로 달라야 합니다');

  // 처음 상태가 이미 정답이면 안 된다
  if (seasons.every((s) => s !== null) && room.startPhotoOrder.length === N) {
    const byId = new Map(room.photos.map((p) => [p.id, p.season] as const));
    const orderOk = room.startPhotoOrder.every((id, i) => byId.get(id) === room.solutionOrder[i]);
    if (orderOk) errors.push('처음 사진 배치가 이미 정답 순서입니다 (섞어 주세요)');
    if (room.startPhotoOrder.filter((id, i) => byId.get(id) === room.solutionOrder[i]).length > 1) warnings.push('처음부터 제자리인 사진이 2장 이상입니다');
    // 처음 배치가 계절 순환 순서(예: 봄·여름·가을·겨울)이면 화면에서 바로 "그럴듯한 순서"가 보인다
    const startSeasons = room.startPhotoOrder.map((id) => byId.get(id));
    const isCycle = SYMBOL_CYCLE.some((_, k) => startSeasons.every((x, i) => x === SYMBOL_CYCLE[(k + i) % N]));
    if (isCycle) warnings.push('처음 사진 배치가 계절이 이어지는 순서입니다 (더 섞어 주세요)');
  }
  if (room.startSymbols.every((s, i) => s === room.solutionOrder[i])) errors.push('처음 문양이 이미 정답입니다 (섞어 주세요)');

  // 메달
  if (room.medallions.length !== N) errors.push(`메달은 ${N}개여야 합니다`);
  for (const [i, m] of room.medallions.entries()) {
    if (![m.start, m.target].every((v) => Number.isInteger(v) && v >= 0 && v < N)) errors.push(`메달 ${i + 1}: 방향은 0~3이어야 합니다`);
    if (!isSeason(m.season)) errors.push(`메달 ${i + 1}: 문양이 계절이 아닙니다`);
    if (requiredTurns(m) === 0) errors.push(`메달 ${i + 1}: 처음부터 바로 서 있습니다 (돌릴 필요 없음)`);
  }
  if (room.medallions.length === N && room.solutionOrder.length === N && room.medallions.some((m, i) => m.season !== room.solutionOrder[i])) {
    warnings.push('메달 문양 순서가 사진 정답 순서와 다릅니다');
  }
  if (!/^\d{4}$/.test(room.password)) errors.push('비밀번호는 숫자 4자리여야 합니다');
  else if (room.medallions.length === N && derivedPassword(room) !== room.password) {
    errors.push(`메달 회전 수(${derivedPassword(room)})가 비밀번호와 다릅니다`);
  }
  for (const [k, list] of Object.entries(room.hints)) if (list.length < 3) errors.push(`힌트(${k})는 3개 이상이어야 합니다`);
  for (const t of [room.photoClue, room.medallionClue, room.lockClue]) if (!t.trim()) errors.push('단서 문구가 비어 있습니다');
  // 비밀번호를 코드에 적지 않고 설정 값으로만 비교한다 (공개 번들에 정답이 들어가지 않게)
  const clueText = `${room.photoClue}${room.medallionClue}${room.lockClue}`.replace(/\D/g, '');
  if (room.password && clueText.includes(room.password)) errors.push('공개 단서 문구에 비밀번호가 들어 있습니다');
  return { errors, warnings, pending };
}

export const isSeasonsRoomFinal = (room: SeasonsRoom) => {
  const r = validateSeasonsRoom(room);
  return r.errors.length === 0 && r.pending.length === 0;
};

// ───────────────────────── 퍼즐 생성 ─────────────────────────

/** 방 설정 → Stage 3 퍼즐 3개 (사진·메달·숫자 고리). 장치로만 풀리며 acceptedAnswers는 검토용 기록이다 */
export function buildSeasonsPuzzles(room: SeasonsRoom): EscapePuzzle[] {
  const ids = seasonsPuzzleIds(room);
  return [
    {
      id: ids.photos, chapterId: room.chapterId, type: 'ordering', title: '사계절 사진', prompt: room.photoClue,
      evidenceIds: [...(room.evidenceIds ?? [])], acceptedAnswers: [room.solutionOrder.join(',')], hints: room.hints.photos,
      solutionPath: ['사진 속 계절 파악', '설정된 정답 순서(solutionOrder)로 배치', '사진 아래 문양을 같은 계절로'],
    },
    {
      id: ids.medallions, chapterId: room.chapterId, type: 'sequence', title: '회전 메달', prompt: room.medallionClue,
      evidenceIds: [], requiresPuzzleIds: [ids.photos], acceptedAnswers: [room.medallions.map((m) => m.target).join(',')], hints: room.hints.medallions,
      solutionPath: ['문양이 바로 서고 홈이 이어지는 방향 찾기', '메달마다 처음 상태에서 돌린 횟수 세기'],
    },
    {
      id: ids.lock, chapterId: room.chapterId, type: 'code', title: '숫자 고리 자물쇠', prompt: room.lockClue,
      evidenceIds: [], requiresPuzzleIds: [ids.medallions], acceptedAnswers: [room.password], hints: room.hints.lock,
      solutionPath: ['메달별 필요 회전 수', '왼쪽부터 네 자리로'],
    },
  ];
}

// ───────────────────────── 진행 ─────────────────────────

export function initialSeasonsState(room: SeasonsRoom): SeasonsState {
  return {
    photoOrder: [...room.startPhotoOrder],
    selectedSlot: null,
    symbols: [...room.startSymbols],
    photosSolved: false,
    keyTaken: false,
    boxOpened: false,
    medallions: room.medallions.map((m) => m.start),
    medallionsSolved: false,
    view: 'photos',
    rings: [0, 0, 0, 0],
    lastUnlock: null,
    completed: false,
  };
}

export const seasonsStateOf = (room: SeasonsRoom, es: EscapeState): SeasonsState => (es.mech?.[room.id] as SeasonsState | undefined) ?? initialSeasonsState(room);

/** 사진 순서와 문양이 모두 정답인가 (계절 미확인 사진이 있으면 항상 false) */
export function photosCorrect(room: SeasonsRoom, s: Pick<SeasonsState, 'photoOrder' | 'symbols'>): boolean {
  const byId = new Map(room.photos.map((p) => [p.id, p.season] as const));
  return room.solutionOrder.every((season, i) => byId.get(s.photoOrder[i]!) === season && s.symbols[i] === season);
}
export const medallionsCorrect = (room: SeasonsRoom, orientations: number[]) => room.medallions.every((m, i) => orientations[i] === m.target);

export type SeasonsResult = { ok: true; next: SeasonsState; solves: string[] } | { ok: false; error: string };

const slotOk = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < N;

/**
 * 장치 조작 검증 + 다음 상태 계산 (순수 함수). 같은 상태·같은 조작이면 항상 같은 결과.
 * 이미 끝난 단계를 다시 조작하거나 순서를 건너뛰는 조작은 거부한다 (중복 진행 방지).
 */
export function reduceSeasons(room: SeasonsRoom, s: SeasonsState, action: SeasonsAction): SeasonsResult {
  const fail = (error: string): SeasonsResult => ({ ok: false, error });
  const ids = seasonsPuzzleIds(room);
  if (!action || typeof action !== 'object') return fail('잘못된 조작입니다.');
  if (s.completed) return fail('ROOM 2는 이미 완료되었습니다.');
  const done = (next: SeasonsState, solves: string[] = []): SeasonsResult => ({ ok: true, next, solves });

  switch (action.kind) {
    case 'photo':
    case 'symbol': {
      if (s.view !== 'photos') return fail('사진 장치 화면이 아닙니다.');
      if (s.photosSolved) return fail('사진 장치는 이미 풀렸습니다.');
      if (!slotOk(action.slot)) return fail('없는 자리입니다.');
      let next: SeasonsState;
      if (action.kind === 'symbol') {
        const symbols = [...s.symbols];
        symbols[action.slot] = SYMBOL_CYCLE[(SYMBOL_CYCLE.indexOf(symbols[action.slot]!) + 1) % N]!;
        next = { ...s, symbols };
      } else if (s.selectedSlot === null) {
        return done({ ...s, selectedSlot: action.slot });
      } else if (s.selectedSlot === action.slot) {
        return done({ ...s, selectedSlot: null });
      } else {
        // 사진만 맞바꾼다 — 아래 문양은 자리에 고정
        const photoOrder = [...s.photoOrder];
        [photoOrder[s.selectedSlot], photoOrder[action.slot]] = [photoOrder[action.slot]!, photoOrder[s.selectedSlot]!];
        next = { ...s, photoOrder, selectedSlot: null };
      }
      if (photosCorrect(room, next)) return done({ ...next, photosSolved: true, selectedSlot: null }, [ids.photos]);
      return done(next);
    }
    case 'takeKey':
      if (!s.photosSolved) return fail('아직 열쇠가 없습니다.');
      if (s.keyTaken) return fail('이미 열쇠를 얻었습니다.');
      return done({ ...s, keyTaken: true });
    case 'openBox':
      if (!s.keyTaken) return fail('열쇠가 필요합니다.');
      if (s.boxOpened) return fail('상자는 이미 열려 있습니다.');
      return done({ ...s, boxOpened: true, view: 'medallions' });
    case 'medallion': {
      if (!s.boxOpened || s.view !== 'medallions') return fail('메달 장치 화면이 아닙니다.');
      if (!slotOk(action.index)) return fail('없는 메달입니다.');
      const medallions = [...s.medallions];
      medallions[action.index] = (medallions[action.index]! + 1) % N;
      if (!s.medallionsSolved && medallionsCorrect(room, medallions)) {
        // 2026-11-14 승인: Puzzle C(숫자 고리 자물쇠)를 진행에서 뺐다 → 메달이 풀리는 순간 ROOM 2 완료.
        // 자물쇠 퍼즐(ids.lock)도 함께 해결 처리해 이미 등록된 콘텐츠(필수 퍼즐 3개)를 바꾸지 않고 챕터가 해결된다.
        // 화면은 메달 화면에 머문다 (완료 연출: 풀린 메달 → 문 닫힘). 이 규칙 전에 자물쇠 화면까지 간 기록은 기록된 상태 그대로 재생된다.
        return done({ ...s, medallions, medallionsSolved: true, completed: true }, [ids.medallions, ids.lock]);
      }
      return done({ ...s, medallions });
    }
    case 'resetMedallions': {
      if (!s.boxOpened || s.view !== 'medallions') return fail('메달 장치 화면에서만 초기화할 수 있습니다.');
      const start = room.medallions.map((m) => m.start);
      if (start.every((v, i) => s.medallions[i] === v)) return fail('이미 처음 상태입니다.');
      return done({ ...s, medallions: start }); // 메달 방향만 — 열쇠·상자·풀림 자격·숫자 고리는 그대로
    }
    case 'view':
      if (action.to === 'medallions') {
        if (s.view !== 'lock') return fail('숫자 고리 화면에서만 뒤로 갈 수 있습니다.');
        return done({ ...s, view: 'medallions' });
      }
      if (action.to === 'lock') {
        if (!s.medallionsSolved) return fail('메달 장치를 먼저 풀어야 합니다.');
        if (s.view === 'lock') return fail('이미 숫자 고리 화면입니다.');
        return done({ ...s, view: 'lock' });
      }
      return fail('없는 화면입니다.');
    case 'ring': {
      if (s.view !== 'lock' || !s.medallionsSolved) return fail('숫자 고리 화면이 아닙니다.');
      if (!slotOk(action.index) || (action.delta !== 1 && action.delta !== -1)) return fail('잘못된 고리 조작입니다.');
      const rings = [...s.rings];
      rings[action.index] = (rings[action.index]! + action.delta + 10) % 10;
      return done({ ...s, rings });
    }
    case 'unlock': {
      if (s.view !== 'lock' || !s.medallionsSolved) return fail('숫자 고리 화면이 아닙니다.');
      const code = s.rings.join('');
      const correct = code === room.password;
      return done({ ...s, lastUnlock: { code, correct }, completed: correct }, correct ? [ids.lock] : []);
    }
    default:
      return fail('잘못된 조작입니다.');
  }
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicSeasonsRoom {
  id: string;
  title: string;
  view: SeasonsState['view'];
  photos: { slot: number; id: string; label: string; url: string | null }[]; // 계절 정보 없음
  selectedSlot: number | null;
  symbols: Season[]; // 화면에 보이는 문양 (정답 여부 표시 없음)
  photosSolved: boolean;
  keyTaken: boolean;
  boxOpened: boolean;
  /** 메달별 보이는 각도 (목표 방향 기준 시계 방향 0·90·180·270). 0 = 문양이 바로 섬 — 화면 그림 그대로의 정보 */
  medallions: { season: Season; angle: number }[];
  medallionsSolved: boolean;
  rings: number[];
  lastUnlock: { code: string; correct: boolean } | null;
  completed: boolean;
  clues: { photos: string; medallions: string; lock: string };
  hints: { photos: string[]; medallions: string[]; lock: string[] }; // 공개된 힌트만
}

export function toPublicSeasonsRoom(room: SeasonsRoom, es: EscapeState): PublicSeasonsRoom {
  const s = seasonsStateOf(room, es);
  const ids = seasonsPuzzleIds(room);
  // 사진 표시 이름은 처음 배치 순서(A~D)로 — 설정 파일의 순서(계절 순일 수 있음)를 드러내지 않는다
  const label = (id: string) => 'ABCD'[room.startPhotoOrder.indexOf(id)] ?? '?';
  const url = (id: string) => room.photos.find((p) => p.id === id)?.url ?? null;
  const revealed = (id: string, list: string[]) => list.slice(0, es.hintLevels[id] ?? 0);
  return {
    id: room.id,
    title: room.title,
    view: s.view,
    photos: s.photoOrder.map((id, slot) => ({ slot, id, label: label(id), url: url(id) })),
    selectedSlot: s.selectedSlot,
    symbols: [...s.symbols],
    photosSolved: s.photosSolved,
    keyTaken: s.keyTaken,
    boxOpened: s.boxOpened,
    medallions: room.medallions.map((m, i) => ({ season: m.season, angle: ((((s.medallions[i] ?? 0) - m.target) % N + N) % N) * 90 })),
    medallionsSolved: s.medallionsSolved,
    rings: [...s.rings],
    lastUnlock: s.lastUnlock,
    completed: s.completed,
    clues: { photos: room.photoClue, medallions: room.medallionClue, lock: room.lockClue },
    hints: {
      photos: revealed(ids.photos, room.hints.photos),
      medallions: revealed(ids.medallions, room.hints.medallions),
      lock: revealed(ids.lock, room.hints.lock),
    },
  };
}

/** 설정에서 local: 로 지정된 사진 키 목록 (운영자가 이 컴퓨터에 불러와야 하는 파일 이름) */
export const localPhotoKeys = (room: Pick<SeasonsRoom, 'photos'>) =>
  room.photos.flatMap((p) => (p.url?.startsWith('local:') ? [p.url.slice('local:'.length).toLowerCase()] : []));

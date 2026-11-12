/**
 * FINAL STAGE · ROOM 3 「마지막 약속」 — 소망호 이중 보안 해킹 (SOMANG EXPRESS · DUAL SECURITY HACKING) 규칙 모듈 (순수 로직).
 * 2026-11-12 승인 규칙으로 예전 8단 밸브·HOPE 이중 고리 퍼즐을 대체한다.
 *
 * 진행 (운영자만 조작 · 참가자는 공개 화면을 보며 말로 추리 · 참가자 휴대폰 조작 없음):
 *   보안 회로 A 「잠긴 제어 장치」: 조건 다섯 개로 네 자리 복구 코드를 찾는다 → 운영자가 입력 → 맞으면 A 노드 4개 복구, 회로 B 열림
 *   보안 회로 B 「최종 목적지 설정」: 2진수 두 개를 10진수로 바꿔 이어 붙인 네 자리 목적지 코드 → 맞으면 B 노드 4개 복구
 *   → 노드 8개 모두 복구 = 소망호 제어 시스템 복구 = ROOM 3 완료 → 초대장 공개 → (운영자) 엔딩 광장 (기존 흐름 그대로)
 *
 * - 5 × 5 보안 회로 매트릭스는 인증 결과를 보여 주는 그림일 뿐이다 (길 찾기·노드 선택·회전 없음).
 *   노드 복구는 서버가 인증을 받아들인 상태로만 정해지고, 애니메이션은 그 상태를 따라갈 뿐 진행 권한이 없다.
 * - 틀린 코드: 점수 차감 없음, 진행 그대로, 바로 다시 입력 가능 (어느 자리가 틀렸는지·정답은 알려 주지 않는다). 시간 제한 없음.
 * - 추가 힌트: 회로마다 최대 2개, 운영자가 고른 서로 다른 참가자 두 명이 각자 점수를 기부해야 순서대로 공개 (ESCAPE_DUO_HINT).
 *   두 사람 차감과 힌트 공개는 한 이벤트로 기록된다 (일부만 차감되는 일이 없다). 참가자·잔여 점수 확인은 엔진이 한다.
 * - 공개 상태에는 인증 코드·10진수 값을 넣지 않는다. 아직 열리지 않은 회로 B의 문제·사지 않은 힌트 문구도 넣지 않는다.
 *
 * 동기화: 기존 ESCAPE_MECH 명령 · EscapeState.mech[roomId] 상태 (서버 엔진이 순서대로 검증·기록 → 모든 화면이 같은 상태).
 */
import type { EscapePuzzle, EscapeState } from './escapeTypes';

/** 인증 코드 자리 수 */
export const CODE_LENGTH = 4;
/** 보안 회로 매트릭스 크기 (5 × 5 = 25칸) */
export const GRID_SIZE = 5;
/** 회로 하나의 보안 노드 수 */
export const NODES_PER_CIRCUIT = 4;
/** 회로마다 살 수 있는 추가 힌트 수 */
export const MAX_DUO_HINTS = 2;
/** 추가 힌트 한 번에 기부하는 사람 수 (정확히 두 명) */
export const DUO_CONTRIBUTORS = 2;
/** 사람당 기부 점수 (잠정 기본값 — 방 설정 hintCost로 바꿀 수 있다, 전체 점수 규칙으로 확정된 값 아님) */
export const DEFAULT_DUO_HINT_COST = 25;

/** 격자 칸 [줄, 칸] (0부터, 왼쪽 위가 [0, 0]) */
export type Cell = readonly [number, number];

export interface FinalCircuit {
  id: string; // 'a' · 'b' (공개 화면에 나감 — 정답 아님)
  label: string; // 노드에 쓰는 글자: A · B
  title: string; // 보안 회로 A — 잠긴 제어 장치
  subtitle?: string; // DESTINATION AUTHENTICATION
  description: string; // 이 회로가 무엇을 하는지 (공개)
  clues: string[]; // 처음 보이는 조건·문제 문장 (공개, 회로가 열린 뒤)
  /** 2진수 문제 (회로 B): 2진수 숫자만 ('1011'). 화면에서 아래 첨자 ₂를 붙인다 */
  encoded?: string[];
  code: string; // 네 자리 인증 코드 (서버·운영자 전용)
  hints: string[]; // 추가 힌트 (최대 2, 점수 기부로 순서대로 공개)
  nodes: Cell[]; // 이 회로의 보안 노드 4개 (매트릭스 위치)
}

/**
 * 매트릭스 배치 (승인 제작 그림이 오면 그 배치로 바꾼다 — 지금 값은 콘셉트 구조 참고):
 * input → route 순서대로 칸을 이어 output까지. 노드가 아닌 route 칸은 전선 칸, disabled는 끊긴 칸.
 */
export interface FinalGrid {
  size: number;
  input: Cell;
  output: Cell;
  disabled: Cell[];
  route: Cell[]; // input부터 output까지 이웃한 칸 순서 (A 노드가 모두 B 노드보다 앞)
}

export interface FinalRoom {
  id: string;
  chapterId: string;
  title: string; // 마지막 약속
  story: string; // 제어 장치 고장 안내 (임무 시작 화면)
  restoredText: string; // 노드 8개 복구 뒤 안내 (소망호 제어 시스템 복구)
  circuits: FinalCircuit[]; // [A, B] — 순서대로만 인증할 수 있다
  grid: FinalGrid;
  hintCost?: number; // 사람당 기부 점수 (없으면 DEFAULT_DUO_HINT_COST)
  invitation: { title: string; message: string; call: string };
  /** 이전 챕터 단서와의 연결 (대본 검사 경고용). 없으면 빈 배열 */
  evidenceIds?: string[];
}

export interface FinalRoomState {
  restored: Record<string, boolean>; // 회로별 인증 완료 (= 그 회로 노드 4개 복구)
  wrong: Record<string, number>; // 회로별 틀린 인증 횟수 (표시용, 벌점 없음)
  tries: number; // 전체 인증 시도 수
  last: { circuit: string; ok: boolean; n: number } | null; // 마지막 인증 결과 (n = 시도 번호 — 연출을 한 번만 틀기 위한 열쇠)
  solved: boolean;
}

export type FinalAction = { kind: 'auth'; circuit: string; code: string }; // 운영자가 입력한 네 자리 코드

export const finalPuzzleIds = (room: Pick<FinalRoom, 'id'>) => ({ circuit: (circuitId: string) => `${room.id}-${circuitId}` });
/** 추가 힌트 기록 ID: room3-a-hint-1 */
export const duoHintId = (room: Pick<FinalRoom, 'id'>, circuitId: string, hintNo: number) => `${room.id}-${circuitId}-hint-${hintNo}`;
export const duoHintCost = (room: Pick<FinalRoom, 'hintCost'>) => room.hintCost ?? DEFAULT_DUO_HINT_COST;

/** 2진수 문자열 → 10진수 (0·1 아닌 글자가 있으면 NaN) */
export function binaryToDecimal(bits: string): number {
  return /^[01]+$/.test(bits) ? parseInt(bits, 2) : Number.NaN;
}

// ───────────────────────── 설정 검증 ─────────────────────────

export interface FinalReport { errors: string[]; warnings: string[] }

const sameCell = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const cellKey = (c: Cell) => `${c[0]},${c[1]}`;

export function validateFinalRoom(room: FinalRoom): FinalReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const circuits = room.circuits ?? [];
  if (circuits.length !== 2) errors.push('보안 회로는 A·B 두 개여야 합니다');
  const ids = circuits.map((c) => c.id);
  if (new Set(ids).size !== ids.length) errors.push('회로 ID가 중복됩니다');
  if (![room.title, room.story, room.restoredText].every((t) => t?.trim())) errors.push('방 제목·임무 안내·복구 안내가 필요합니다');
  for (const c of circuits) {
    if (!/^[a-z][a-z0-9-]{0,20}$/.test(c.id)) errors.push(`회로 ${c.id}: ID 형식 오류`);
    if (!new RegExp(`^[0-9]{${CODE_LENGTH}}$`).test(c.code)) errors.push(`회로 ${c.id}: 인증 코드는 숫자 ${CODE_LENGTH}자리여야 합니다`);
    if (![c.label, c.title, c.description].every((t) => t?.trim()) || !c.clues?.length || c.clues.some((t) => !t.trim())) errors.push(`회로 ${c.id}: 글자·제목·설명·문제 문장이 필요합니다`);
    if (!c.hints?.length || c.hints.length > MAX_DUO_HINTS || c.hints.some((h) => !h.trim())) errors.push(`회로 ${c.id}: 추가 힌트는 1–${MAX_DUO_HINTS}개여야 합니다`);
    if (c.encoded) {
      const decoded = c.encoded.map(binaryToDecimal);
      if (decoded.some((n) => Number.isNaN(n))) errors.push(`회로 ${c.id}: 2진수 문제에 0·1이 아닌 글자가 있습니다`);
      else if (decoded.join('') !== c.code) errors.push(`회로 ${c.id}: 2진수를 10진수로 바꿔 이은 값이 인증 코드와 다릅니다`);
    }
    // 공개 문장에 인증 코드가 그대로 있으면 안 된다 (숫자만 모아 비교)
    const publicDigits = [c.description, ...c.clues, ...(c.encoded ?? [])].join(' ').replace(/[^0-9]/g, '');
    if (publicDigits.includes(c.code)) errors.push(`회로 ${c.id}: 공개 문장에 인증 코드가 들어 있습니다`);
    if (c.encoded && c.clues.join('').includes(c.encoded.map(binaryToDecimal).join(''))) errors.push(`회로 ${c.id}: 공개 문장에 10진수 답이 들어 있습니다`);
  }
  // 매트릭스: 5 × 5, 노드 4 + 4, 겹치지 않음, 입력→출력으로 이어짐, A가 B보다 앞
  const g = room.grid;
  if (!g || g.size !== GRID_SIZE) errors.push(`매트릭스는 ${GRID_SIZE} × ${GRID_SIZE}여야 합니다`);
  else {
    const inGrid = (c: Cell) => Array.isArray(c) && Number.isInteger(c[0]) && Number.isInteger(c[1]) && c[0] >= 0 && c[1] >= 0 && c[0] < g.size && c[1] < g.size;
    const nodes = circuits.flatMap((c) => c.nodes ?? []);
    for (const c of circuits) if ((c.nodes ?? []).length !== NODES_PER_CIRCUIT) errors.push(`회로 ${c.id}: 보안 노드는 ${NODES_PER_CIRCUIT}개여야 합니다`);
    const special = [g.input, g.output, ...g.disabled, ...nodes];
    if (!special.every(inGrid) || !g.route.every(inGrid)) errors.push('매트릭스 밖의 칸이 있습니다');
    if (new Set(special.map(cellKey)).size !== special.length) errors.push('입력·출력·끊긴 칸·노드가 겹칩니다');
    const route = g.route;
    if (!route.length || !sameCell(route[0]!, g.input) || !sameCell(route.at(-1)!, g.output)) errors.push('회로 길은 입력에서 시작해 출력에서 끝나야 합니다');
    if (new Set(route.map(cellKey)).size !== route.length) errors.push('회로 길이 같은 칸을 두 번 지납니다');
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1]!, route[i]!];
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) errors.push(`회로 길 ${i}번째 칸이 앞 칸과 이웃하지 않습니다`);
    }
    if (route.some((c) => g.disabled.some((d) => sameCell(c, d)))) errors.push('회로 길이 끊긴 칸을 지납니다');
    const at = (c: Cell) => route.findIndex((r) => sameCell(r, c));
    if (nodes.some((n) => at(n) < 0)) errors.push('모든 노드가 회로 길 위에 있어야 합니다');
    else if (circuits.length === 2 && Math.max(...circuits[0]!.nodes.map(at)) > Math.min(...circuits[1]!.nodes.map(at))) errors.push('회로 길에서 A 노드가 모두 B 노드보다 앞에 있어야 합니다');
  }
  const cost = duoHintCost(room);
  if (!Number.isInteger(cost) || cost <= 0) errors.push('힌트 기부 점수는 1 이상의 정수여야 합니다');
  const inv = room.invitation;
  if (![inv?.title, inv?.message, inv?.call].every((t) => t?.trim())) errors.push('초대장 문구가 비어 있습니다');
  if (room.hintCost === undefined) warnings.push(`힌트 기부 점수가 설정되지 않아 잠정 기본값 ${DEFAULT_DUO_HINT_COST}점을 씁니다`);
  return { errors, warnings };
}

export const isFinalRoomFinal = (room: FinalRoom) => validateFinalRoom(room).errors.length === 0;

// ───────────────────────── 퍼즐 생성 ─────────────────────────

/** 회로마다 퍼즐 하나 (장치 조작으로만 풀림, 퍼즐 자체 힌트 없음 — 추가 힌트는 점수 기부 ESCAPE_DUO_HINT) */
export function buildFinalPuzzles(room: FinalRoom): EscapePuzzle[] {
  const ids = finalPuzzleIds(room);
  return room.circuits.map((c, i): EscapePuzzle => ({
    id: ids.circuit(c.id), chapterId: room.chapterId, type: c.encoded ? 'code' : 'deduction', title: c.title, prompt: c.clues.join('\n'),
    evidenceIds: i === room.circuits.length - 1 ? [...(room.evidenceIds ?? [])] : [],
    ...(i > 0 ? { requiresPuzzleIds: [ids.circuit(room.circuits[i - 1]!.id)] } : {}),
    acceptedAnswers: [c.code], hints: [],
    solutionPath: c.encoded ? ['2진수 두 개를 10진수로 바꾸기', '순서대로 이어 네 자리 목적지 코드 만들기'] : ['조건을 하나씩 대입해 네 자리 복구 코드 찾기'],
    major: false,
  }));
}

// ───────────────────────── 진행 ─────────────────────────

export function initialFinalState(room: FinalRoom): FinalRoomState {
  return {
    restored: Object.fromEntries(room.circuits.map((c) => [c.id, false])),
    wrong: Object.fromEntries(room.circuits.map((c) => [c.id, 0])),
    tries: 0,
    last: null,
    solved: false,
  };
}

/** 저장된 상태 (예전 밸브 방식 상태처럼 모양이 다르면 처음 상태로 본다) */
export function finalStateOf(room: FinalRoom, es: EscapeState): FinalRoomState {
  const s = es.mech?.[room.id] as Partial<FinalRoomState> | undefined;
  return s && typeof s.restored === 'object' && s.restored !== null && typeof s.tries === 'number' ? (s as FinalRoomState) : initialFinalState(room);
}

/** 지금 인증할 회로 (앞 회로가 모두 복구된 첫 미복구 회로). 모두 복구되면 null */
export function activeCircuitOf(room: FinalRoom, s: FinalRoomState): FinalCircuit | null {
  return room.circuits.find((c) => !s.restored[c.id]) ?? null;
}

export type FinalResult = { ok: true; next: FinalRoomState; solves: string[] } | { ok: false; error: string };

/**
 * 인증 검증 + 다음 상태 (순수 함수). 완료 뒤·복구된 회로 재인증·순서 건너뛰기는 거부 (중복 진행 방지).
 * 틀린 코드는 "틀림"만 기록하고 그 밖의 상태는 그대로 (점수·복구된 회로·지금 단계 유지).
 */
export function reduceFinal(room: FinalRoom, s: FinalRoomState, action: FinalAction): FinalResult {
  const fail = (error: string): FinalResult => ({ ok: false, error });
  if (!action || typeof action !== 'object' || action.kind !== 'auth') return fail('잘못된 조작입니다.');
  if (s.solved) return fail('ROOM 3은 이미 완료되었습니다.');
  const circuit = room.circuits.find((c) => c.id === action.circuit);
  if (!circuit) return fail('없는 보안 회로입니다.');
  if (s.restored[circuit.id]) return fail('이미 복구된 보안 회로입니다.');
  if (activeCircuitOf(room, s)?.id !== circuit.id) return fail('앞 보안 회로를 먼저 복구해 주세요.');
  if (typeof action.code !== 'string' || !new RegExp(`^[0-9]{${CODE_LENGTH}}$`).test(action.code)) return fail(`숫자 ${CODE_LENGTH}자리를 입력해 주세요.`);
  const n = s.tries + 1;
  if (action.code !== circuit.code) {
    return { ok: true, solves: [], next: { ...s, tries: n, wrong: { ...s.wrong, [circuit.id]: (s.wrong[circuit.id] ?? 0) + 1 }, last: { circuit: circuit.id, ok: false, n } } };
  }
  const restored = { ...s.restored, [circuit.id]: true };
  const solved = room.circuits.every((c) => restored[c.id]);
  return { ok: true, solves: [finalPuzzleIds(room).circuit(circuit.id)], next: { ...s, tries: n, restored, last: { circuit: circuit.id, ok: true, n }, solved } };
}

/**
 * 추가 힌트(점수 기부) 규칙 검사 — 방·회로·순서·두 사람 형식만. 참가자 등록·입장·잔여 점수는 엔진이 확인한다.
 * @returns 거부 이유, 통과하면 null
 */
export function duoHintError(room: FinalRoom, s: FinalRoomState, es: Pick<EscapeState, 'duoHints'>, cmd: { circuit: unknown; hintNo: unknown; participantIds: unknown }): string | null {
  if (s.solved) return 'ROOM 3은 이미 완료되었습니다.';
  const circuit = room.circuits.find((c) => c.id === cmd.circuit);
  if (!circuit) return '없는 보안 회로입니다.';
  if (s.restored[circuit.id]) return '이미 복구된 회로에는 힌트를 살 수 없습니다.';
  if (activeCircuitOf(room, s)?.id !== circuit.id) return '아직 열리지 않은 회로입니다.';
  const bought = purchasedHintCount(room, circuit.id, es);
  if (!Number.isInteger(cmd.hintNo) || (cmd.hintNo as number) < 1 || (cmd.hintNo as number) > circuit.hints.length) return '없는 힌트 번호입니다.';
  if ((cmd.hintNo as number) <= bought) return '이미 공개된 힌트입니다. 다시 차감하지 않습니다.';
  if (cmd.hintNo !== bought + 1) return '힌트는 순서대로 공개합니다.';
  const ids = cmd.participantIds;
  if (!Array.isArray(ids) || ids.length !== DUO_CONTRIBUTORS || ids.some((id) => typeof id !== 'string' || !id)) return `점수를 기부할 참가자 ${DUO_CONTRIBUTORS}명을 골라 주세요.`;
  if (new Set(ids).size !== ids.length) return '서로 다른 참가자 두 명을 골라 주세요.';
  return null;
}

/** 회로에서 이미 산 추가 힌트 수 (1번부터 이어진 수) */
export function purchasedHintCount(room: Pick<FinalRoom, 'id'>, circuitId: string, es: Pick<EscapeState, 'duoHints'>): number {
  let n = 0;
  while (es.duoHints?.[duoHintId(room, circuitId, n + 1)]) n++;
  return n;
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicFinalCircuit {
  id: string;
  label: string;
  title: string;
  subtitle: string | null;
  description: string;
  available: boolean; // 지금 인증할 수 있거나 이미 복구됨
  active: boolean; // 지금 인증 차례
  restored: boolean;
  wrongCount: number; // 틀린 인증 횟수 (어느 자리가 틀렸는지는 없음)
  clues: string[] | null; // 열린 뒤에만
  encoded: string[] | null; // 열린 뒤에만 (2진수 숫자)
  nodes: Cell[];
  hints: { no: number; text: string | null; by: string[] | null; cost: number | null }[]; // 산 힌트만 문구·기부자
}

/**
 * ROOM 3 화면 단계 (승인 v4 시안 3장과 짝):
 * - waiting: 챕터 3 장애물 단계 = 도착·미션 안내 (운영자 시작 대기). 운영자의 기존 「다음 단계」(ESCAPE_ADVANCE)가 시작.
 * - active: 조사 단계, 회로 인증 중
 * - restored: 두 회로 복구 완료
 */
export type FinalRoomPhase = 'waiting' | 'active' | 'restored';

export interface PublicFinalRoom {
  phase: FinalRoomPhase;
  id: string;
  title: string;
  story: string;
  circuits: PublicFinalCircuit[];
  grid: FinalGrid;
  last: FinalRoomState['last'];
  solved: boolean;
  /** 두 회로가 모두 복구된 서버 기록 시각 (수리 완료 → 자동 출발 → 종착역 연출 기준). 해결 전·예전 상태는 null */
  solvedAt: number | null;
  restoredText: string | null; // 복구 뒤에만
  invitation: FinalRoom['invitation'] | null; // 복구 뒤에만
  hintCost: number;
}

/**
 * 공개 상태. waiting=true(장애물 단계)면 아직 시작 전이라 회로는 모두 잠김으로 보이고 문제·2진수·힌트 문구도 숨긴다.
 * 정답 코드는 어느 단계에서도 넣지 않는다.
 */
export function toPublicFinalRoom(room: FinalRoom, es: EscapeState, opts: { waiting?: boolean } = {}): PublicFinalRoom {
  const s = finalStateOf(room, es);
  const waiting = !!opts.waiting && !s.solved;
  const active = waiting ? null : activeCircuitOf(room, s);
  return {
    phase: waiting ? 'waiting' : s.solved ? 'restored' : 'active',
    id: room.id,
    title: room.title,
    story: room.story,
    circuits: room.circuits.map((c) => {
      const available = !!s.restored[c.id] || active?.id === c.id;
      return {
        id: c.id, label: c.label, title: c.title, subtitle: c.subtitle ?? null, description: c.description,
        available, active: active?.id === c.id, restored: !!s.restored[c.id], wrongCount: s.wrong[c.id] ?? 0,
        clues: available ? [...c.clues] : null,
        encoded: available && c.encoded ? [...c.encoded] : null,
        nodes: c.nodes.map((n) => [n[0], n[1]] as const),
        hints: c.hints.map((text, k) => {
          const rec = waiting ? undefined : es.duoHints?.[duoHintId(room, c.id, k + 1)];
          return { no: k + 1, text: rec ? text : null, by: rec ? [...rec.by] : null, cost: rec?.cost ?? null };
        }),
      };
    }),
    grid: { size: room.grid.size, input: room.grid.input, output: room.grid.output, disabled: [...room.grid.disabled], route: [...room.grid.route] },
    last: waiting ? null : s.last,
    solved: s.solved,
    solvedAt: s.solved ? es.mechSolvedAt?.[room.id] ?? null : null,
    restoredText: s.solved ? room.restoredText : null,
    invitation: s.solved ? room.invitation : null,
    hintCost: duoHintCost(room),
  };
}

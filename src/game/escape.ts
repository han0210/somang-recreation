/**
 * Stage 3 "사라진 종착역" 규칙 모듈 (순수 로직).
 *
 * - validateEscapeScript: 대본 검증 (참조·챕터 간 단서 의존·흐름 순서·힌트 수·출처)
 * - validateEscapeCommand / applyEscapeEvent: 엔진(engine.ts)이 Stage 3 명령을 처리할 때 호출
 * - toPublicEscape: 공개 화면용 상태 (정답·풀이·미공개 힌트·이후 챕터 정보 제외)
 *
 * Stage 3는 협동 스테이지라 EXP를 다루지 않는다. 오답·힌트 사용에 패널티나 실패 상태가 없다.
 */
import type {
  EscapeCommand, EscapeEventBody, EscapePuzzle, EscapeScript, EscapeState, EscapeStep, EvidenceOrigin,
  PuzzleType, EscapeStepKind,
} from './escapeTypes';
import {
  buildPhotoRoomPuzzles, isPhotoRoomFinal, photoRoomCommandError, type PhotoRoom, type PublicPhotoRoom, toPublicPhotoRoom, validatePhotoRoom, photoRoomScoring, roomHintId,
} from './photoRoom';
import {
  type SeasonsAction, buildSeasonsPuzzles, isSeasonsRoomFinal, type PublicSeasonsRoom, reduceSeasons, type SeasonsRoom, seasonsStateOf,
  toPublicSeasonsRoom, validateSeasonsRoom,
} from './seasonsRoom';
import {
  buildFinalPuzzles, duoHintCost, duoHintError, type FinalAction, type FinalRoom, isFinalRoomFinal, type PublicFinalRoom, reduceFinal, finalStateOf,
  toPublicFinalRoom, validateFinalRoom,
} from './finalRoom';

// ───────────────────────── 정답 비교 ─────────────────────────

/** 정답 비교용 정규화: 유니코드 정규화, 대문자화, 공백·구분 기호 제거 */
export function normalizeAnswer(answer: string): string {
  return answer.normalize('NFC').toUpperCase().replace(/[\s\-_.,·:;/|>→~]+/g, '');
}

export function isCorrectAnswer(puzzle: EscapePuzzle, answer: string): boolean {
  const given = normalizeAnswer(answer);
  return given.length > 0 && puzzle.acceptedAnswers.some((a) => normalizeAnswer(a) === given);
}

// ───────────────────────── 대본 검증 ─────────────────────────

/** 챕터별 디자인 목표 (단서 수, 주요 퍼즐 추론 단계). 벗어나면 경고만 한다 */
const TARGETS: Record<1 | 2 | 3, { clues: [number, number]; steps: [number, number] }> = {
  1: { clues: [3, 4], steps: [1, 2] },
  2: { clues: [5, 6], steps: [3, 4] },
  3: { clues: [7, 9], steps: [5, Number.POSITIVE_INFINITY] },
};

export interface ScriptReport {
  errors: string[];
  warnings: string[];
}

/**
 * 대본을 검사한다. errors가 하나라도 있으면 사용할 수 없는 대본이다.
 * 검사 항목은 FUNCTIONS.md FR-044 참고.
 */
export function validateEscapeScript(script: EscapeScript): ScriptReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1) ID 중복
  const dupCheck = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`중복 ID: ${kind} ${id}`);
      seen.add(id);
    }
  };
  dupCheck('단계', script.steps.map((s) => s.id));
  dupCheck('챕터', script.chapters.map((c) => c.id));
  dupCheck('물건', script.objects.map((o) => o.id));
  dupCheck('단서', script.evidence.map((e) => e.id));
  dupCheck('퍼즐', script.puzzles.map((p) => p.id));

  // 2) 챕터: 순서 1·2·3 정확히 3개
  const orders = script.chapters.map((c) => c.order).sort();
  if (orders.join() !== '1,2,3') errors.push('챕터는 순서 1·2·3으로 정확히 3개여야 합니다.');
  const chapterOrder = new Map(script.chapters.map((c) => [c.id, c.order] as const));
  const evidenceById = new Map(script.evidence.map((e) => [e.id, e] as const));
  const puzzleById = new Map(script.puzzles.map((p) => [p.id, p] as const));
  const objectById = new Map(script.objects.map((o) => [o.id, o] as const));

  // 3) 물건·단서 참조
  for (const o of script.objects) {
    if (!chapterOrder.has(o.chapterId)) errors.push(`물건 ${o.id}: 없는 챕터 ${o.chapterId}`);
    for (const eid of o.evidenceIds) {
      const ev = evidenceById.get(eid);
      if (!ev) errors.push(`물건 ${o.id}: 없는 단서 ${eid}`);
      else if (ev.objectId !== o.id || ev.chapterId !== o.chapterId) errors.push(`물건 ${o.id}: 단서 ${eid}의 물건·챕터가 일치하지 않습니다`);
    }
  }
  for (const e of script.evidence) {
    if (!chapterOrder.has(e.chapterId)) errors.push(`단서 ${e.id}: 없는 챕터 ${e.chapterId}`);
    if (e.objectId !== undefined && !objectById.get(e.objectId)?.evidenceIds.includes(e.id)) {
      errors.push(`단서 ${e.id}: 물건 ${e.objectId}에 연결되어 있지 않습니다`);
    }
    if (e.origin === 'verified' && !e.sourceRef?.trim()) errors.push(`단서 ${e.id}: verified 단서는 출처(sourceRef)가 필요합니다`);
  }

  // 4) 퍼즐
  for (const p of script.puzzles) {
    const order = chapterOrder.get(p.chapterId);
    if (order === undefined) { errors.push(`퍼즐 ${p.id}: 없는 챕터 ${p.chapterId}`); continue; }
    for (const eid of p.evidenceIds) {
      const ev = evidenceById.get(eid);
      if (!ev) errors.push(`퍼즐 ${p.id}: 없는 단서 ${eid}`);
      else if ((chapterOrder.get(ev.chapterId) ?? 99) > order) errors.push(`퍼즐 ${p.id}: 이후 챕터의 단서 ${eid}를 사용합니다`);
    }
    for (const rid of p.requiresPuzzleIds ?? []) {
      const req = puzzleById.get(rid);
      if (!req) errors.push(`퍼즐 ${p.id}: 없는 선행 퍼즐 ${rid}`);
      else if ((chapterOrder.get(req.chapterId) ?? 99) > order) errors.push(`퍼즐 ${p.id}: 선행 퍼즐 ${rid}이(가) 이후 챕터에 있습니다`);
    }
    if (!p.acceptedAnswers.some((a) => normalizeAnswer(a).length > 0)) errors.push(`퍼즐 ${p.id}: 정답이 없습니다`);
    if (p.solutionPath.length === 0) errors.push(`퍼즐 ${p.id}: 풀이 경로가 없습니다`);
    const minHints = p.major === false ? 1 : 3;
    // ROOM 3 회로 퍼즐: 힌트는 퍼즐이 아니라 방 설정의 추가 힌트(두 사람 점수 기부)로만 공개 → 개수는 validateFinalRoom이 검사
    const duoHinted = (script.finalRooms ?? []).some((r) => buildFinalPuzzles(r).some((q) => q.id === p.id));
    if (!duoHinted && p.hints.length < minHints) errors.push(`퍼즐 ${p.id}: ${p.major === false ? '힌트가 1개 이상' : '주요 퍼즐은 힌트가 3개 이상'} 필요합니다`);
  }
  for (const c of script.chapters) {
    if (!script.puzzles.some((p) => p.chapterId === c.id && p.required !== false)) errors.push(`챕터 ${c.order}: 필수 퍼즐이 없습니다`);
  }

  // 5) 챕터 간 단서 의존: 챕터2는 챕터1 단서, 챕터3은 챕터1·2 단서를 사용
  const usedOrders = (chapter: number) => new Set(
    script.puzzles
      .filter((p) => chapterOrder.get(p.chapterId) === chapter)
      .flatMap((p) => p.evidenceIds)
      .map((eid) => chapterOrder.get(evidenceById.get(eid)?.chapterId ?? '')),
  );
  // 2026-11-10: 사용자가 직접 설계·승인한 ROOM 1~3은 이전 챕터 "단서"를 쓰지 않는다 (ROOM 3은 ROOM 2 비밀번호를 번호로 재사용).
  // 최신 사용자 결정이 FR-044 문서 규칙보다 우선하므로(CLAUDE.md §3) 거부 대신 경고로 남긴다.
  if (!usedOrders(2).has(1)) warnings.push('챕터 2 퍼즐이 챕터 1 단서를 하나도 사용하지 않습니다');
  const ch3 = usedOrders(3);
  if (!ch3.has(1)) warnings.push('챕터 3 퍼즐이 챕터 1 단서를 사용하지 않습니다');
  if (!ch3.has(2)) warnings.push('챕터 3 퍼즐이 챕터 2 단서를 사용하지 않습니다');

  // 6) 흐름 순서
  errors.push(...validateFlow(script));

  // 6-1) 사진 추리 방: 방 설정 검사 + 방 퍼즐이 대본에 그대로 들어 있는지
  for (const room of script.photoRooms ?? []) {
    if (!chapterOrder.has(room.chapterId)) errors.push(`사진 방 ${room.id}: 없는 챕터 ${room.chapterId}`);
    const r = validatePhotoRoom(room);
    errors.push(...r.errors.map((e) => `사진 방 ${room.id}: ${e}`));
    warnings.push(...r.warnings.map((w) => `사진 방 ${room.id}: ${w}`));
    warnings.push(...r.pending.map((w) => `사진 방 ${room.id} [확인 필요]: ${w}`));
    for (const p of buildPhotoRoomPuzzles(room)) {
      const inScript = puzzleById.get(p.id);
      if (!inScript) errors.push(`사진 방 ${room.id}: 퍼즐 ${p.id}이(가) 대본에 없습니다`);
      else if (JSON.stringify(inScript) !== JSON.stringify(p)) errors.push(`사진 방 ${room.id}: 퍼즐 ${p.id}이(가) 방 설정과 다릅니다 (withPhotoRoom으로 다시 만들어 주세요)`);
    }
  }
  // 6-2) 장치 방 (ROOM 2 사계절의 봉인 등)
  for (const room of script.seasonsRooms ?? []) {
    if (!chapterOrder.has(room.chapterId)) errors.push(`장치 방 ${room.id}: 없는 챕터 ${room.chapterId}`);
    const r = validateSeasonsRoom(room);
    errors.push(...r.errors.map((e) => `장치 방 ${room.id}: ${e}`));
    warnings.push(...r.warnings.map((w) => `장치 방 ${room.id}: ${w}`));
    warnings.push(...r.pending.map((w) => `장치 방 ${room.id} [확인 필요]: ${w}`));
    for (const p of buildSeasonsPuzzles(room)) {
      const inScript = puzzleById.get(p.id);
      if (!inScript) errors.push(`장치 방 ${room.id}: 퍼즐 ${p.id}이(가) 대본에 없습니다`);
      else if (JSON.stringify(inScript) !== JSON.stringify(p)) errors.push(`장치 방 ${room.id}: 퍼즐 ${p.id}이(가) 방 설정과 다릅니다 (withSeasonsRoom으로 다시 만들어 주세요)`);
    }
  }
  // 6-3) 마지막 방 (ROOM 3 마지막 약속)
  for (const room of script.finalRooms ?? []) {
    if (!chapterOrder.has(room.chapterId)) errors.push(`마지막 방 ${room.id}: 없는 챕터 ${room.chapterId}`);
    const r = validateFinalRoom(room);
    errors.push(...r.errors.map((e) => `마지막 방 ${room.id}: ${e}`));
    warnings.push(...r.warnings.map((w) => `마지막 방 ${room.id}: ${w}`));
    for (const p of buildFinalPuzzles(room)) {
      const inScript = puzzleById.get(p.id);
      if (!inScript) errors.push(`마지막 방 ${room.id}: 퍼즐 ${p.id}이(가) 대본에 없습니다`);
      else if (JSON.stringify(inScript) !== JSON.stringify(p)) errors.push(`마지막 방 ${room.id}: 퍼즐 ${p.id}이(가) 방 설정과 다릅니다 (withFinalRoom으로 다시 만들어 주세요)`);
    }
  }

  // 7) 디자인 목표 (경고)
  for (const c of script.chapters) {
    const t = TARGETS[c.order];
    if (!t) continue;
    const own = script.evidence.filter((e) => e.chapterId === c.id).map((e) => e.id);
    const refs = c.order === 3 ? script.puzzles.filter((p) => p.chapterId === c.id).flatMap((p) => p.evidenceIds) : [];
    const clues = new Set([...own, ...refs]).size;
    if (clues < t.clues[0] || clues > t.clues[1]) warnings.push(`챕터 ${c.order}: 단서 ${clues}개 (목표 ${t.clues[0]}~${t.clues[1]})`);
    const majors = script.puzzles.filter((p) => p.chapterId === c.id && p.major !== false && p.required !== false);
    const steps = Math.max(0, ...majors.map((p) => p.solutionPath.length));
    if (steps < t.steps[0] || steps > t.steps[1]) {
      const max = Number.isFinite(t.steps[1]) ? `${t.steps[1]}` : '';
      warnings.push(`챕터 ${c.order}: 주요 퍼즐 추론 ${steps}단계 (목표 ${t.steps[0]}~${max})`);
    }
  }
  return { errors, warnings };
}

/** 흐름 검사: 첫 단계 이동, 챕터마다 장애물→조사(→해결), 챕터 사이 이동, 마지막 엔딩 */
function validateFlow(script: EscapeScript): string[] {
  const errors: string[] = [];
  const steps = script.steps;
  const chapterIds = new Set(script.chapters.map((c) => c.id));
  if (steps[0]?.kind !== 'travel') errors.push('흐름: 첫 단계는 열차 이동이어야 합니다');
  if (steps.at(-1)?.kind !== 'ending') errors.push('흐름: 마지막 단계는 엔딩이어야 합니다');
  if (steps.filter((s) => s.kind === 'ending').length > 1) errors.push('흐름: 엔딩 단계는 하나여야 합니다');
  for (const s of steps) {
    const needsChapter = s.kind === 'obstacle' || s.kind === 'investigation' || s.kind === 'resolution';
    if (needsChapter && (!s.chapterId || !chapterIds.has(s.chapterId))) errors.push(`흐름: 단계 ${s.id}에 올바른 챕터가 필요합니다`);
  }
  const indexOf = (kind: EscapeStepKind, chapterId: string) =>
    steps.flatMap((s, i) => (s.kind === kind && s.chapterId === chapterId ? [i] : []));

  let prevEnd = -1; // 이전 챕터의 마지막 단계 위치
  for (const c of [...script.chapters].sort((a, b) => a.order - b.order)) {
    const obs = indexOf('obstacle', c.id);
    const inv = indexOf('investigation', c.id);
    const res = indexOf('resolution', c.id);
    if (obs.length !== 1 || inv.length !== 1 || res.length > 1) {
      errors.push(`흐름: 챕터 ${c.order}에는 장애물·조사 단계가 하나씩 필요합니다`);
      continue;
    }
    const [o, v] = [obs[0]!, inv[0]!];
    if (o > v) errors.push(`흐름: 챕터 ${c.order}의 장애물이 조사보다 먼저 와야 합니다`);
    if (res[0] !== undefined && res[0] < v) errors.push(`흐름: 챕터 ${c.order}의 해결 단계는 조사 뒤에 와야 합니다`);
    if (o < prevEnd) errors.push(`흐름: 챕터 ${c.order}가 이전 챕터보다 먼저 나옵니다`);
    const hasTravel = steps.slice(prevEnd + 1, o).some((s) => s.kind === 'travel');
    if (!hasTravel) errors.push(`흐름: 챕터 ${c.order} 장애물 앞에 이동 단계가 필요합니다`);
    prevEnd = Math.max(v, res[0] ?? v);
  }
  const ending = steps.findIndex((s) => s.kind === 'ending');
  if (ending !== -1 && ending < prevEnd) errors.push('흐름: 엔딩은 마지막 챕터 뒤에 와야 합니다');
  return errors;
}

/** 오류가 없고 임시(placeholder) 단서·미확인 사진 방이 하나도 없을 때만 최종 대본 */
export function isScriptFinal(script: EscapeScript): boolean {
  return validateEscapeScript(script).errors.length === 0 && !script.evidence.some((e) => e.origin === 'placeholder')
    && (script.photoRooms ?? []).every(isPhotoRoomFinal) && (script.seasonsRooms ?? []).every(isSeasonsRoomFinal)
    && (script.finalRooms ?? []).every(isFinalRoomFinal);
}

/** 대본의 해당 챕터 퍼즐을 장치 방 퍼즐로 바꾸고 방 설정을 붙인다 */
export function withSeasonsRoom(script: EscapeScript, room: SeasonsRoom): EscapeScript {
  return {
    ...script,
    puzzles: [...script.puzzles.filter((p) => p.chapterId !== room.chapterId), ...buildSeasonsPuzzles(room)],
    seasonsRooms: [...(script.seasonsRooms ?? []).filter((r) => r.id !== room.id), room],
  };
}

/** 대본의 해당 챕터 퍼즐을 마지막 방 퍼즐로 바꾸고 방 설정을 붙인다 */
export function withFinalRoom(script: EscapeScript, room: FinalRoom): EscapeScript {
  return {
    ...script,
    puzzles: [...script.puzzles.filter((p) => p.chapterId !== room.chapterId), ...buildFinalPuzzles(room)],
    finalRooms: [...(script.finalRooms ?? []).filter((r) => r.id !== room.id), room],
  };
}

/** 단체 사진 카운트다운 기본값 */
export const DEFAULT_PHOTO_COUNTDOWN_MS = 5000;

/** 장치로만 풀리는 퍼즐인가 (답 제출·정답 공개 명령 거부) */
const isMechPuzzle = (script: EscapeScript, puzzleId: string) =>
  (script.seasonsRooms ?? []).some((r) => buildSeasonsPuzzles(r).some((p) => p.id === puzzleId))
  || (script.finalRooms ?? []).some((r) => buildFinalPuzzles(r).some((p) => p.id === puzzleId));

/** 대본의 해당 챕터 퍼즐을 사진 방 퍼즐로 바꾸고 방 설정을 붙인다 */
export function withPhotoRoom(script: EscapeScript, room: PhotoRoom): EscapeScript {
  return {
    ...script,
    puzzles: [...script.puzzles.filter((p) => p.chapterId !== room.chapterId), ...buildPhotoRoomPuzzles(room)],
    photoRooms: [...(script.photoRooms ?? []).filter((r) => r.id !== room.id), room],
  };
}

const roomOfPuzzle = (script: EscapeScript, puzzleId: string) =>
  (script.photoRooms ?? []).find((r) => buildPhotoRoomPuzzles(r).some((p) => p.id === puzzleId)) ?? null;

/**
 * 정답자에게 줄 EXP (FINAL STAGE 개인 EXP, 2026-11-10). 사진 방의 가면·비밀번호 퍼즐만 점수가 있고, 그 외는 null.
 */
export function escapeAnswerReward(script: EscapeScript, puzzleId: string): number | null {
  const room = roomOfPuzzle(script, puzzleId);
  if (!room) return null;
  const s = photoRoomScoring(room);
  if (puzzleId === `${room.id}-password`) return s.password;
  if (room.masks.some((m) => `${room.id}-mask-${m.no}` === puzzleId)) return s.maskCorrect;
  return null;
}

// ───────────────────────── 진행 규칙 ─────────────────────────

export function createEscapeState(): EscapeState {
  return {
    stepIndex: 0, investigatedObjectIds: [], evidenceIds: [], hintLevels: {},
    attempts: [], solvedPuzzleIds: [], revealedSolutionIds: [], activePuzzleId: null,
  };
}

const isUnlocked = (p: EscapePuzzle, es: EscapeState) =>
  (p.requiresPuzzleIds ?? []).every((id) => es.solvedPuzzleIds.includes(id));

const chapterSolved = (script: EscapeScript, es: EscapeState, chapterId: string | undefined) =>
  script.puzzles
    .filter((p) => p.chapterId === chapterId && p.required !== false)
    .every((p) => es.solvedPuzzleIds.includes(p.id));

const MAX_ANSWER_LENGTH = 100;

type EscapeValidation = { ok: true; body: EscapeEventBody } | { ok: false; error: string };

/**
 * Stage 3 명령 검증. 호출 전에 엔진이 "게임 진행 중 + 현재 스테이지가 escape"인지 확인한다.
 */
export function validateEscapeCommand(es: EscapeState, cmd: EscapeCommand, script: EscapeScript): EscapeValidation {
  const fail = (error: string): EscapeValidation => ({ ok: false, error });
  const step: EscapeStep | undefined = script.steps[es.stepIndex];
  if (!step) return fail('Stage 3 단계 정보가 없습니다.');
  const investigating = (chapterId: string) => step.kind === 'investigation' && step.chapterId === chapterId;
  /** 현재 조사 중인 챕터의, 잠금이 풀린 퍼즐만 다룰 수 있다 */
  const usablePuzzle = (id: string): EscapePuzzle | string => {
    const p = script.puzzles.find((x) => x.id === id);
    if (!p) return '없는 퍼즐입니다.';
    if (!investigating(p.chapterId)) return '지금 조사 중인 챕터의 퍼즐이 아닙니다.';
    if (!isUnlocked(p, es)) return '먼저 풀어야 하는 퍼즐이 있습니다.';
    return p;
  };

  switch (cmd.type) {
    case 'ESCAPE_ADVANCE': {
      if (es.stepIndex + 1 >= script.steps.length) return fail('마지막 단계입니다. 게임 종료를 눌러 주세요.');
      if (cmd.toStep !== es.stepIndex + 1) return fail(`다음 단계(${es.stepIndex + 2}단계)만 진행할 수 있습니다.`);
      if (step.kind === 'investigation' && !chapterSolved(script, es, step.chapterId)) {
        return fail('아직 장애물이 해결되지 않았습니다. 필수 퍼즐을 먼저 풀어 주세요.');
      }
      const target = script.steps[cmd.toStep]!;
      if (target.kind === 'ending' && !script.chapters.every((c) => chapterSolved(script, es, c.id))) {
        return fail('모든 챕터를 해결해야 엔딩으로 갈 수 있습니다.');
      }
      return { ok: true, body: { type: cmd.type, toStep: cmd.toStep } };
    }
    case 'ESCAPE_INVESTIGATE': {
      const obj = script.objects.find((o) => o.id === cmd.objectId);
      if (!obj) return fail('없는 물건입니다.');
      if (!investigating(obj.chapterId)) return fail('지금 조사할 수 있는 물건이 아닙니다.');
      if (es.investigatedObjectIds.includes(obj.id)) return fail('이미 조사한 물건입니다.');
      const evidenceIds = obj.evidenceIds.filter((id) => !es.evidenceIds.includes(id));
      return { ok: true, body: { type: cmd.type, objectId: obj.id, evidenceIds } };
    }
    case 'ESCAPE_REVEAL_EVIDENCE': {
      const ev = script.evidence.find((e) => e.id === cmd.evidenceId);
      if (!ev) return fail('없는 단서입니다.');
      const inChapter = step.chapterId === ev.chapterId && (step.kind === 'investigation' || step.kind === 'resolution');
      if (!inChapter) return fail('지금 공개할 수 있는 단서가 아닙니다.');
      if (es.evidenceIds.includes(ev.id)) return fail('이미 공개된 단서입니다.');
      return { ok: true, body: { type: cmd.type, evidenceId: ev.id } };
    }
    case 'ESCAPE_SELECT_PUZZLE': {
      const p = usablePuzzle(cmd.puzzleId);
      if (typeof p === 'string') return fail(p);
      if (es.activePuzzleId === p.id) return fail('이미 화면에 띄운 퍼즐입니다.');
      return { ok: true, body: { type: cmd.type, puzzleId: p.id } };
    }
    case 'ESCAPE_REVEAL_HINT': {
      const p = usablePuzzle(cmd.puzzleId);
      if (typeof p === 'string') return fail(p);
      if (es.solvedPuzzleIds.includes(p.id)) return fail('이미 해결된 퍼즐입니다.');
      const next = (es.hintLevels[p.id] ?? 0) + 1;
      if (next > p.hints.length) return fail('더 공개할 힌트가 없습니다.');
      if (cmd.level !== next) return fail(`다음 힌트는 ${next}단계입니다.`);
      return { ok: true, body: { type: cmd.type, puzzleId: p.id, level: next } };
    }
    case 'ESCAPE_SUBMIT_ANSWER': {
      const p = usablePuzzle(cmd.puzzleId);
      if (typeof p === 'string') return fail(p);
      if (es.solvedPuzzleIds.includes(p.id)) return fail('이미 해결된 퍼즐입니다.');
      if (isMechPuzzle(script, p.id)) return fail('이 퍼즐은 장치 조작으로만 풀 수 있습니다.');
      const answer = typeof cmd.answer === 'string' ? cmd.answer.trim() : '';
      if (!answer) return fail('답을 입력해 주세요.');
      if (answer.length > MAX_ANSWER_LENGTH) return fail('답이 너무 깁니다.');
      const room = roomOfPuzzle(script, p.id);
      const roomError = room && photoRoomCommandError(room, es, { type: cmd.type, puzzleId: p.id, answer });
      if (roomError) return fail(roomError);
      return { ok: true, body: { type: cmd.type, puzzleId: p.id, answer, correct: isCorrectAnswer(p, answer) } };
    }
    case 'ESCAPE_REVEAL_SOLUTION': {
      const p = usablePuzzle(cmd.puzzleId);
      if (typeof p === 'string') return fail(p);
      if (es.solvedPuzzleIds.includes(p.id)) return fail('이미 해결된 퍼즐입니다.');
      if (isMechPuzzle(script, p.id)) return fail('이 퍼즐은 장치 조작으로만 풀 수 있습니다.');
      const room = roomOfPuzzle(script, p.id);
      const roomError = room && photoRoomCommandError(room, es, { type: cmd.type, puzzleId: p.id });
      if (roomError) return fail(roomError);
      return { ok: true, body: { type: cmd.type, puzzleId: p.id } };
    }
    case 'ESCAPE_PHOTO': {
      if (step.kind !== 'ending') return fail('엔딩 광장에서만 단체 사진을 찍을 수 있습니다.');
      if (cmd.action === 'start') {
        if (es.photo) return fail('이미 단체 사진 중입니다.');
        return { ok: true, body: { type: cmd.type, action: 'start', countdownMs: script.photoCountdownMs ?? DEFAULT_PHOTO_COUNTDOWN_MS } };
      }
      if (cmd.action === 'resume') {
        if (!es.photo) return fail('단체 사진 중이 아닙니다.');
        return { ok: true, body: { type: cmd.type, action: 'resume' } };
      }
      return fail('잘못된 사진 조작입니다.');
    }
    case 'ESCAPE_ROOM_HINT': {
      // 방 힌트 공개 (요청자 EXP 차감은 엔진이 참가자·EXP를 확인한 뒤 함께 기록 — 한 이벤트라 일부만 적용되는 일이 없다)
      const room = (script.photoRooms ?? []).find((r) => r.id === cmd.roomId);
      if (!room) return fail('없는 방입니다.');
      if (!investigating(room.chapterId)) return fail('지금 조사 중인 방이 아닙니다.');
      if (!Number.isInteger(cmd.hintNo) || cmd.hintNo < 1 || cmd.hintNo > room.clues.length) return fail('없는 힌트 번호입니다.');
      if (es.roomHints?.[roomHintId(room, cmd.hintNo)]) return fail('이미 공개된 힌트입니다. 다시 차감하지 않습니다.');
      if (typeof cmd.participantId !== 'string' || !cmd.participantId) return fail('힌트를 요청한 참가자를 선택해 주세요.');
      return { ok: true, body: { type: cmd.type, roomId: room.id, hintNo: cmd.hintNo, participantId: cmd.participantId, cost: photoRoomScoring(room).hint } };
    }
    case 'ESCAPE_DUO_HINT': {
      // ROOM 3 추가 힌트: 두 사람 점수 기부 + 힌트 공개를 한 이벤트로 (참가자 등록·입장·잔여 점수는 엔진이 확인)
      const room = (script.finalRooms ?? []).find((r) => r.id === cmd.roomId);
      if (!room) return fail('없는 방입니다.');
      if (!investigating(room.chapterId)) return fail('지금 조사 중인 방이 아닙니다.');
      const error = duoHintError(room, finalStateOf(room, es), es, cmd);
      if (error) return fail(error);
      return { ok: true, body: { type: cmd.type, roomId: room.id, circuit: cmd.circuit, hintNo: cmd.hintNo, participantIds: [cmd.participantIds[0], cmd.participantIds[1]], cost: duoHintCost(room) } };
    }
    case 'ESCAPE_RANKING': {
      // 엔딩 광장에서만. 같은 상태로 다시 보내면 거부 (기록이 쌓이지 않게, 화면은 이미 그 상태)
      if (step.kind !== 'ending') return fail('엔딩 광장에서만 최종 순위를 표시할 수 있습니다.');
      if (typeof cmd.visible !== 'boolean') return fail('잘못된 순위 표시 요청입니다.');
      if (!!es.rankingVisible === cmd.visible) return fail(cmd.visible ? '이미 최종 순위를 표시하고 있습니다.' : '최종 순위가 이미 숨겨져 있습니다.');
      return { ok: true, body: { type: cmd.type, visible: cmd.visible } };
    }
    case 'ESCAPE_MECH': {
      const finalRoom = (script.finalRooms ?? []).find((r) => r.id === cmd.roomId);
      if (finalRoom) {
        if (!investigating(finalRoom.chapterId)) return fail('지금 조사 중인 방이 아닙니다.');
        const f = reduceFinal(finalRoom, finalStateOf(finalRoom, es), cmd.action as FinalAction);
        if (!f.ok) return fail(f.error);
        return { ok: true, body: { type: cmd.type, roomId: finalRoom.id, action: cmd.action, next: f.next, solves: f.solves } };
      }
      const room = (script.seasonsRooms ?? []).find((r) => r.id === cmd.roomId);
      if (!room) return fail('없는 장치 방입니다.');
      if (!investigating(room.chapterId)) return fail('지금 조사 중인 방이 아닙니다.');
      const r = reduceSeasons(room, seasonsStateOf(room, es), cmd.action as SeasonsAction);
      if (!r.ok) return fail(r.error);
      return { ok: true, body: { type: cmd.type, roomId: room.id, action: cmd.action, next: r.next, solves: r.solves } };
    }
  }
}

/** 검증된 Stage 3 이벤트 적용 (불변 업데이트) */
export function applyEscapeEvent(es: EscapeState, event: EscapeEventBody & { seq: number; at?: number }): EscapeState {
  const addUnique = (list: string[], ids: string[]) => [...list, ...ids.filter((id) => !list.includes(id))];
  switch (event.type) {
    case 'ESCAPE_ADVANCE':
      return { ...es, stepIndex: event.toStep, activePuzzleId: null, stepEnteredAt: event.at ?? null };
    case 'ESCAPE_INVESTIGATE':
      return {
        ...es,
        investigatedObjectIds: [...es.investigatedObjectIds, event.objectId],
        evidenceIds: addUnique(es.evidenceIds, event.evidenceIds),
      };
    case 'ESCAPE_REVEAL_EVIDENCE':
      return { ...es, evidenceIds: addUnique(es.evidenceIds, [event.evidenceId]) };
    case 'ESCAPE_SELECT_PUZZLE':
      return { ...es, activePuzzleId: event.puzzleId };
    case 'ESCAPE_REVEAL_HINT':
      return { ...es, activePuzzleId: event.puzzleId, hintLevels: { ...es.hintLevels, [event.puzzleId]: event.level } };
    case 'ESCAPE_SUBMIT_ANSWER':
      return {
        ...es,
        activePuzzleId: event.puzzleId,
        attempts: [...es.attempts, { seq: event.seq, puzzleId: event.puzzleId, answer: event.answer, correct: event.correct }],
        solvedPuzzleIds: event.correct ? addUnique(es.solvedPuzzleIds, [event.puzzleId]) : es.solvedPuzzleIds,
      };
    case 'ESCAPE_REVEAL_SOLUTION':
      return {
        ...es,
        activePuzzleId: event.puzzleId,
        solvedPuzzleIds: addUnique(es.solvedPuzzleIds, [event.puzzleId]),
        revealedSolutionIds: addUnique(es.revealedSolutionIds, [event.puzzleId]),
      };
    case 'ESCAPE_RANKING':
      return { ...es, rankingVisible: event.visible };
    case 'ESCAPE_ROOM_HINT':
      return { ...es, roomHints: { ...(es.roomHints ?? {}), [`${event.roomId}-hint-${event.hintNo}`]: { by: event.participantId, cost: event.cost, seq: event.seq } } };
    case 'ESCAPE_DUO_HINT':
      return { ...es, duoHints: { ...(es.duoHints ?? {}), [`${event.roomId}-${event.circuit}-hint-${event.hintNo}`]: { by: [event.participantIds[0], event.participantIds[1]], cost: event.cost, seq: event.seq } } };
    case 'ESCAPE_PHOTO':
      return { ...es, photo: event.action === 'start' ? { startedAt: event.at ?? 0, countdownMs: event.countdownMs ?? DEFAULT_PHOTO_COUNTDOWN_MS } : null };
    case 'ESCAPE_MECH': {
      // 처음 해결된 순간의 시각만 남긴다 (연출 기준, 규칙과 무관)
      const nowSolved = !!(event.next as { solved?: boolean } | undefined)?.solved && es.mechSolvedAt?.[event.roomId] === undefined && event.at !== undefined;
      return {
        ...es,
        mech: { ...es.mech, [event.roomId]: event.next },
        solvedPuzzleIds: addUnique(es.solvedPuzzleIds, event.solves),
        ...(nowSolved ? { mechSolvedAt: { ...es.mechSolvedAt, [event.roomId]: event.at! } } : {}),
      };
    }
  }
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicEscapeView {
  step: { index: number; total: number; id: string; kind: EscapeStepKind; title: string; narration: string };
  /** 지금 단계에 들어간 서버 기록 시각 (화면 연출 기준). 없으면 null */
  stepEnteredAt: number | null;
  chapter: { id: string; order: 1 | 2 | 3; title: string; obstacle: string; difficultyLabel: string } | null;
  train: 'moving' | 'stopped' | 'arrived';
  obstacleActive: boolean;
  objects: { id: string; label: string; investigated: boolean }[]; // 현재 챕터 조사·해결 단계에서만
  evidence: { id: string; chapterId: string; title: string; content: string; imageUrl?: string; origin: EvidenceOrigin }[];
  puzzles: { id: string; title: string; type: PuzzleType; solved: boolean; unlocked: boolean }[];
  activePuzzle: {
    id: string; title: string; type: PuzzleType; prompt: string;
    hints: string[]; hintLevel: number; maxHints: number; solved: boolean; solution: string | null;
  } | null;
  lastAttempt: { puzzleId: string; answer: string; correct: boolean } | null;
  solvedPuzzleIds: string[];
  ending: boolean;
  /** 지금 챕터의 사진 추리 방 (조사·해결 단계에서만). 풀리지 않은 이름·숫자·비밀번호는 없음 */
  photoRoom: PublicPhotoRoom | null;
  /** 지금 챕터의 장치 방 (조사·해결 단계에서만). 사진 계절·정답 순서·메달 목표·비밀번호 없음 */
  seasonsRoom: PublicSeasonsRoom | null;
  /** 지금 챕터의 마지막 방 (조사·해결 단계에서만). 열리지 않은 번호·정답 조각·최종 숫자(풀기 전) 없음 */
  finalRoom: PublicFinalRoom | null;
  /** 엔딩 광장 (엔딩 단계에서만): 초대장 현수막과 단체 사진 상태 */
  plaza: {
    invitation: PublicFinalRoom['invitation'];
    photo: { startedAt: number; countdownMs: number } | null;
    /** 최종 순위 오버레이 표시 여부 (순위 자료는 공개 상태의 ranking을 그대로 쓴다) */
    rankingVisible: boolean;
  } | null;
}

/**
 * 공개 화면용 Stage 3 상태.
 * 제외: 미해결 퍼즐의 정답, 풀이 경로, 퍼즐-단서 연결, 미공개 힌트, 현재 이후 단계·챕터의 정보.
 */
export function toPublicEscape(es: EscapeState, script: EscapeScript): PublicEscapeView {
  const step = script.steps[es.stepIndex]!;
  const chapter = script.chapters.find((c) => c.id === step.chapterId) ?? null;
  const inChapterScene = step.kind === 'investigation' || step.kind === 'resolution';
  const solved = (id: string) => es.solvedPuzzleIds.includes(id);
  const active = script.puzzles.find((p) => p.id === es.activePuzzleId) ?? null;
  const last = es.attempts.at(-1);

  return {
    step: { index: es.stepIndex, total: script.steps.length, id: step.id, kind: step.kind, title: step.title, narration: step.narration },
    stepEnteredAt: es.stepEnteredAt ?? null,
    chapter: chapter && {
      id: chapter.id, order: chapter.order, title: chapter.title, obstacle: chapter.obstacle, difficultyLabel: chapter.difficultyLabel,
    },
    train: step.kind === 'travel' ? 'moving' : step.kind === 'ending' ? 'arrived' : 'stopped',
    obstacleActive: (step.kind === 'obstacle' || step.kind === 'investigation') && !chapterSolved(script, es, step.chapterId),
    objects: inChapterScene
      ? script.objects.filter((o) => o.chapterId === step.chapterId)
        .map((o) => ({ id: o.id, label: o.label, investigated: es.investigatedObjectIds.includes(o.id) }))
      : [],
    evidence: es.evidenceIds.flatMap((id) => {
      const e = script.evidence.find((x) => x.id === id);
      if (!e) return [];
      return [{ id: e.id, chapterId: e.chapterId, title: e.title, content: e.content, origin: e.origin, ...(e.imageUrl ? { imageUrl: e.imageUrl } : {}) }];
    }),
    puzzles: inChapterScene
      ? script.puzzles.filter((p) => p.chapterId === step.chapterId)
        .map((p) => ({ id: p.id, title: p.title, type: p.type, solved: solved(p.id), unlocked: isUnlocked(p, es) }))
      : [],
    activePuzzle: active && {
      id: active.id, title: active.title, type: active.type, prompt: active.prompt,
      hints: active.hints.slice(0, es.hintLevels[active.id] ?? 0),
      hintLevel: es.hintLevels[active.id] ?? 0,
      maxHints: active.hints.length,
      solved: solved(active.id),
      solution: solved(active.id) ? active.acceptedAnswers[0] ?? null : null,
    },
    lastAttempt: last && last.puzzleId === es.activePuzzleId
      ? { puzzleId: last.puzzleId, answer: last.answer, correct: last.correct }
      : null,
    solvedPuzzleIds: [...es.solvedPuzzleIds],
    ending: step.kind === 'ending',
    photoRoom: (() => {
      const room = inChapterScene ? (script.photoRooms ?? []).find((r) => r.chapterId === step.chapterId) : undefined;
      return room ? toPublicPhotoRoom(room, es) : null;
    })(),
    seasonsRoom: (() => {
      const room = inChapterScene ? (script.seasonsRooms ?? []).find((r) => r.chapterId === step.chapterId) : undefined;
      return room ? toPublicSeasonsRoom(room, es) : null;
    })(),
    finalRoom: (() => {
      // ROOM 3는 장애물 단계에서도 화면을 보인다 = 도착·미션 안내 (운영자 시작 대기, 2026-11-12 승인 v4). 조작은 조사 단계에서만
      const waiting = step.kind === 'obstacle';
      const room = inChapterScene || waiting ? (script.finalRooms ?? []).find((r) => r.chapterId === step.chapterId) : undefined;
      return room ? toPublicFinalRoom(room, es, { waiting }) : null;
    })(),
    plaza: step.kind === 'ending'
      ? {
        // 초대장은 마지막 방을 푼 경우에만 (엔딩은 모든 챕터 해결 후에만 오므로 보통 항상 있음)
        invitation: (script.finalRooms ?? []).map((r) => toPublicFinalRoom(r, es).invitation).find((x) => x) ?? null,
        photo: es.photo ?? null,
        rankingVisible: !!es.rankingVisible,
      }
      : null,
  };
}

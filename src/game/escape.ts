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
    if (p.hints.length < minHints) errors.push(`퍼즐 ${p.id}: ${p.major === false ? '힌트가 1개 이상' : '주요 퍼즐은 힌트가 3개 이상'} 필요합니다`);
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
  if (!usedOrders(2).has(1)) errors.push('챕터 2 퍼즐이 챕터 1 단서를 하나도 사용하지 않습니다');
  const ch3 = usedOrders(3);
  if (!ch3.has(1)) errors.push('챕터 3 퍼즐이 챕터 1 단서를 사용하지 않습니다');
  if (!ch3.has(2)) errors.push('챕터 3 퍼즐이 챕터 2 단서를 사용하지 않습니다');

  // 6) 흐름 순서
  errors.push(...validateFlow(script));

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

/** 오류가 없고 임시(placeholder) 단서가 하나도 없을 때만 최종 대본 */
export function isScriptFinal(script: EscapeScript): boolean {
  return validateEscapeScript(script).errors.length === 0 && !script.evidence.some((e) => e.origin === 'placeholder');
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
      const answer = typeof cmd.answer === 'string' ? cmd.answer.trim() : '';
      if (!answer) return fail('답을 입력해 주세요.');
      if (answer.length > MAX_ANSWER_LENGTH) return fail('답이 너무 깁니다.');
      return { ok: true, body: { type: cmd.type, puzzleId: p.id, answer, correct: isCorrectAnswer(p, answer) } };
    }
    case 'ESCAPE_REVEAL_SOLUTION': {
      const p = usablePuzzle(cmd.puzzleId);
      if (typeof p === 'string') return fail(p);
      if (es.solvedPuzzleIds.includes(p.id)) return fail('이미 해결된 퍼즐입니다.');
      return { ok: true, body: { type: cmd.type, puzzleId: p.id } };
    }
  }
}

/** 검증된 Stage 3 이벤트 적용 (불변 업데이트) */
export function applyEscapeEvent(es: EscapeState, event: EscapeEventBody & { seq: number }): EscapeState {
  const addUnique = (list: string[], ids: string[]) => [...list, ...ids.filter((id) => !list.includes(id))];
  switch (event.type) {
    case 'ESCAPE_ADVANCE':
      return { ...es, stepIndex: event.toStep, activePuzzleId: null };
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
  }
}

// ───────────────────────── 공개 상태 ─────────────────────────

export interface PublicEscapeView {
  step: { index: number; total: number; id: string; kind: EscapeStepKind; title: string; narration: string };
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
  };
}

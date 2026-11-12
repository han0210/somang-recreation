/**
 * 공개 상태(PublicView) 계산.
 * 프로젝터·참가자 휴대폰에 보내도 되는 정보만 담는다.
 * 핵심 규칙: 정답 공개 전에는 answer 및 마스킹 전 이름이 절대 포함되지 않는다.
 */
import { puzzleFromQuestions, visibleLetters } from './crossword';
import { awardFor, currentQuestion, isAnswerRevealed, maxHintsFor, stageModeOf, stageQuestions } from './engine';
import { type PublicEscapeView, toPublicEscape } from './escape';
import { createNameMask, renderMaskedName } from './mask';
import { rankParticipants } from './ranking';
import { approvedStageTitle } from './stageNames';
import type { AvatarSpec, CrosswordDirection, Difficulty, GameContext, GameState, ParticipantGroup, Phase, QuestionKind, StageId, StageMeta, StageMode, StagePhase, TimerState } from './types';

/**
 * 십자말 낱말 (공개): 위치·번호·길이·풀림 여부. 정답 글자는 cells에 풀린 칸만.
 * 문제 문장은 넣지 않는다 (프로젝터는 선택한 문제 한 개만 보여 주며, 그 문장은 question.prompt로 온다).
 */
export interface PublicCrosswordEntry {
  id: string;
  number: number;
  direction: CrosswordDirection;
  row: number;
  col: number;
  length: number;
  cluster: number | null;
  solved: boolean;
  solvedBy: string | null; // 점수를 받은 참가자 ID (점수 없이 공개했으면 null)
}

/** 십자말 판 (공개). 칸 모양·번호는 처음부터 보이고, 글자는 풀린 낱말이 지나는 칸만 (교차 칸 포함) */
export interface PublicCrossword {
  rows: number;
  cols: number;
  entries: PublicCrosswordEntry[];
  cells: Array<{ row: number; col: number; number: number | null; letter: string | null }>;
  solved: number;
  total: number;
}

export interface PublicParticipant {
  id: string;
  name: string;
  seat: number;
  avatar: AvatarSpec;
  boarded: boolean;
  /** 총점 (서버가 기록한 지급의 합). 내부 상태 이름은 호환을 위해 exp. 레벨은 없다 (2026-11-03) */
  points: number;
  rank: number | null; // 순위 대상(입장자 또는 점수 보유자)이 아니면 null. 동점은 공동 순위(1-1-3)
  correctThisQuestion: boolean;
  /** 화면 배치용 구분 (형제 왼쪽·자매 오른쪽). 점수·순위는 개인별. 구분이 없는 명단은 null */
  group: ParticipantGroup | null;
  /** 단계 사이 로비에서 다음 스테이지 입구로 들어갔는가 (로비가 아니면 false). 예전 서버 상태에는 없을 수 있다 */
  enteredNext?: boolean;
}

/** 단계 사이 로비 (공개): 완료한 스테이지와 다음 스테이지(입구 이름) */
export interface PublicTransit {
  fromStageId: StageId;
  toStageId: StageId;
  toTitle: string;
}

/**
 * 참가자 한 명의 현재 위치 (공유 진행 상태에서 계산, 따로 저장하지 않는다).
 * - initialLobby / initialEntered: 게임 시작 전 처음 로비 (포털 입장 전 / 후)
 * - transitLobby / transitEntered: 단계 사이 로비 (입구 입장 전 / 후 대기). 처음 접속한 사람도 로비에서 시작
 * - stage: 진행 중인 스테이지 (브리핑 포함)  - stageJoin: 진행 중 처음 접속(미입장) → 지금 스테이지에 참가 가능
 * - finished: 게임 종료
 */
export type ParticipantLocation = 'initialLobby' | 'initialEntered' | 'transitLobby' | 'transitEntered' | 'stage' | 'stageJoin' | 'ending' | 'finished';

export interface PublicQuestion {
  id: string;
  kind: QuestionKind;
  prompt: string;
  difficulty: Difficulty;
  points: number; // 정답 1건의 점수
  /** 보기 (선택된 문제만). 정답 표시는 하지 않는다: 정답은 공개 후 view.answer로만 */
  choices?: string[];
  hints: string[]; // 공개된 힌트만
  hintsRevealed: number;
  maxHints: number;
  maskedName?: string;
  imageUrl?: string;
}

export interface PublicView {
  phase: Phase;
  questionIndex: number; // 전체 문제 중 현재 문제 위치, 없으면 -1 (기존 화면 호환용 파생값)
  totalQuestions: number;
  stage: StageMeta | null;
  stageMode: StageMode | null;
  numberInStage: number; // 현재 문제가 없으면 0
  stageQuestionCount: number;
  revealedQuestionIds: string[]; // 정답이 공개된 문제 ID (크로스워드 칸 표시용)
  revealedInStage: number; // 현재 스테이지에서 공개된 문제 수 (Stage 1 진행도)
  timer: TimerState | null; // 남은 시간은 화면에서 timerView(timer, timerDefaultMs, now)로 계산
  timerDefaultMs: number;
  question: PublicQuestion | null;
  answer: string | null;
  participants: PublicParticipant[]; // 좌석 순
  ranking: PublicParticipant[]; // 순위 순 (순위 대상만)
  boss: { hp: number; maxHp: number } | null;
  escape: PublicEscapeView | null; // Stage 3 공개 상태 (정답·미공개 정보 제외)
  stagePhase: StagePhase | null; // 미션 브리핑 / 진행 / 완료
  clearedStageIds: StageId[]; // 완료한 스테이지 (완료 연출용)
  crossword: PublicCrossword | null; // 현재 스테이지가 십자말일 때만
  /** 단계 사이 로비일 때만 (아니면 null). 예전 서버 상태에는 없을 수 있다(없으면 null로 취급) */
  transit?: PublicTransit | null;
  /**
   * 방금 완료한 십자말 스테이지의 완성된 판 (완료 연출용, 2026-11-05).
   * 모든 낱말이 풀린 뒤에만 들어간다 → 이미 공개된 글자뿐. 예전 서버 상태에는 없을 수 있다(없으면 null로 취급).
   */
  clearedCrossword?: PublicCrossword | null;
  /**
   * 지금 스테이지 진입·「게임 시작」 서버 시각 (ms, 2026-11-11). STAGE 1 도착·전환 연출을 새로고침해도 처음부터 다시 틀지 않게 쓴다.
   * 연출용일 뿐 권한·규칙과 무관. 예전 서버 상태에는 없을 수 있다(없으면 이미 지난 일로 취급).
   */
  stageEnteredAt?: number | null;
  stageBegunAt?: number | null;
}

const BOSS_STAGE = 3;

/** 참가자 위치 계산 (휴대폰 화면 선택·운영자 상태판·테스트에서 같은 규칙을 쓴다) */
export function participantLocation(
  view: Pick<PublicView, 'phase' | 'stagePhase' | 'participants'> & { escape?: PublicView['escape'] },
  participantId: string,
): ParticipantLocation {
  const p = view.participants.find((x) => x.id === participantId);
  if (view.phase === 'finished') return 'finished';
  if (view.phase === 'lobby') return p?.boarded ? 'initialEntered' : 'initialLobby';
  if (view.stagePhase === 'transit') return p?.enteredNext ? 'transitEntered' : 'transitLobby';
  // Stage 3 엔딩 광장: 참가자만 직접 움직인다 (방탈출 장면에서는 이동 없음)
  if (view.escape?.plaza && p?.boarded) return 'ending';
  return p?.boarded ? 'stage' : 'stageJoin';
}

/**
 * 예전 형식 공개 상태 호환 (2026-11-03 점수 전환 이전 서버가 저장한 public_states).
 * 참가자 exp → points, 문제 exp → points 로 옮기고 level은 버린다. 이미 새 형식이면 그대로.
 * 서버 함수를 다시 배포하기 전·직후에 저장되어 있던 상태를 새 화면이 읽을 때만 필요하다.
 */
export function normalizePublicView(view: PublicView): PublicView {
  type Legacy = { exp?: number; level?: number; points?: number };
  const fix = <T extends object>(p: T): T => {
    const l = p as T & Legacy;
    if (typeof l.points === 'number' && l.exp === undefined && l.level === undefined) return p;
    const { exp, level: _level, ...rest } = l;
    return { ...rest, points: typeof l.points === 'number' ? l.points : exp ?? 0 } as unknown as T;
  };
  const legacy = view.participants.some((p) => (p as Legacy).points === undefined) || (!!view.question && (view.question as Legacy).points === undefined);
  if (!legacy) return view;
  return {
    ...view,
    participants: view.participants.map(fix),
    ranking: view.ranking.map(fix),
    question: view.question ? fix(view.question) : null,
    stagePhase: view.stagePhase ?? null,
    clearedStageIds: view.clearedStageIds ?? [],
    crossword: view.crossword ?? null,
    clearedCrossword: view.clearedCrossword ?? null,
  };
}

export function toPublicView(state: GameState, ctx: GameContext): PublicView {
  // 미션 브리핑 중에는 첫 문제를 공개 상태에 넣지 않는다 (운영자가 「게임 시작」을 누르기 전 문제 문장·보기 노출 방지)
  const question = state.stagePhase === 'briefing' ? null : currentQuestion(state, ctx);
  const revealed = isAnswerRevealed(state);
  // 스테이지는 현재 문제가 아니라 상태 기준 (select 스테이지는 문제 선택 전에도 스테이지가 있다)
  const metaStage = state.stageId !== null ? ctx.stages.find((s) => s.id === state.stageId) ?? null : null;
  // 화면에 보이는 제목은 승인된 최종 이름 (서버에 등록된 예전 콘텐츠 제목 대신)
  const stage = metaStage && { ...metaStage, title: approvedStageTitle(metaStage.id, metaStage.title) };
  const inStage = state.stageId !== null ? stageQuestions(ctx, state.stageId) : [];
  const activeGrants = state.grants.filter((g) => !g.revoked);
  const correctNow = new Set(activeGrants.filter((g) => g.questionId === question?.id).map((g) => g.participantId));

  const base = ctx.participants.map((p) => {
    const points = state.exp[p.id] ?? 0;
    return {
      id: p.id,
      name: p.displayName ?? p.name,
      seat: p.seat,
      avatar: p.avatar,
      group: p.group ?? null,
      boarded: !!state.boarded[p.id],
      points,
      correctThisQuestion: correctNow.has(p.id),
      enteredNext: state.stagePhase === 'transit' && !!state.transitEntered[p.id],
    };
  });
  const ranked = rankParticipants(base.filter((p) => p.boarded || p.points > 0));
  const rankById = new Map(ranked.map((r) => [r.id, r.rank]));
  const participants = base
    .map((p) => ({ ...p, rank: rankById.get(p.id) ?? null }))
    .sort((a, b) => a.seat - b.seat);

  let publicQuestion: PublicQuestion | null = null;
  if (question) {
    publicQuestion = {
      id: question.id,
      kind: question.kind,
      prompt: question.prompt,
      difficulty: question.difficulty,
      points: awardFor(ctx, question),
      ...(question.choices ? { choices: [...question.choices] } : {}),
      hints: question.kind === 'name' ? [] : (question.hints ?? []).slice(0, state.hintsRevealed),
      hintsRevealed: state.hintsRevealed,
      maxHints: maxHintsFor(question),
      imageUrl: question.imageUrl,
    };
    if (question.kind === 'name') {
      const mask = createNameMask(question.answer, question.id);
      // 정답 공개 후에는 전체 이름, 공개 전에는 마스킹 이름
      publicQuestion.maskedName = revealed
        ? question.answer
        : renderMaskedName(question.answer, mask, state.hintsRevealed);
    }
  }

  let boss: PublicView['boss'] = null;
  if (question?.stageId === BOSS_STAGE) {
    const maxHp = inStage.length;
    const hitQuestions = new Set(
      activeGrants.map((g) => g.questionId).filter((id) => inStage.some((q) => q.id === id)),
    );
    boss = { maxHp, hp: state.phase === 'finished' ? 0 : Math.max(0, maxHp - hitQuestions.size) };
  }

  return {
    phase: state.phase,
    questionIndex: question ? ctx.questions.findIndex((q) => q.id === question.id) : -1,
    totalQuestions: ctx.questions.length,
    stage,
    stageMode: state.stageId !== null ? stageModeOf(ctx, state.stageId) : null,
    numberInStage: question ? inStage.findIndex((q) => q.id === question.id) + 1 : 0,
    stageQuestionCount: inStage.length,
    revealedQuestionIds: [...state.revealedQuestionIds],
    revealedInStage: inStage.filter((q) => state.revealedQuestionIds.includes(q.id)).length,
    timer: state.timer,
    timerDefaultMs: ctx.config.timerDefaultMs,
    question: publicQuestion,
    answer: question && revealed ? question.answer : null,
    participants,
    ranking: participants.filter((p) => p.rank !== null).sort((a, b) => a.rank! - b.rank! || a.seat - b.seat),
    boss,
    escape: state.escape && ctx.escape ? toPublicEscape(state.escape, ctx.escape) : null,
    stagePhase: state.phase === 'playing' ? state.stagePhase ?? 'playing' : null,
    clearedStageIds: [...(state.clearedStageIds ?? [])],
    crossword: stage ? toPublicCrossword(state, ctx, stage) : null,
    clearedCrossword: clearedCrosswordOf(state, ctx),
    stageEnteredAt: state.phase === 'playing' ? state.stageEnteredAt ?? null : null,
    stageBegunAt: state.phase === 'playing' ? state.stageBegunAt ?? null : null,
    transit: state.phase === 'playing' && state.stagePhase === 'transit' && state.transitTo !== null && state.stageId !== null
      ? { fromStageId: state.stageId, toStageId: state.transitTo, toTitle: approvedStageTitle(state.transitTo, ctx.stages.find((s) => s.id === state.transitTo)?.title) }
      : null,
  };
}

/**
 * 마지막으로 완료한 스테이지가 십자말이고 지금은 다른 스테이지라면, 그 판의 완성 상태.
 * 모든 낱말이 풀렸을 때만 돌려준다 (풀리지 않은 글자는 원래 공개 판에도 없지만, 완료 연출 외 용도로 쓰이지 않게 이중으로 막음).
 */
function clearedCrosswordOf(state: GameState, ctx: GameContext): PublicCrossword | null {
  const last = state.clearedStageIds?.at(-1);
  if (last === undefined || (last === state.stageId && state.stagePhase !== 'transit')) return null; // 단계 사이 로비에서도 완료 연출용 판을 준다
  const stage = ctx.stages.find((s) => s.id === last);
  if (!stage || stage.mode !== 'crossword') return null;
  const board = toPublicCrossword(state, ctx, stage);
  return board && board.total > 0 && board.solved === board.total ? board : null;
}

/** 십자말 공개 상태: 풀리지 않은 낱말의 글자는 넣지 않는다 */
function toPublicCrossword(state: GameState, ctx: GameContext, stage: StageMeta): PublicCrossword | null {
  const puzzle = puzzleFromQuestions(stage, ctx.questions);
  if (!puzzle) return null;
  const revealed = puzzle.entries.filter((e) => state.revealedQuestionIds.includes(e.id)).map((e) => e.id);
  const letters = visibleLetters(puzzle, revealed);
  const winner = new Map(state.grants.filter((g) => !g.revoked).map((g) => [g.questionId, g.participantId]));
  const numbers = new Map(puzzle.entries.map((e) => [`${e.row},${e.col}`, e.number]));
  const cells = new Map<string, { row: number; col: number; number: number | null; letter: string | null }>();
  const entries: PublicCrosswordEntry[] = puzzle.entries.map((e) => {
    const length = [...e.answer].length;
    for (let i = 0; i < length; i++) {
      const row = e.row + (e.direction === 'down' ? i : 0);
      const col = e.col + (e.direction === 'across' ? i : 0);
      const k = `${row},${col}`;
      if (!cells.has(k)) cells.set(k, { row, col, number: numbers.get(k) ?? null, letter: letters.get(k) ?? null });
    }
    const q = ctx.questions.find((x) => x.id === e.id)!;
    return {
      id: e.id, number: e.number, direction: e.direction, row: e.row, col: e.col, length,
      cluster: q.crossword?.cluster ?? null,
      solved: revealed.includes(e.id), solvedBy: winner.get(e.id) ?? null,
    };
  }).sort((a, b) => a.number - b.number || (a.direction === 'across' ? -1 : 1));
  return {
    rows: puzzle.rows,
    cols: puzzle.cols,
    entries,
    cells: [...cells.values()].sort((a, b) => a.row - b.row || a.col - b.col),
    solved: revealed.length,
    total: puzzle.entries.length,
  };
}

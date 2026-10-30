/**
 * 공개 상태(PublicView) 계산.
 * 프로젝터·참가자 휴대폰에 보내도 되는 정보만 담는다.
 * 핵심 규칙: 정답 공개 전에는 answer 및 마스킹 전 이름이 절대 포함되지 않는다.
 */
import { currentQuestion, isAnswerRevealed, maxHintsFor, stageModeOf, stageQuestions } from './engine';
import { type PublicEscapeView, toPublicEscape } from './escape';
import { levelFromExp } from './level';
import { createNameMask, renderMaskedName } from './mask';
import { rankParticipants } from './ranking';
import type { AvatarSpec, Difficulty, GameContext, GameState, ParticipantGroup, Phase, QuestionKind, StageMeta, StageMode, TimerState } from './types';

export interface PublicParticipant {
  id: string;
  name: string;
  seat: number;
  avatar: AvatarSpec;
  boarded: boolean;
  exp: number;
  level: number;
  rank: number | null; // 순위 대상(탑승자 또는 EXP 보유자)이 아니면 null
  correctThisQuestion: boolean;
  /** 화면 배치용 구분 (형제 왼쪽·자매 오른쪽). 점수·순위는 개인별. 구분이 없는 명단은 null */
  group: ParticipantGroup | null;
}

export interface PublicQuestion {
  id: string;
  kind: QuestionKind;
  prompt: string;
  difficulty: Difficulty;
  exp: number;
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
}

const BOSS_STAGE = 3;

export function toPublicView(state: GameState, ctx: GameContext): PublicView {
  const question = currentQuestion(state, ctx);
  const revealed = isAnswerRevealed(state);
  // 스테이지는 현재 문제가 아니라 상태 기준 (select 스테이지는 문제 선택 전에도 스테이지가 있다)
  const stage = state.stageId !== null ? ctx.stages.find((s) => s.id === state.stageId) ?? null : null;
  const inStage = state.stageId !== null ? stageQuestions(ctx, state.stageId) : [];
  const activeGrants = state.grants.filter((g) => !g.revoked);
  const correctNow = new Set(activeGrants.filter((g) => g.questionId === question?.id).map((g) => g.participantId));

  const base = ctx.participants.map((p) => {
    const exp = state.exp[p.id] ?? 0;
    return {
      id: p.id,
      name: p.displayName ?? p.name,
      seat: p.seat,
      avatar: p.avatar,
      group: p.group ?? null,
      boarded: !!state.boarded[p.id],
      exp,
      level: levelFromExp(exp, ctx.config.expPerLevel),
      correctThisQuestion: correctNow.has(p.id),
    };
  });
  const ranked = rankParticipants(base.filter((p) => p.boarded || p.exp > 0));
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
      exp: ctx.config.expByDifficulty[question.difficulty],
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
  };
}

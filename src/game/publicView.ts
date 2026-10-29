/**
 * 공개 상태(PublicView) 계산.
 * 프로젝터·참가자 휴대폰에 보내도 되는 정보만 담는다.
 * 핵심 규칙: 정답 공개 전에는 answer 및 마스킹 전 이름이 절대 포함되지 않는다.
 */
import { currentQuestion, maxHintsFor } from './engine';
import { levelFromExp } from './level';
import { createNameMask, renderMaskedName } from './mask';
import { rankParticipants } from './ranking';
import type {
  AvatarSpec, Difficulty, GameContext, GameState, Phase, QuestionKind, StageMeta,
} from './types';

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
  questionIndex: number;
  totalQuestions: number;
  stage: StageMeta | null;
  numberInStage: number;
  stageQuestionCount: number;
  question: PublicQuestion | null;
  answer: string | null;
  participants: PublicParticipant[]; // 좌석 순
  ranking: PublicParticipant[]; // 순위 순 (순위 대상만)
  boss: { hp: number; maxHp: number } | null;
}

const BOSS_STAGE = 3;

export function toPublicView(state: GameState, ctx: GameContext): PublicView {
  const question = currentQuestion(state, ctx);
  const stage = question ? ctx.stages.find((s) => s.id === question.stageId) ?? null : null;
  const stageQuestions = question ? ctx.questions.filter((q) => q.stageId === question.stageId) : [];
  const activeGrants = state.grants.filter((g) => !g.revoked);
  const correctNow = new Set(activeGrants.filter((g) => g.questionId === question?.id).map((g) => g.participantId));

  const base = ctx.participants.map((p) => {
    const exp = state.exp[p.id] ?? 0;
    return {
      id: p.id,
      name: p.displayName ?? p.name,
      seat: p.seat,
      avatar: p.avatar,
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
      publicQuestion.maskedName = state.answerRevealed
        ? question.answer
        : renderMaskedName(question.answer, mask, state.hintsRevealed);
    }
  }

  let boss: PublicView['boss'] = null;
  if (question?.stageId === BOSS_STAGE) {
    const maxHp = stageQuestions.length;
    const hitQuestions = new Set(
      activeGrants.map((g) => g.questionId).filter((id) => stageQuestions.some((q) => q.id === id)),
    );
    boss = { maxHp, hp: state.phase === 'finished' ? 0 : Math.max(0, maxHp - hitQuestions.size) };
  }

  return {
    phase: state.phase,
    questionIndex: state.questionIndex,
    totalQuestions: ctx.questions.length,
    stage,
    numberInStage: question ? stageQuestions.findIndex((q) => q.id === question.id) + 1 : 0,
    stageQuestionCount: stageQuestions.length,
    question: publicQuestion,
    answer: question && state.answerRevealed ? question.answer : null,
    participants,
    ranking: participants.filter((p) => p.rank !== null).sort((a, b) => a.rank! - b.rank! || a.seat - b.seat),
    boss,
  };
}

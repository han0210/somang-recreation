/**
 * 운영자 Stage 1 십자말 조작 (진행자 화면 안).
 *
 * 흐름: 미션 브리핑 → [게임 시작] → 낱말 선택 → (참가자가 말로 답하고, 연관 회원이 말로 힌트) →
 *       정답자 선택 → [정답 처리 · +100점] 또는 [정답만 공개] → 판 공개 → 반복.
 * 마지막 낱말을 처리하면 숲길이 열리고 모두 단계 사이 로비로 이동한다(엔진이 한 번만 기록, 다음 스테이지는 운영자가 시작). 그래서 마지막은 2단계로 확인한다.
 * 버튼 비활성화는 편의일 뿐, 규칙(득점 제외·중복·권한)은 엔진·서버가 다시 검사한다.
 */
import { stageHeading } from '../game/stageNames';
import { useState } from 'react';
import { isIneligible } from '../game/engine';
import type { PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameState, Question } from '../game/types';

interface Props {
  view: PublicView;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
  respondent: string | null;
  setRespondent: (id: string | null) => void;
}

const DIR = { across: '가로', down: '세로' } as const;
export const clueLabel = (q: Pick<Question, 'crossword'>) => (q.crossword ? `${q.crossword.number} ${DIR[q.crossword.direction]}` : '');

export function CrosswordPanel({ view, state, ctx, send, respondent, setRespondent }: Props) {
  const [busy, setBusy] = useState(false);
  const [confirmLast, setConfirmLast] = useState<'award' | 'reveal' | null>(null);
  const run = async (cmd: GameCommand, success?: string) => {
    if (busy) return; // 연타 방지 (서버도 중복을 거부한다)
    setBusy(true);
    try { await send(cmd, success); } finally { setBusy(false); }
  };

  if (view.stagePhase === 'briefing') {
    return (
      <section className="xw-op">
        <div className="xw-op-briefing">
          <b>{view.stage && stageHeading(view.stage.id, view.stage.title)}</b> 미션 브리핑이 공개 화면에 표시되고 있습니다.
          <button className="primary" disabled={busy} onClick={() => run({ type: 'BEGIN_STAGE' }, '게임 시작!')}>▶ 게임 시작</button>
        </div>
      </section>
    );
  }

  const clues = ctx.questions.filter((q) => q.stageId === state.stageId && q.kind === 'crossword')
    .sort((a, b) => a.crossword!.number - b.crossword!.number || (a.crossword!.direction === 'across' ? -1 : 1));
  const solved = new Set(state.revealedQuestionIds);
  const winner = new Map(state.grants.filter((g) => !g.revoked).map((g) => [g.questionId, g.participantId]));
  const nameOf = (id: string) => ctx.participants.find((p) => p.id === id)?.name ?? id;
  const current = clues.find((q) => q.id === state.currentQuestionId) ?? null;
  const remaining = clues.filter((q) => !solved.has(q.id)).length;
  const isLast = !!current && !solved.has(current.id) && remaining === 1;
  const respondentOk = !!respondent && !!current && !!state.boarded[respondent] && !isIneligible(current, respondent);

  const solve = (participantId: string | null) => {
    if (!current) return;
    const kind = participantId ? 'award' : 'reveal';
    if (isLast && confirmLast !== kind) { setConfirmLast(kind); return; }
    setConfirmLast(null);
    void run({ type: 'SOLVE_CLUE', questionId: current.id, participantId },
      participantId ? `${clueLabel(current)} 정답! ${nameOf(participantId)} +${current.points ?? ''}점` : `${clueLabel(current)} 정답 공개 (점수 없음)`)
      .then(() => setRespondent(null));
  };

  return (
    <section className="xw-op">
      <div className="xw-op-progress">진행 <b>{clues.length - remaining} / {clues.length}</b> · 남은 낱말 {remaining}개 (모두 풀면 숲길이 열리고 단계 사이 로비로 이동)</div>
      <div className="xw-op-main">
        <div className="xw-op-list">
          {(['across', 'down'] as const).map((dir) => (
            <div key={dir}>
              <div className="log-title">{DIR[dir]}</div>
              {clues.filter((q) => q.crossword!.direction === dir).map((q) => (
                <button key={q.id} className={`xw-op-clue ${q.id === current?.id ? 'selected' : ''} ${solved.has(q.id) ? 'solved' : ''}`}
                  disabled={busy || q.id === current?.id}
                  onClick={() => { setConfirmLast(null); setRespondent(null); void run({ type: 'SELECT_QUESTION', questionId: q.id }); }}>
                  <span className="xw-op-no">{clueLabel(q)}</span>
                  <span className="xw-op-text">{q.prompt}</span>
                  <span className="xw-op-ans">{q.answer}{solved.has(q.id) ? ` ✓${winner.has(q.id) ? ` ${nameOf(winner.get(q.id)!)}` : ''}` : ''}
                    {q.associatedMember && <span className="xw-op-assoc"> · 연관 {q.associatedMember}</span>}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="xw-op-detail">
          {!current && <div className="hint">왼쪽 목록에서 참가자가 고른 낱말(예: 「4 가로」)을 선택하세요. 공개 화면에 문제가 크게 표시됩니다.</div>}
          {current && (
            <>
              <div className="xw-op-sel">{clueLabel(current)} · {[...current.answer].length}글자</div>
              <div className="hq-prompt">{current.prompt}</div>
              <div className="hq-answer">정답(진행자만 보임): <b>{current.answer}</b> {solved.has(current.id) ? '· 공개됨' : '· 비공개'}</div>
              {current.choices && (
                <ol className="xw-op-choices">
                  {current.choices.map((c) => <li key={c} className={c === current.answer ? 'correct' : ''}>{c}{c === current.answer ? ' ✓ 정답' : ''}</li>)}
                </ol>
              )}
              {current.associatedMember && (
                <div className="xw-op-member">연관 회원(구두 힌트 담당·이 낱말 득점 불가): <b>{current.associatedMember}</b></div>
              )}
              {!solved.has(current.id) && (
                <>
                  <div className="xw-op-resp">정답자: {respondent ? <b>{nameOf(respondent)}</b> : <span className="hint">아래에서 선택 (참가자 카드로도 가능)</span>}
                    {respondent && !respondentOk && <span className="toast error">이 참가자는 이 낱말의 점수를 받을 수 없습니다.</span>}
                  </div>
                  <RespondentPicker ctx={ctx} state={state} question={current} respondent={respondent} setRespondent={setRespondent} />
                  <div className="xw-op-actions">
                    <button className="primary" disabled={busy || !respondentOk} onClick={() => solve(respondent)}>
                      {isLast && confirmLast === 'award' ? '정말 처리 (숲길 개방 → 단계 사이 로비)' : `정답 처리 · +${current.points ?? 0}점`}
                    </button>
                    <button disabled={busy} onClick={() => solve(null)}>
                      {isLast && confirmLast === 'reveal' ? '정말 공개 (숲길 개방 → 단계 사이 로비)' : '정답만 공개 (점수 없음)'}
                    </button>
                    {confirmLast && <button onClick={() => setConfirmLast(null)}>취소</button>}
                  </div>
                  {isLast && <div className="hint">마지막 낱말입니다. 처리하면 Stage 1이 완료되고 모두 단계 사이 로비로 이동합니다 (되돌릴 수 없음).</div>}
                </>
              )}
              {solved.has(current.id) && !winner.has(current.id) && (
                <div className="xw-op-actions">
                  <span className="hint">점수 없이 공개된 낱말 — 정답자를 고른 뒤 늦게 지급할 수 있습니다.</span>
                  <button disabled={busy || !respondentOk} onClick={() => respondent && void run({ type: 'GRANT_EXP', participantId: respondent }, `${nameOf(respondent)} +${current.points ?? 0}점`)}>
                    정답자에게 +{current.points ?? 0}점
                  </button>
                </div>
              )}
              <div className="xw-op-actions recovery">
                {solved.has(current.id) && (
                  <button className="danger" disabled={busy} onClick={() => run({ type: 'HIDE_ANSWER', questionId: current.id }, '공개를 되돌렸습니다 (점수는 지급 기록의 「취소」로 따로 되돌립니다)')}>
                    잘못 공개함 · 공개 되돌리기
                  </button>
                )}
                <button disabled={busy} onClick={() => run({ type: 'NEXT_QUESTION' })}>선택 해제 (판 전체 보기)</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** 정답자 빠른 선택: 입장한 참가자만, 연관 회원 본인은 비활성 (구두 힌트 담당) */
function RespondentPicker({ ctx, state, question, respondent, setRespondent }: {
  ctx: GameContext; state: GameState; question: Question; respondent: string | null; setRespondent: (id: string | null) => void;
}) {
  const entered = ctx.participants.filter((p) => state.boarded[p.id]).sort((a, b) => a.seat - b.seat);
  if (!entered.length) return <div className="hint">입장한 참가자가 없습니다.</div>;
  return (
    <div className="xw-op-picker">
      {entered.map((p) => {
        const blocked = isIneligible(question, p.id);
        return (
          <button key={p.id} className={`xw-op-pick ${respondent === p.id ? 'on' : ''}`} disabled={blocked}
            title={blocked ? '연관 회원 본인: 이 낱말 득점 불가 (구두 힌트 가능)' : undefined}
            onClick={() => setRespondent(respondent === p.id ? null : p.id)}>
            {p.displayName ?? p.name}{blocked ? ' (힌트)' : ''}
          </button>
        );
      })}
    </div>
  );
}

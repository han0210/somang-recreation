/**
 * 운영자 Stage 1 십자말 조작 (진행자 화면 안).
 *
 * 흐름: 미션 브리핑 → [게임 시작] → 낱말 선택 → (참가자가 말로 답하고, 연관 회원이 말로 힌트) →
 *       정답자 선택 → [정답 처리 · +100점] 또는 [정답만 공개] → 판 공개 → 반복.
 * 마지막 낱말도 보통 정답 처리라 공개 화면에 정답 연출이 나온다. 모든 낱말이 풀리면 [Stage 1 완료](2단계 확인)를 눌러야
 * 숲길이 열리고 블랙아웃 뒤 모두 바로 Stage 2 도착·브리핑으로 이어진다 (엔진 COMPLETE_CROSSWORD가 한 번만 기록, 2026-11-14 단계 사이 로비 제거) — 2026-11-13.
 * 버튼 비활성화는 편의일 뿐, 규칙(득점 제외·중복·권한)은 엔진·서버가 다시 검사한다.
 */
import { stageHeading } from '../game/stageNames';
import { useEffect, useReducer, useRef, useState } from 'react';
import { isIneligible } from '../game/engine';
import type { PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameState, Question } from '../game/types';
import { stage1BlackoutTotalMs } from '../projector/stage1Intro';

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

/**
 * 「게임 시작」 직후 공개 화면이 검게 바뀌는 동안(약 0.7초)인가. 이 동안 운영자 낱말 선택을 잠깐 막아
 * 전환이 끝난 뒤에 십자말이 움직이게 한다 (편의일 뿐, 서버 규칙은 그대로).
 * 화면이 켜진 채 시작을 봤으면 이 기기 시각부터, 새로 연 화면이면 서버 시각 기준(이미 지났으면 바로 해제).
 */
function useStartTransition(begunAt: number | null | undefined): boolean {
  const seen = useRef<{ begunAt: number | null; anchor: number | null } | null>(null);
  const value = begunAt ?? null;
  if (!seen.current || seen.current.begunAt !== value) {
    const live = !!seen.current && value !== null;
    seen.current = { begunAt: value, anchor: live ? Date.now() : value };
  }
  const anchor = seen.current.anchor;
  const total = stage1BlackoutTotalMs();
  const since = anchor === null ? Number.POSITIVE_INFINITY : Date.now() - anchor;
  const remaining = since >= 0 && since < total ? total - since : 0;
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (remaining <= 0) return undefined;
    const t = window.setTimeout(tick, remaining + 16);
    return () => window.clearTimeout(t);
  }, [remaining > 0, anchor]); // eslint-disable-line react-hooks/exhaustive-deps
  return remaining > 0;
}

export function CrosswordPanel({ view, state, ctx, send, respondent, setRespondent }: Props) {
  const [busy, setBusy] = useState(false);
  const switching = useStartTransition(state.stagePhase === 'playing' ? state.stageBegunAt : null);
  const [confirmComplete, setConfirmComplete] = useState(false);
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
  const respondentOk = !!respondent && !!current && !!state.boarded[respondent] && !isIneligible(current, respondent);

  const solve = (participantId: string | null) => {
    if (!current) return;
    void run({ type: 'SOLVE_CLUE', questionId: current.id, participantId },
      participantId ? `${clueLabel(current)} 정답! ${nameOf(participantId)} +${current.points ?? ''}점` : `${clueLabel(current)} 정답 공개 (점수 없음)`)
      .then(() => setRespondent(null));
  };

  /** 모든 낱말이 풀린 뒤 완료 (2단계 확인: 되돌릴 수 없음) */
  const complete = () => {
    if (!confirmComplete) { setConfirmComplete(true); return; }
    setConfirmComplete(false);
    void run({ type: 'COMPLETE_CROSSWORD' }, 'Stage 1 완료 — 숲길이 열리고 Stage 2로 이어집니다');
  };

  return (
    <section className="xw-op">
      <div className="xw-op-progress">진행 <b>{clues.length - remaining} / {clues.length}</b> · 남은 낱말 {remaining}개 (모두 푼 뒤 「Stage 1 완료」를 누르면 숲길이 열리고 Stage 2로 바로 이어짐){switching && <> · <b>공개 화면 전환 중…</b></>}</div>
      {remaining === 0 && clues.length > 0 && state.stagePhase === 'playing' && (
        <div className="xw-op-complete">
          <span>모든 낱말을 풀었습니다. 공개 화면의 마지막 정답 연출을 확인한 뒤 완료하세요.</span>
          <button className="primary" disabled={busy} onClick={complete}>
            {confirmComplete ? '정말 완료 (숲길 개방 → Stage 2 도착, 되돌릴 수 없음)' : 'Stage 1 완료 (숲길 개방 → Stage 2 도착)'}
          </button>
          {confirmComplete && <button onClick={() => setConfirmComplete(false)}>취소</button>}
        </div>
      )}
      <div className="xw-op-main">
        <div className="xw-op-list">
          {(['across', 'down'] as const).map((dir) => (
            <div key={dir}>
              <div className="log-title">{DIR[dir]}</div>
              {clues.filter((q) => q.crossword!.direction === dir).map((q) => (
                <button key={q.id} className={`xw-op-clue ${q.id === current?.id ? 'selected' : ''} ${solved.has(q.id) ? 'solved' : ''}`}
                  disabled={busy || switching || q.id === current?.id}
                  onClick={() => { setConfirmComplete(false); setRespondent(null); void run({ type: 'SELECT_QUESTION', questionId: q.id }); }}>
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
                      {`정답 처리 · +${current.points ?? 0}점`}
                    </button>
                    <button disabled={busy} onClick={() => solve(null)}>
                      정답만 공개 (점수 없음)
                    </button>
                  </div>
                  {remaining === 1 && <div className="hint">마지막 낱말입니다. 정답 처리 후 공개 화면에 정답이 표시되고, 위의 「Stage 1 완료」로 Stage 2로 이어집니다.</div>}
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

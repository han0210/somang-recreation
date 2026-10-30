/**
 * 진행자 화면 (노트북).
 * 모든 조작은 store.dispatch(명령)으로만 이뤄지고, 규칙 검증은 엔진이 한다.
 * 버튼 비활성화는 편의일 뿐이며, 잘못된 명령이 들어와도 엔진이 거부한다.
 * 저장소는 로컬(즉시 처리) 또는 서버(Edge Function 왕복) 모드일 수 있어 결과를 await한다.
 */
import { GAME_TITLE } from '../shared/branding';
import { useState, useSyncExternalStore } from 'react';
import { currentQuestion, isAnswerRevealed, nextStageId, validateCommand } from '../game/engine';
import type { GameCommand, GameContext } from '../game/types';
import type { OperatorStore } from './operatorStore';
import { PixelAvatar } from '../shared/PixelAvatar';

interface Props {
  store: OperatorStore;
  ctx: GameContext;
  compact?: boolean; // 데모 한 화면 모드
}

export function HostPanel({ store, ctx, compact }: Props) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const state = store.getState();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const question = currentQuestion(state, ctx);
  const q = view.question;
  const answerRevealed = isAnswerRevealed(state);
  // 같은 스테이지에 다음 문제가 없으면 다음 스테이지 출발(START_STAGE), 마지막 스테이지면 게임 종료
  const canNext = validateCommand(state, { type: 'NEXT_QUESTION' }, ctx).ok;
  const upcomingStage = nextStageId(ctx, state.stageId);

  const send = async (cmd: GameCommand, success?: string) => {
    const r = await store.dispatch(cmd);
    setMessage(r.ok ? (success ? { text: success, error: false } : null) : { text: r.error, error: true });
  };

  const nameOf = (id: string) => ctx.participants.find((p) => p.id === id)?.name ?? id;
  const recentGrants = [...state.grants].reverse().slice(0, 12);
  // 공개 화면 QR 패널 표시 여부 (운영자 화면 기준 마지막 지시; 공개 화면은 새로 열면 기본 표시)
  const [qrShown, setQrShown] = useState(true);

  const onParticipantClick = (id: string, boarded: boolean) => {
    if (view.phase === 'lobby') send(boarded ? { type: 'UNBOARD', participantId: id } : { type: 'BOARD', participantId: id });
    else if (view.phase === 'playing') {
      if (!boarded) send({ type: 'BOARD', participantId: id }, `${nameOf(id)} 입장 처리`);
      else send({ type: 'GRANT_EXP', participantId: id }, `${nameOf(id)} +${q?.exp ?? 0} EXP`);
    }
  };

  return (
    <div className={`host ${compact ? 'compact' : ''}`}>
      <header className="host-header">
        <div>
          <strong><span lang="en">{GAME_TITLE}</span> · 진행자 화면</strong>
          <span className="host-phase">
            {view.phase === 'lobby' && '로비 (입장 대기)'}
            {view.phase === 'playing' && `STAGE ${view.stage?.id} ${view.stage?.title} · ${view.questionIndex + 1}/${view.totalQuestions}`}
            {view.phase === 'finished' && '게임 종료'}
          </span>
        </div>
        <div className="host-header-actions">
          {!compact && <button onClick={() => window.open('../display/', 'somang-display')}>공개 화면 창 열기</button>}
          {/* 브라우저 confirm 대신 2단계 버튼: 실수 클릭 방지 + 모든 환경에서 동작 */}
          {confirmReset ? (
            <>
              <button className="danger" onClick={async () => { setConfirmReset(false); await store.reset(); setMessage({ text: '게임을 초기화했습니다.', error: false }); }}>
                정말 초기화 (모든 EXP 삭제)
              </button>
              <button onClick={() => setConfirmReset(false)}>취소</button>
            </>
          ) : (
            <button className="danger" onClick={() => setConfirmReset(true)}>초기화</button>
          )}
        </div>
      </header>

      {message && <div className={`toast ${message.error ? 'error' : ''}`}>{message.text}</div>}

      <section className="host-controls">
        {view.phase === 'lobby' && (
          <>
            <button className="primary" onClick={() => send({ type: 'START_GAME' })}>▶ 모험 시작 (구원열차 출발)</button>
            <button onClick={async () => {
              for (const p of ctx.participants) {
                if (!state.boarded[p.id]) await store.dispatch({ type: 'BOARD', participantId: p.id });
              }
            }}>전원 입장 (데모)</button>
            <button onClick={() => { const next = !qrShown; setQrShown(next); store.setQrVisible(next); }}>
              {qrShown ? '공개 화면 QR 숨기기' : '공개 화면 QR 보이기'}
            </button>
            <span className="hint">참가자 카드를 누르면 입장 처리/입장 취소 (참가자는 QR → 로비 → 포털로 직접 입장)</span>
          </>
        )}
        {view.phase === 'playing' && (
          <>
            <button onClick={() => send({ type: 'REVEAL_HINT' })} disabled={!q || q.hintsRevealed >= q.maxHints}>
              힌트 공개 ({q?.hintsRevealed ?? 0}/{q?.maxHints ?? 0})
            </button>
            <button className="accent" onClick={() => send({ type: 'REVEAL_ANSWER' })} disabled={answerRevealed}>
              정답 공개
            </button>
            {canNext ? (
              <button className="primary" onClick={() => send({ type: 'NEXT_QUESTION' })}>다음 문제 ▶ (버스 출발)</button>
            ) : upcomingStage !== null ? (
              <button className="primary" onClick={() => send({ type: 'START_STAGE', stageId: upcomingStage })}>STAGE {upcomingStage} 출발 ▶</button>
            ) : (
              <button className="primary" onClick={() => send({ type: 'FINISH_GAME' })}>🏁 게임 종료 · 순위 발표</button>
            )}
            <button onClick={() => store.skipTravel()}>이동 건너뛰기</button>
          </>
        )}
        {view.phase === 'finished' && <span className="hint">프로젝터에 최종 순위가 표시되고 있습니다.</span>}
      </section>

      {view.phase === 'playing' && question && (
        <section className="host-question">
          <div className="hq-prompt">Q{view.questionIndex + 1}. {question.prompt}</div>
          {q?.maskedName && <div>화면 표시: <b>{q.maskedName}</b></div>}
          <div className="hq-answer">정답(진행자만 보임): <b>{question.answer}</b> {answerRevealed ? '· 공개됨' : '· 비공개'}</div>
        </section>
      )}

      <section className="host-grid">
        {view.participants.map((p) => (
          <button
            key={p.id}
            className={`pcard ${p.boarded ? 'boarded' : ''} ${p.correctThisQuestion ? 'correct' : ''}`}
            onClick={() => onParticipantClick(p.id, p.boarded)}
            disabled={view.phase === 'finished'}
            title={view.phase === 'playing' ? '클릭하면 EXP 지급' : '클릭하면 입장 처리/입장 취소'}
          >
            <PixelAvatar spec={p.avatar} width="28px" />
            <span className="pcard-name">{p.name}</span>
            <span className="pcard-meta">
              {p.boarded ? `Lv.${p.level} · ${p.exp}` : '미입장'}
              {p.correctThisQuestion && ' ✓'}
            </span>
          </button>
        ))}
      </section>

      <section className="host-log">
        <div className="log-title">EXP 지급 기록 (최근 12건)</div>
        {recentGrants.length === 0 && <div className="hint">아직 지급 기록이 없습니다.</div>}
        {recentGrants.map((g) => (
          <div key={g.id} className={`log-row ${g.revoked ? 'revoked' : ''}`}>
            <span>#{g.id} {nameOf(g.participantId)} +{g.amount} ({g.questionId})</span>
            {!g.revoked ? (
              <button onClick={() => send({ type: 'REVOKE_GRANT', grantId: g.id }, `${nameOf(g.participantId)} 지급 취소`)}>취소</button>
            ) : <span className="hint">취소됨</span>}
          </div>
        ))}
      </section>
    </div>
  );
}

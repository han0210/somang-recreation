/**
 * 운영자 Stage 2 「기억의 도서관」 조작 (진행자 화면 안, UI_UX.md 13.3 O-05).
 *
 * 흐름: 미션 브리핑 → [게임 시작] → 문제 표시 (객관식: 보기 4개, 정답은 이 화면에만 ✓ / 주관식: 정답·판정 안내는 이 화면에만) → 참가자가 손들고 말로 답함 →
 *       (선택) [타이머 시작] → [정답 공개] → 아래 참가자 카드를 눌러 정답자마다 점수 지급 → [다음 문제] → 반복.
 * 마지막 문제는 정답 공개 후 [기억의 문 열기]를 2단계로 확인하면 스테이지가 완료되고, 완료 연출 → 블랙아웃 뒤 바로 다음 스테이지로 이어진다 (2026-11-14)
 * (엔진 NEXT_QUESTION clears, 한 번만 기록). 타이머는 정보 표시용이라 점수·진행에 영향이 없다 (D4).
 * 버튼 비활성화는 편의일 뿐, 규칙은 엔진·서버(game-command 운영자 권한)가 다시 검사한다.
 */
import { stageHeading, stageLabel } from '../game/stageNames';
import { useEffect, useState } from 'react';
import { currentQuestion, isAnswerRevealed, nextStageId, stageQuestions, validateCommand } from '../game/engine';
import type { PublicView } from '../game/publicView';
import { timerView } from '../game/timer';
import type { GameCommand, GameContext, GameState, QuestionOperatorGuide } from '../game/types';
import { formatTimer } from '../projector/stage2Layout';
import { isShortAnswer } from '../game/stage2';

interface Props {
  view: PublicView;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
  /** 앞 스테이지 완료 연출 → 블랙아웃이 공개 화면에 나오는 중 (HostPanel이 계산, 2026-11-14): 이 동안 「게임 시작」을 막는다 (편의일 뿐 규칙은 엔진이 검사) */
  handoffActive?: boolean;
}

export function LibraryPanel({ view, state, ctx, send, handoffActive = false }: Props) {
  const [busy, setBusy] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmManual, setConfirmManual] = useState(false);
  const run = async (cmd: GameCommand, success?: string) => {
    if (busy) return; // 연타 방지 (서버도 중복·순서를 다시 검사한다)
    setBusy(true);
    try { await send(cmd, success); } finally { setBusy(false); }
  };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (state.timer?.runningSince == null) return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [state.timer?.runningSince]);

  if (view.stagePhase === 'briefing') {
    return (
      <section className="xw-op">
        <div className="xw-op-briefing">
          <b>{view.stage && stageHeading(view.stage.id, view.stage.title)}</b> 미션 브리핑이 공개 화면에 표시되고 있습니다.
          <button className="primary" disabled={busy || handoffActive} onClick={() => run({ type: 'BEGIN_STAGE' }, '게임 시작!')}>{handoffActive ? '앞 스테이지 완료 연출 중…' : '▶ 게임 시작'}</button>
        </div>
      </section>
    );
  }

  const question = currentQuestion(state, ctx);
  const list = state.stageId !== null ? stageQuestions(ctx, state.stageId) : [];
  const index = question ? list.findIndex((q) => q.id === question.id) : -1;
  const revealed = isAnswerRevealed(state);
  const isLast = index >= 0 && index === list.length - 1;
  const canNext = validateCommand(state, { type: 'NEXT_QUESTION' }, ctx).ok;
  const upcoming = nextStageId(ctx, state.stageId);
  const t = timerView(state.timer, ctx.config.timerDefaultMs, now);
  const correctNow = state.grants.filter((g) => !g.revoked && g.questionId === question?.id);
  const nameOf = (id: string) => ctx.participants.find((p) => p.id === id)?.name ?? id;

  return (
    <section className="xw-op lib-op">
      <div className="xw-op-progress">
        {view.stage && stageHeading(view.stage.id, view.stage.title)} · 문제 <b>{index + 1} / {list.length}</b>
        {question && ` · ${isShortAnswer(question) ? '주관식' : question.kind === 'image' ? '이미지 문제 (객관식)' : '객관식'} · 정답 +${view.question?.points ?? 0}점`}
        {question?.operatorGuide?.topic && ` · ${question.operatorGuide.topic}`}
      </div>
      {question ? (
        <div className="lib-op-q">
          <div className="lib-op-prompt">{question.prompt}</div>
          {question.imageUrl && <div className="hint">이미지: {question.imageUrl}</div>}
          {question.choices ? (
            <ol className="lib-op-choices">
              {question.choices.map((c, i) => (
                <li key={i} className={c === question.answer ? 'correct' : ''}>{i + 1}. {c}{c === question.answer ? ' ✓ 정답 (운영자만 보임)' : ''}</li>
              ))}
            </ol>
          ) : isShortAnswer(question) ? (
            <div className="lib-op-short">주관식 · 정답 <b className="correct">{question.answer}</b> <span className="hint">(운영자만 보임 · 참가자가 말로 답하면 판정해 점수 지급)</span></div>
          ) : <div className="xw-op-member">이 문제에는 4지선다 보기가 없습니다 (콘텐츠 확인 필요). 정답: <b>{question.answer}</b></div>}
          <OperatorGuide guide={question.operatorGuide} />
          <div className="hint">정답 {revealed ? '· 공개됨' : '· 비공개'}{correctNow.length > 0 && ` · 지급: ${correctNow.map((g) => nameOf(g.participantId)).join(', ')}`}</div>
        </div>
      ) : <div className="hint">진행 중인 문제가 없습니다.</div>}

      <div className="xw-op-actions">
        <button className="accent" disabled={busy || revealed || !question} onClick={() => run({ type: 'REVEAL_ANSWER' }, '정답 공개')}>정답 공개</button>
        <span className="hint">아래 참가자 카드에서 정답자를 누르면 바로 정답 공개 + 점수 지급 (Stage 1처럼). 다른 정답자도 카드로 추가 지급, 취소는 아래 기록에서</span>
      </div>

      <div className="xw-op-actions">
        <span>타이머 <b className={t.timeUp ? 'lib-op-timeup' : ''}>{t.timeUp ? '시간 종료' : formatTimer(t.remainingMs)}</b> (정보 표시용)</span>
        <button disabled={busy || t.running || t.timeUp} onClick={() => run({ type: 'START_TIMER' })}>시작</button>
        <button disabled={busy || !t.running} onClick={() => run({ type: 'PAUSE_TIMER' })}>일시정지</button>
        <button disabled={busy} onClick={() => run({ type: 'RESET_TIMER' })}>리셋 ({Math.round(ctx.config.timerDefaultMs / 1000)}초)</button>
      </div>

      <div className="xw-op-actions">
        {!isLast && (
          <button className="primary" disabled={busy || !canNext} onClick={() => run({ type: 'NEXT_QUESTION' })}>다음 문제 ▶</button>
        )}
        {isLast && canNext && (confirmFinish ? (
          <>
            <button className="primary" disabled={busy} onClick={() => { setConfirmFinish(false); void run({ type: 'NEXT_QUESTION' }, '기억의 문이 열렸습니다'); }}>
              정말 완료 · {upcoming !== null ? `${stageLabel(upcoming)}로 바로 이어짐` : '스테이지 완료'}
            </button>
            <button onClick={() => setConfirmFinish(false)}>취소</button>
          </>
        ) : <button className="primary" disabled={busy} onClick={() => setConfirmFinish(true)}>마지막 문제 완료 · 기억의 문 열기 ▶</button>)}
        {isLast && !canNext && <span className="hint">마지막 문제입니다. 정답을 공개하면 스테이지를 완료할 수 있습니다.</span>}
      </div>

      {upcoming !== null && (
        <div className="xw-op-actions recovery">
          {confirmManual ? (
            <>
              <button className="danger" onClick={() => { setConfirmManual(false); void run({ type: 'START_STAGE', stageId: upcoming }); }}>정말 수동 시작 (Stage {view.stage?.id} 미완료, 단계 사이 로비 없음)</button>
              <button onClick={() => setConfirmManual(false)}>취소</button>
            </>
          ) : <button onClick={() => setConfirmManual(true)}>복구: {stageLabel(upcoming)} 수동 시작</button>}
        </div>
      )}
    </section>
  );
}

/** 운영자 전용 판정 안내 (인정 표기·판정 기준·메모). 공개 화면에는 보내지 않는다 */
function OperatorGuide({ guide }: { guide?: QuestionOperatorGuide }) {
  if (!guide || (!guide.acceptedAnswers?.length && !guide.rules?.length && !guide.note)) return null;
  return (
    <div className="lib-op-guide">
      <b>판정 안내 (운영자 전용)</b>
      <ul>
        {guide.acceptedAnswers?.length ? <li>인정 표기: {guide.acceptedAnswers.join(' / ')}</li> : null}
        {guide.rules?.map((r, i) => <li key={i}>{r}</li>)}
        {guide.note && <li>메모: {guide.note}</li>}
      </ul>
    </div>
  );
}

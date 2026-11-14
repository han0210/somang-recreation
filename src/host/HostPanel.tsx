/**
 * 진행자 화면 (노트북).
 * 모든 조작은 store.dispatch(명령)으로만 이뤄지고, 규칙 검증은 엔진이 한다.
 * 버튼 비활성화는 편의일 뿐이며, 잘못된 명령이 들어와도 엔진이 거부한다.
 * 저장소는 로컬(즉시 처리) 또는 서버(Edge Function 왕복) 모드일 수 있어 결과를 await한다.
 */
import { stageHeading, stageLabel } from '../game/stageNames';
import { GAME_TITLE } from '../shared/branding';
import { useRef, useState, useSyncExternalStore } from 'react';
import { currentQuestion, isAnswerRevealed, isIneligible, nextStageId, roomAwardOptions, validateCommand } from '../game/engine';
import type { Difficulty, GameCommand, GameContext, GameState } from '../game/types';
import type { OperatorStore } from './operatorStore';
import { PixelAvatar } from '../shared/PixelAvatar';
import { CrosswordPanel } from './CrosswordPanel';
import { LibraryPanel } from './LibraryPanel';
import { libraryAwardCommands } from './libraryAward';
import { useStageHandoff } from '../projector/useStageHandoff';
import { isLibraryStage } from '../game/stage2';
import { TransitPanel } from './TransitPanel';
import { PhotoRoomPanel } from './PhotoRoomPanel';
import { SeasonsRoomPanel } from './SeasonsRoomPanel';
import { EndingPanel, FinalRoomPanel } from './FinalRoomPanel';
import { Stage3Panel } from './Stage3Panel';
import { advanceStage3, type Stage3Jump, stage3JumpTarget } from './stage3Jump';
import { participantStatus, PARTICIPANT_STATUS_LABEL, summarizeParticipants } from './participantStatus';

interface Props {
  store: OperatorStore;
  ctx: GameContext;
  compact?: boolean; // 데모 한 화면 모드
}

/** 로컬 모드(휴대폰 목록 없음)용 고정 getter: 항상 같은 값이라 다시 그리지 않는다 */
const noDevices = (): undefined => undefined;

export function HostPanel({ store, ctx, compact }: Props) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  // 휴대폰 연결 목록(서버 모드): 바뀌면 카드 상태를 다시 그린다. 로컬 모드는 undefined
  const devices = useSyncExternalStore(store.subscribe, store.getDevices ?? noDevices);
  const state = store.getState();
  const summary = summarizeParticipants(ctx.participants.map((p) => p.id), state.boarded, devices);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  // 스테이지 사이 전환 (2026-11-14): 공개 화면의 완료 연출 → 블랙아웃 동안 다음 스테이지 「게임 시작」을 잠깐 막는다.
  // 스테이지마다 바뀌는 패널은 새로 그려져 전환을 볼 수 없으므로 여기(계속 그려지는 진행자 화면)에서 본다
  const handoff = useStageHandoff(view);
  const question = currentQuestion(state, ctx);
  const q = view.question;
  const answerRevealed = isAnswerRevealed(state);
  // 같은 스테이지에 다음 문제가 없으면 다음 스테이지 시작(START_STAGE), 마지막 스테이지면 게임 종료
  const canNext = validateCommand(state, { type: 'NEXT_QUESTION' }, ctx).ok;
  const upcomingStage = nextStageId(ctx, state.stageId);
  // 단계 사이 로비 (2026-11-06): 스테이지 완료 후 다음 스테이지 브리핑을 시작할 때까지
  const transit = view.phase === 'playing' && view.stagePhase === 'transit' ? view.transit ?? null : null;
  // Stage 1 십자말: 참가자 카드는 점수를 바로 주지 않고 '정답자 선택'만 한다 (정답 처리 버튼으로 확정)
  const crossword = view.phase === 'playing' && view.stageMode === 'crossword' && !transit;
  // Stage 2 기억의 도서관: 전용 조작 패널 (보기 4개·정답 표시·타이머·마지막 문제 완료)
  const library = view.phase === 'playing' && isLibraryStage(view.stage) && !transit;
  // Stage 3 Room 1: 공개 상태에 사진 방이 있으면 운영자 전용 설정(정답 포함)으로 조작 패널을 연다
  const photoRoom = view.phase === 'playing' && !transit && view.escape?.photoRoom
    ? ctx.escape?.photoRooms?.find((r) => r.id === view.escape!.photoRoom!.id) ?? null : null;
  // Stage 3 ROOM 2: 장치 방 (공개 상태 + 운영자 전용 설정)
  const seasonsView = view.phase === 'playing' && !transit ? view.escape?.seasonsRoom ?? null : null;
  const seasonsRoom = seasonsView ? ctx.escape?.seasonsRooms?.find((r) => r.id === seasonsView.id) ?? null : null;
  // Stage 3 ROOM 3 · 엔딩 광장
  const finalView = view.phase === 'playing' && !transit ? view.escape?.finalRoom ?? null : null;
  const finalRoom = finalView ? ctx.escape?.finalRooms?.find((r) => r.id === finalView.id) ?? null : null;
  const roomAwards = roomAwardOptions(state, ctx);
  const plaza = view.phase === 'playing' && !transit && !!view.escape?.plaza;
  const [respondent, setRespondent] = useState<string | null>(null);
  const [confirmManualDepart, setConfirmManualDepart] = useState(false);

  const send = async (cmd: GameCommand, success?: string) => {
    const r = await store.dispatch(cmd);
    setMessage(r.ok ? (success ? { text: success, error: false } : null) : { text: r.error, error: true });
  };

  /**
   * Stage 3 「다음」 (2026-11-14): 방 사이 전환 장면 없이 다음 방(멈출 단계)까지 한 칸씩 이어서 보낸다.
   * Stage3Panel·ROOM 1·ROOM 2 패널의 다음 버튼이 함께 쓴다. 진행 가능 여부는 첫 칸을 기존 규칙으로 확인한다.
   */
  const stage3Target = state.escape && ctx.escape ? stage3JumpTarget(ctx.escape.steps, state.escape.stepIndex, (ctx.escape.finalRooms ?? []).map((r) => r.chapterId)) : null;
  const stage3Jump: Stage3Jump | null = state.escape && ctx.escape && stage3Target !== null ? (() => {
    const from = state.escape.stepIndex;
    const title = ctx.escape.steps[stage3Target]!.title;
    const check = validateCommand(state, { type: 'ESCAPE_ADVANCE', toStep: from + 1 }, ctx, Date.now());
    return {
      title,
      blocked: check.ok ? null : check.error,
      run: async () => {
        const r = await advanceStage3((cmd) => store.dispatch(cmd), from, stage3Target);
        if (r) setMessage(r.ok ? { text: `다음: ${title}`, error: false } : { text: r.error, error: true });
      },
    };
  })() : null;

  const nameOf = (id: string) => ctx.participants.find((p) => p.id === id)?.name ?? id;
  const recentGrants = [...state.grants].reverse().slice(0, 12);
  // 공개 화면 QR 패널 표시 여부 (운영자 화면 기준 마지막 지시; 공개 화면은 새로 열면 기본 표시)
  const [qrShown, setQrShown] = useState(true);

  /**
   * Stage 2 정답자 클릭 (2026-11-14, Stage 1처럼): 공개 전이면 정답 공개 → 점수 지급을 이어서, 공개 뒤면 점수 지급만.
   * 지급할 수 없는 사람이면 정답을 공개하지 않고 이유만 보여 준다. 앞 명령이 거절되면 뒤 명령은 보내지 않는다.
   */
  const awardInLibrary = async (id: string) => {
    const plan = libraryAwardCommands(state, ctx, id);
    if (!plan.ok) { setMessage({ text: plan.error, error: true }); return; }
    for (const cmd of plan.commands) {
      const r = await store.dispatch(cmd);
      if (!r.ok) { setMessage({ text: r.error, error: true }); return; }
    }
    setMessage({ text: `${plan.commands.length > 1 ? '정답 공개 · ' : ''}${nameOf(id)} +${q?.points ?? 0}점`, error: false });
  };

  const onParticipantClick = (id: string, boarded: boolean) => {
    if (view.phase === 'lobby') send(boarded ? { type: 'UNBOARD', participantId: id } : { type: 'BOARD', participantId: id });
    else if (view.phase === 'playing') {
      if (!boarded) send({ type: 'BOARD', participantId: id }, `${nameOf(id)} 입장 처리`);
      else if (transit) return; // 단계 사이 로비: 점수 지급 없음, 입구 입장은 참가자 휴대폰으로만
      else if (crossword) setRespondent(respondent === id ? null : id);
      else if (library) void awardInLibrary(id);
      else if (roomAwards) return;
      else send({ type: 'GRANT_EXP', participantId: id }, `${nameOf(id)} +${q?.points ?? 0}점`);
    }
  };

  return (
    <div className={`host ${compact ? 'compact' : ''}`}>
      <header className="host-header">
        <div>
          <strong><span lang="en">{GAME_TITLE}</span> · 진행자 화면</strong>
          <span className="host-phase">
            {view.phase === 'lobby' && '로비 (입장 대기)'}
            {view.phase === 'playing' && !transit && view.stage && `${stageHeading(view.stage.id, view.stage.title)} · ${view.questionIndex + 1}/${view.totalQuestions}`}
            {transit && `단계 사이 로비 · ${stageLabel(transit.fromStageId)} 완료 → ${stageHeading(transit.toStageId, transit.toTitle)}`}
            {view.phase === 'finished' && '게임 종료'}
          </span>
        </div>
        <div className="host-header-actions">
          {!compact && <button onClick={() => window.open('../display/', 'somang-display')}>공개 화면 창 열기</button>}
          {/* 브라우저 confirm 대신 2단계 버튼: 실수 클릭 방지 + 모든 환경에서 동작 */}
          {confirmReset ? (
            <>
              <button className="danger" onClick={async () => { setConfirmReset(false); await store.reset(); setMessage({ text: '게임을 초기화했습니다.', error: false }); }}>
                정말 초기화 (모든 점수 삭제)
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
            <button className="primary" onClick={() => send({ type: 'START_GAME' })}>▶ 모험 시작 (소망호 출발)</button>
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
        {crossword && (
          <>
            <span className="hint">Stage 1 십자말 진행 중 — 힌트는 연관 회원이 말로 줍니다 (디지털 힌트 없음).</span>
            {/* 복구용 수동 시작: 평소에는 모든 낱말을 풀고 「Stage 1 완료」를 누르면 바로 다음 스테이지로 이어진다 (2026-11-14) */}
            {upcomingStage !== null && (confirmManualDepart ? (
              <>
                <button className="danger" onClick={() => { setConfirmManualDepart(false); void send({ type: 'START_STAGE', stageId: upcomingStage }); }}>정말 수동 시작 (Stage 1 미완료로 넘어감)</button>
                <button onClick={() => setConfirmManualDepart(false)}>취소</button>
              </>
            ) : <button onClick={() => setConfirmManualDepart(true)}>복구: {stageLabel(upcomingStage)} 수동 시작</button>)}
          </>
        )}
        {transit && (
          <button onClick={() => { const next = !qrShown; setQrShown(next); store.setQrVisible(next); }}>
            {qrShown ? '공개 화면 QR 숨기기' : '공개 화면 QR 보이기'}
          </button>
        )}
        {view.phase === 'playing' && !transit && !!view.escape && (
          <span className="hint">Stage 3 방탈출 — 아래 Stage 3 패널로 진행합니다 (점수 없음, 최종 순위 발표는 엔딩 광장에서).</span>
        )}
        {view.phase === 'playing' && !transit && !crossword && !library && !view.escape && (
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
              <button className="primary" onClick={() => send({ type: 'START_STAGE', stageId: upcomingStage })}>{stageLabel(upcomingStage)} 시작 ▶</button>
            ) : (
              <button className="primary" onClick={() => send({ type: 'FINISH_GAME' })}>🏁 게임 종료 · 순위 발표</button>
            )}
            <button onClick={() => store.skipTravel()}>이동 건너뛰기</button>
          </>
        )}
        {view.phase === 'finished' && <span className="hint">프로젝터에 최종 순위가 표시되고 있습니다.</span>}
      </section>

      {crossword && (
        <CrosswordPanel view={view} state={state} ctx={ctx} send={async (cmd, ok) => { await send(cmd, ok); }}
          respondent={respondent} setRespondent={setRespondent} />
      )}

      {transit && <TransitPanel view={view} transit={transit} send={async (cmd, ok) => { await send(cmd, ok); }} />}

      {view.phase === 'playing' && !transit && view.escape && <Stage3Panel view={view} state={state} ctx={ctx} jump={stage3Jump} />}
      {finalRoom && finalView && <FinalRoomPanel room={finalRoom} view={finalView} state={state} ctx={ctx} send={async (cmd, ok) => { await send(cmd, ok); }} />}
      {plaza && <EndingPanel view={view} send={async (cmd, ok) => { await send(cmd, ok); }} />}
      {seasonsRoom && seasonsView && <SeasonsRoomPanel room={seasonsRoom} view={seasonsView} state={state} ctx={ctx} send={async (cmd, ok) => { await send(cmd, ok); }} jump={stage3Jump} />}
      {roomAwards && <RoomScoreControls key={roomAwards.roomId} scope={roomAwards} state={state} ctx={ctx} send={send} />}
      {photoRoom && <PhotoRoomPanel room={photoRoom} state={state} ctx={ctx} send={async (cmd, ok) => { await send(cmd, ok); }} jump={stage3Jump} />}
      {library && <LibraryPanel view={view} state={state} ctx={ctx} send={async (cmd, ok) => { await send(cmd, ok); }} handoffActive={!!handoff} />}

      {view.phase === 'playing' && !transit && !crossword && !library && question && (
        <section className="host-question">
          <div className="hq-prompt">Q{view.questionIndex + 1}. {question.prompt}</div>
          {q?.maskedName && <div>화면 표시: <b>{q.maskedName}</b></div>}
          <div className="hq-answer">정답(진행자만 보임): <b>{question.answer}</b> {answerRevealed ? '· 공개됨' : '· 비공개'}</div>
        </section>
      )}

      <div className="host-roster-summary" aria-live="polite">
        참가자 {summary.total}명 · 포털 입장 {summary.entered}
        {summary.connected !== null && <> · 휴대폰 연결 {summary.connected} (로비 대기 {summary.lobby})</>}
      </div>
      <section className="host-grid">
        {view.participants.map((p) => {
          const status = participantStatus({ boarded: p.boarded, connected: devices ? p.id in devices : undefined });
          return (
          <button
            key={p.id}
            className={`pcard ${p.boarded ? 'boarded' : ''} ${status === 'lobby' ? 'in-lobby' : ''} ${p.correctThisQuestion ? 'correct' : ''} ${crossword && respondent === p.id ? 'respondent' : ''} ${crossword && question && isIneligible(question, p.id) ? 'ineligible' : ''}`}
            onClick={() => onParticipantClick(p.id, p.boarded)}
            disabled={view.phase === 'finished' || (!!roomAwards && p.boarded)}
            title={crossword ? (question && isIneligible(question, p.id) ? '이 낱말의 연관 회원 (득점 불가, 구두 힌트 가능)' : '클릭하면 정답자로 선택') : roomAwards ? (p.boarded ? undefined : '클릭하면 입장 처리') : view.phase === 'playing' ? '클릭하면 점수 지급' : '클릭하면 입장 처리/입장 취소'}
          >
            <PixelAvatar spec={p.avatar} width="28px" />
            <span className="pcard-name">{p.name}</span>
            <span className="pcard-meta">
              {p.boarded ? `${p.points}점${p.rank !== null && p.points > 0 ? ` · ${p.rank}위` : ''}` : PARTICIPANT_STATUS_LABEL[status]}
              {transit && p.boarded && (p.enteredNext ? ' · 입구 입장' : ' · 로비')}
              {p.correctThisQuestion && ' ✓'}
            </span>
          </button>
          );
        })}
      </section>

      <section className="host-log">
        <div className="log-title">점수 지급 기록 (최근 12건)</div>
        {recentGrants.length === 0 && <div className="hint">아직 지급 기록이 없습니다.</div>}
        {recentGrants.map((g) => (
          <div key={g.id} className={`log-row ${g.revoked ? 'revoked' : ''}`}>
            <span>#{g.id} {nameOf(g.participantId)} {g.amount >= 0 ? '+' : ''}{g.amount}점 ({g.questionId})</span>
            {!g.revoked ? (
              <button onClick={() => send({ type: 'REVOKE_GRANT', grantId: g.id }, `${nameOf(g.participantId)} 지급 취소`)}>취소</button>
            ) : <span className="hint">취소됨</span>}
          </div>
        ))}
      </section>
    </div>
  );
}

function RoomScoreControls({ scope, state, ctx, send }: {
  scope: NonNullable<ReturnType<typeof roomAwardOptions>>;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
}) {
  const [participantId, setParticipantId] = useState('');
  const [puzzleId, setPuzzleId] = useState(scope.puzzles[0]?.id ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const choices = (['normal', 'easy', 'hard'] as const).filter((tier, index, tiers) =>
    tiers.findIndex((other) => ctx.config.expByDifficulty[other] === ctx.config.expByDifficulty[tier]) === index);
  const command: GameCommand = { type: 'GRANT_EXP', participantId, roomAward: { roomId: scope.roomId, puzzleId, difficulty } };
  const check = validateCommand(state, command, ctx);
  const grant = async () => {
    if (submitting.current || !check.ok) return;
    submitting.current = true;
    setBusy(true);
    try {
      const name = ctx.participants.find((p) => p.id === participantId)?.name;
      await send(command, `${name} +${ctx.config.expByDifficulty[difficulty]}점`);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <details className="host-log">
      <summary>점수 지급</summary>
      <div className="host-controls">
        <label>퍼즐 <select value={puzzleId} onChange={(e) => setPuzzleId(e.target.value)} disabled={busy}>
          {scope.puzzles.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select></label>
        <label>참가자 <select value={participantId} onChange={(e) => setParticipantId(e.target.value)} disabled={busy}>
          <option value="">선택</option>
          {ctx.participants.filter((p) => state.boarded[p.id]).map((p) => <option key={p.id} value={p.id}>{p.name} · {state.exp[p.id] ?? 0}점</option>)}
        </select></label>
        <label>점수 <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)} disabled={busy}>
          {choices.map((tier) => <option key={tier} value={tier}>{ctx.config.expByDifficulty[tier]}점</option>)}
        </select></label>
        <button type="button" onClick={() => void grant()} disabled={busy || !check.ok}>{busy ? '지급 중…' : '지급 확정'}</button>
        {participantId && !check.ok && <span className="hint">{check.error}</span>}
      </div>
    </details>
  );
}

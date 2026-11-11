/**
 * 운영자 FINAL STAGE · ROOM 3 「마지막 약속」 패널 + 엔딩 광장 패널.
 *
 * - ROOM 3: 공개 화면과 같은 그림(FinalRoomBoard)을 클릭해 조작 → ESCAPE_MECH. 판정은 서버 엔진.
 *   (양옆 8단 밸브 회로 2개 → 가운데 HOPE 이중 고리 3클릭. 클릭에는 화면이 본 상태를 함께 보내 늦게 온 클릭은 서버가 거부)
 *   풀리면 초대장이 공개되고, 운영자가 「엔딩 광장으로」(ESCAPE_ADVANCE → 엔딩 단계)를 눌러야 광장으로 간다 (자동 이동 없음).
 * - 엔딩 광장: 참가자는 휴대폰으로 움직이고, 운영자는 관찰자(캐릭터 없음).
 *   단체 사진 카운트다운 시작 / 재개(ESCAPE_PHOTO), 그리고 「최종 순위 표시」 ON/OFF(ESCAPE_RANKING):
 *   순위는 엔딩 광장 위에 겹쳐 보일 뿐 장면이 바뀌지 않는다 (2026-11-10, 예전 FINISH_GAME 화면 전환 대체).
 */
import { useState } from 'react';
import { type FinalAction, type FinalRoom, finalPuzzleIds, HOPE_START, type PublicFinalRoom, validateFinalRoom } from '../game/finalRoom';
import type { PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameState } from '../game/types';
import { FinalRoomBoard } from '../projector/FinalRoomBoard';
import { usePhotoPhase } from '../shared/photoPhase';

type Send = (cmd: GameCommand, success?: string) => Promise<void>;

export function FinalRoomPanel({ room, view, state, ctx, send }: { room: FinalRoom; view: PublicFinalRoom; state: GameState; ctx: GameContext; send: Send }) {
  const es = state.escape;
  const [busy, setBusy] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  if (!es || !ctx.escape) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const act = (action: FinalAction) => void run({ type: 'ESCAPE_MECH', roomId: room.id, action });
  const ids = finalPuzzleIds(room);
  const report = validateFinalRoom(room);
  const nextStep = ctx.escape.steps[es.stepIndex + 1];
  const hint = (id: string, list: string[], label: string, unlocked: boolean) => {
    const level = es.hintLevels[id] ?? 0;
    return (
      <button key={id} disabled={busy || !unlocked || level >= list.length || es.solvedPuzzleIds.includes(id)}
        onClick={() => void run({ type: 'ESCAPE_REVEAL_HINT', puzzleId: id, level: level + 1 }, `${label} 힌트 공개`)}>
        {label} 힌트 {level}/{list.length}
      </button>
    );
  };
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        FINAL STAGE · ROOM 3 {room.title} · {view.solved ? <b>완료 · 초대장 공개 중</b> : view.hope.active ? <b>가운데 HOPE 이중 고리 · 남은 회전 {view.hope.clicksLeft}</b> : <b>양옆 회로 (소망의 기록 · 시작의 기록)</b>}
      </div>
      {report.errors.length > 0 && <div className="lib-op-guide pr-op-pending"><b>설정 오류</b><ul>{report.errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      <div className="sr-op-stage"><FinalRoomBoard room={view} onAction={act} busy={busy} /></div>
      <div className="xw-op-actions sr-op-meta">
        {room.locks.map((l) => hint(ids.lock(l.id), room.hints.locks[l.id] ?? [], l.recordLabel, true))}
        {hint(ids.rings, room.hints.hope ?? [], 'HOPE 고리', view.hope.active)}
        <label className="hint"><input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} /> 정답 보기 (운영자만)</label>
      </div>
      {showAnswers && (
        <div className="hint">
          {room.locks.map((l) => `${l.recordLabel} [${[...l.code].join(', ')}]`).join(' · ')}
          {' · '}HOPE: 안쪽 {(8 - HOPE_START.inner) % 8}번 + 바깥쪽 {(8 - HOPE_START.outer) % 8}번 (순서 자유)
        </div>
      )}
      <div className="xw-op-actions">
        <button className="primary" disabled={busy || !view.solved || nextStep?.kind !== 'ending'}
          onClick={() => void run({ type: 'ESCAPE_ADVANCE', toStep: es.stepIndex + 1 }, '엔딩 광장으로 이동')}>
          엔딩 광장으로 ▶
        </button>
        <span className="hint">{view.solved ? '초대장을 충분히 보여 준 뒤 눌러 주세요 (자동으로 넘어가지 않음).' : '가운데 HOPE를 바로 세우면 문이 열리고 초대장이 나옵니다.'}</span>
      </div>
    </section>
  );
}

export function EndingPanel({ view, send }: { view: PublicView; send: Send }) {
  const plaza = view.escape?.plaza ?? null;
  const phase = usePhotoPhase(plaza?.photo);
  const [busy, setBusy] = useState(false);
  if (!plaza) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const boarded = view.participants.filter((p) => p.boarded).length;
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        엔딩 광장 · 참가자 {boarded}명이 휴대폰으로 움직일 수 있습니다 (운영자는 관찰자) ·{' '}
        <b>{phase.kind === 'free' ? '자유 이동' : phase.kind === 'countdown' ? `단체 사진 ${phase.secondsLeft}초 전` : '단체 사진 · 멈춤'}</b>
      </div>
      <div className="xw-op-actions">
        <button className="primary" disabled={busy || phase.kind !== 'free'} onClick={() => void run({ type: 'ESCAPE_PHOTO', action: 'start' }, '단체 사진 카운트다운 시작')}>📸 단체 사진 카운트다운</button>
        <button disabled={busy || phase.kind === 'free'} onClick={() => void run({ type: 'ESCAPE_PHOTO', action: 'resume' }, '다시 자유 이동')}>
          {phase.kind === 'countdown' ? '카운트다운 취소' : '다시 움직이기'}
        </button>
        <span className="hint">캐릭터 자리는 옮기지 않습니다. 0이 되면 그 자리에서 멈춥니다.</span>
      </div>
      <div className="xw-op-actions">
        <span>최종 순위 표시</span>
        <div className="frk-toggle" role="group" aria-label="최종 순위 표시">
          <button className={!plaza.rankingVisible ? 'primary' : ''} aria-pressed={!plaza.rankingVisible} disabled={busy || !plaza.rankingVisible}
            onClick={() => void run({ type: 'ESCAPE_RANKING', visible: false }, '최종 순위 숨김')}>OFF</button>
          <button className={plaza.rankingVisible ? 'primary' : ''} aria-pressed={plaza.rankingVisible} disabled={busy || plaza.rankingVisible}
            onClick={() => void run({ type: 'ESCAPE_RANKING', visible: true }, '최종 순위 표시')}>ON</button>
        </div>
        <span className="hint">{plaza.rankingVisible ? '프로젝터: 엔딩 광장 위에 최종 순위 표시 중' : '프로젝터: 엔딩 광장만 보임'} · 장면·캐릭터 자리·단체 사진은 그대로입니다.</span>
      </div>
    </section>
  );
}

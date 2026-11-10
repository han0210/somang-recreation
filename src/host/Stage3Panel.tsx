/**
 * 운영자 STAGE 3 「사라진 종착역」 공용 진행 패널.
 * - 지금 단계(12단계 중 몇 번째)·이야기 문구, 「다음 단계 ▶」(ESCAPE_ADVANCE). 방을 풀기 전에는 엔진이 진행을 막는다.
 * - Stage 3 사진(ROOM 1 가면 사진·원본, ROOM 2 사계절 사진)을 이 컴퓨터 브라우저에 미리 불러오기 (서버로 보내지 않음).
 * 방 안의 조작은 각 방 패널(PhotoRoomPanel·SeasonsRoomPanel·FinalRoomPanel)이 맡는다.
 */
import { stageHeading } from '../game/stageNames';
import { useState } from 'react';
import { validateCommand } from '../game/engine';
import { classifyPhotoRef } from '../shared/localPhotos';
import type { PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameState } from '../game/types';
import { LocalPhotoLoader } from './SeasonsRoomPanel';

type Send = (cmd: GameCommand, success?: string) => Promise<void>;

/** 대본 전체에서 이 컴퓨터에 불러와야 하는 사진 키 (local:키) */
export function stage3LocalPhotoKeys(ctx: GameContext): string[] {
  const refs = [
    ...(ctx.escape?.photoRooms ?? []).flatMap((r) => [r.maskedPhotoUrl, r.revealedPhotoUrl]),
    ...(ctx.escape?.seasonsRooms ?? []).flatMap((r) => r.photos.map((p) => p.url)),
  ];
  return [...new Set(refs.flatMap((r) => { const c = classifyPhotoRef(r); return c.kind === 'local' ? [c.key.toLowerCase()] : []; }))];
}

export function Stage3Panel({ view, state, ctx, send }: { view: PublicView; state: GameState; ctx: GameContext; send: Send }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const e = view.escape;
  const es = state.escape;
  if (!e || !es || !ctx.escape) return null;
  const next = ctx.escape.steps[es.stepIndex + 1];
  const cmd: GameCommand = { type: 'ESCAPE_ADVANCE', toStep: es.stepIndex + 1 };
  const check = validateCommand(state, cmd, ctx, Date.now());
  const run = async () => { setBusy(true); setConfirm(false); try { await send(cmd, '다음 단계'); } finally { setBusy(false); } };
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        {stageHeading(3)} · 단계 <b>{e.step.index + 1} / {e.step.total}</b> · {e.step.title}{e.chapter ? ` (챕터 ${e.chapter.order})` : ''}
      </div>
      <div className="hint">{e.step.narration}</div>
      <LocalPhotoLoader keys={stage3LocalPhotoKeys(ctx)} />
      <div className="xw-op-actions">
        {next && (confirm ? (
          <>
            <button className="primary" disabled={busy || !check.ok} onClick={() => void run()}>정말 다음 단계: {next.title}</button>
            <button onClick={() => setConfirm(false)}>취소</button>
          </>
        ) : <button className="primary" disabled={busy || !check.ok} onClick={() => setConfirm(true)}>다음 단계 ▶ {next.title}</button>)}
        {!check.ok && next && <span className="hint">{check.error}</span>}
        {!next && <span className="hint">마지막 단계(엔딩 광장)입니다. 아래 엔딩 패널에서 단체 사진·최종 순위 발표를 진행하세요.</span>}
      </div>
    </section>
  );
}

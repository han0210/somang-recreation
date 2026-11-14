/**
 * 운영자 STAGE 3 「사라진 종착역」 공용 진행 패널.
 * - 지금 단계(12단계 중 몇 번째)·이야기 문구, 「다음 ▶」: 다음 방까지 사이 단계를 이어서 진행 (2026-11-14, stage3Jump). 방을 풀기 전에는 엔진이 진행을 막는다.
 * - Stage 3 사진(ROOM 1 가면 사진·원본, ROOM 2 사계절 사진)을 이 컴퓨터 브라우저에 미리 불러오기 (서버로 보내지 않음).
 * 방 안의 조작은 각 방 패널(PhotoRoomPanel·SeasonsRoomPanel·FinalRoomPanel)이 맡는다.
 */
import { stageHeading } from '../game/stageNames';
import { useState } from 'react';
import { classifyPhotoRef } from '../shared/localPhotos';
import type { PublicView } from '../game/publicView';
import type { GameContext, GameState } from '../game/types';
import { LocalPhotoLoader } from './SeasonsRoomPanel';
import type { Stage3Jump } from './stage3Jump';

/** 대본 전체에서 이 컴퓨터에 불러와야 하는 사진 키 (local:키) */
export function stage3LocalPhotoKeys(ctx: GameContext): string[] {
  const refs = [
    ...(ctx.escape?.photoRooms ?? []).flatMap((r) => [r.maskedPhotoUrl, r.revealedPhotoUrl]),
    ...(ctx.escape?.seasonsRooms ?? []).flatMap((r) => r.photos.map((p) => p.url)),
  ];
  return [...new Set(refs.flatMap((r) => { const c = classifyPhotoRef(r); return c.kind === 'local' ? [c.key.toLowerCase()] : []; }))];
}

export function Stage3Panel({ view, state, ctx, jump }: { view: PublicView; state: GameState; ctx: GameContext; jump: Stage3Jump | null }) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const e = view.escape;
  const es = state.escape;
  if (!e || !es || !ctx.escape) return null;
  const run = async () => { if (!jump) return; setBusy(true); setConfirm(false); try { await jump.run(); } finally { setBusy(false); } };
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        {stageHeading(3)} · 단계 <b>{e.step.index + 1} / {e.step.total}</b> · {e.step.title}{e.chapter ? ` (챕터 ${e.chapter.order})` : ''}
      </div>
      <div className="hint">{e.step.narration}</div>
      <LocalPhotoLoader keys={stage3LocalPhotoKeys(ctx)} />
      <div className="xw-op-actions">
        {jump && (confirm ? (
          <>
            <button className="primary" disabled={busy || !!jump.blocked} onClick={() => void run()}>정말 다음: {jump.title}</button>
            <button onClick={() => setConfirm(false)}>취소</button>
          </>
        ) : <button className="primary" disabled={busy || !!jump.blocked} onClick={() => setConfirm(true)}>다음 ▶ {jump.title}</button>)}
        {jump?.blocked && <span className="hint">{jump.blocked}</span>}
        {jump && !jump.blocked && <span className="hint">방 사이 장면 없이 문이 닫혔다가 다음 방에서 열립니다</span>}
        {!jump && <span className="hint">마지막 단계(엔딩 광장)입니다. 아래 엔딩 패널에서 단체 사진·최종 순위 발표를 진행하세요.</span>}
      </div>
    </section>
  );
}

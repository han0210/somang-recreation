/**
 * 운영자: 단계 사이 로비 상태판 (2026-11-06 승인, 진행자 화면 안).
 *
 * 스테이지를 완료하면 모두 자동으로 단계 사이 로비에 들어오고, 참가자는 각자 휴대폰으로 오른쪽 입구에 들어간다.
 * 운영자는 관찰만 하다가 [STAGE n 브리핑 시작](기존 START_STAGE 권한)을 누른다 → 기존 브리핑 → [게임 시작](BEGIN_STAGE).
 * 로비에 남은 사람이 있어도 시작할 수 있고(모두 들어올 때까지 기다리는 규칙 없음), 남은 사람은 함께 다음 스테이지로 들어가 점수 자격을 유지한다.
 * 개별 입장 처리·취소 버튼은 두지 않는다 (2026-11-06 미승인). 접속 끊김 표시는 지원하지 않는다 (위치 정보는 공개 화면에만 잠깐 있음).
 * 버튼 비활성화는 편의일 뿐, 규칙은 엔진·서버(game-command 운영자 권한)가 다시 검사한다.
 */
import { stageHeading, stageLabel } from '../game/stageNames';
import { useState } from 'react';
import type { PublicTransit, PublicView } from '../game/publicView';
import type { GameCommand } from '../game/types';

interface Props {
  view: PublicView;
  transit: PublicTransit;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
}

/** 참가자(boarded)를 입구 입장 / 로비에 남음으로 나눈다 (순수 함수, 좌석 순) */
export function transitRoster(view: Pick<PublicView, 'participants'>): { entered: string[]; waiting: string[]; notJoined: number } {
  const joined = view.participants.filter((p) => p.boarded);
  return {
    entered: joined.filter((p) => p.enteredNext).map((p) => p.name),
    waiting: joined.filter((p) => !p.enteredNext).map((p) => p.name),
    notJoined: view.participants.length - joined.length,
  };
}

export function TransitPanel({ view, transit, send }: Props) {
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const { entered, waiting, notJoined } = transitRoster(view);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setConfirm(false);
    try { await send({ type: 'START_STAGE', stageId: transit.toStageId }, `${stageLabel(transit.toStageId)} 브리핑 시작`); } finally { setBusy(false); }
  };
  return (
    <section className="xw-op transit-op">
      <div className="xw-op-progress">
        <b>단계 사이 로비</b> · {stageLabel(transit.fromStageId)} 완료 → 다음: <b>{stageHeading(transit.toStageId, transit.toTitle)}</b>
        {' '}· 입구 입장 <b>{entered.length} / {entered.length + waiting.length}</b>
      </div>
      <div className="transit-lists">
        <div><span className="hint">입구로 들어감 ({entered.length})</span><div className="transit-names">{entered.join(', ') || '—'}</div></div>
        <div><span className="hint">로비에 있음 ({waiting.length})</span><div className="transit-names">{waiting.join(', ') || '—'}</div></div>
      </div>
      {notJoined > 0 && <div className="hint">아직 참가하지 않은 명단 {notJoined}명: 휴대폰으로 접속하면 이 로비에서 시작합니다.</div>}
      <div className="xw-op-actions">
        {confirm ? (
          <>
            <button className="primary" disabled={busy} onClick={() => void start()}>정말 시작 · 로비의 {waiting.length}명도 함께 이동</button>
            <button onClick={() => setConfirm(false)}>취소</button>
          </>
        ) : (
          <button className="primary" disabled={busy} onClick={() => (waiting.length > 0 ? setConfirm(true) : void start())}>
            ▶ {stageLabel(transit.toStageId)} 브리핑 시작
          </button>
        )}
        <span className="hint">브리핑이 나온 뒤 「게임 시작」으로 미션을 시작합니다. 참가자 입장은 각자 휴대폰으로만 합니다.</span>
      </div>
    </section>
  );
}

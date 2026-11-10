/**
 * STAGE 3 · ROOM 3 「마지막 약속」 화면 (공개 화면·운영자 공용, onAction이 있으면 운영자 조작).
 *
 *  ┌ 소망의 봉인 (숫자 고리) ┐ ┌ 가운데 장치: 봉인됨 → 기억의 조각 (두 기록의 숫자 조각) ┐ ┌ 시작의 봉인 (숫자 고리) ┐
 *  풀리면 → 초대장 (11월 21일 — 소망부 마지막 교제)
 *
 * 공개 상태(PublicFinalRoom)만 그린다: 열리지 않은 번호·정답 조각 자리·최종 숫자(풀기 전)는 없다.
 * 캐릭터는 움직이지 않는다 (방탈출 장면). 연출은 표시일 뿐이고 판정은 서버 엔진이 한다.
 * 그림은 CSS 픽셀 테두리 임시 디자인 (ROOM 2와 같은 목재·금테·양피지 톤).
 */
import { useEffect, useRef, useState } from 'react';
import type { FinalAction, PublicFinalRoom } from '../game/finalRoom';
import { RingLock } from './RingLock';

interface Props {
  room: PublicFinalRoom;
  onAction?: (action: FinalAction) => void;
  busy?: boolean;
}

export function FinalRoomBoard({ room, onAction, busy }: Props) {
  const act = onAction && !busy ? onAction : undefined;
  const openFx = useJustBecameTrue(room.tilesActive, 1400);
  const solvedFx = useJustBecameTrue(room.solved, 1800);
  const [left, right] = room.locks;
  return (
    <div className={`sr-screen fr-screen${act ? ' operable' : ''}`}>
      <header className="sr-top">
        <span className="sr-tag">FINAL STAGE · ROOM 3</span>
        <span className="sr-title">{room.title}</span>
        <span className="sr-inv">{room.locks.map((l) => l.open && <span key={l.id} className="sr-chip">{l.title} 해제</span>)}</span>
      </header>
      {left && <LockPanel lock={left} side="left" act={act} hints={room.hints.locks[left.id] ?? []} />}
      {right && <LockPanel lock={right} side="right" act={act} hints={room.hints.locks[right.id] ?? []} />}
      <section className={`fr-core${room.tilesActive ? ' active' : ''}${openFx ? ' fx' : ''}`}>
        {!room.tilesActive ? (
          <div className="fr-sealed">
            <div className="fr-seal-ring"><span>✦</span></div>
            <p>두 봉인이 모두 풀리면<br />가운데 장치가 열립니다</p>
          </div>
        ) : <TilePuzzle room={room} act={act} />}
      </section>
      {room.solved && room.invitation && <Invitation room={room} animating={solvedFx} />}
    </div>
  );
}

function LockPanel({ lock, side, act, hints }: { lock: PublicFinalRoom['locks'][number]; side: 'left' | 'right'; act?: (a: FinalAction) => void; hints: string[] }) {
  return (
    <section className={`fr-side ${side}${lock.open ? ' open' : ''}`}>
      <h3>{lock.title}</h3>
      <p className="fr-clue">{lock.clue}</p>
      <RingLock compact rings={lock.rings} open={lock.open} wrong={!lock.open && lock.lastWrong !== null && lock.lastWrong === lock.rings.join('')}
        onTurn={act ? (index, delta) => act({ kind: 'ring', lock: lock.id, index, delta }) : undefined} />
      {lock.open ? <p className="fr-ok">봉인 해제!</p>
        : lock.lastWrong !== null && lock.lastWrong === lock.rings.join('') ? <p className="fr-bad">열리지 않습니다</p> : null}
      {act && !lock.open && <button type="button" className="sr-btn primary" onClick={() => act({ kind: 'unlock', lock: lock.id })}>잠금 해제</button>}
      {!lock.open && <Hints list={hints} />}
    </section>
  );
}

function TilePuzzle({ room, act }: { room: PublicFinalRoom; act?: (a: FinalAction) => void }) {
  const picked = (lock: string, index: number) => room.selected.findIndex((t) => t.lock === lock && t.index === index);
  return (
    <div className="fr-tiles">
      <h3>기억의 조각</h3>
      <p className="fr-tile-clue">{room.tileClue}</p>
      {room.locks.map((l) => (
        <div key={l.id} className="fr-record">
          <span className="fr-record-label">{l.recordLabel}</span>
          <div className="fr-record-row">
            {(l.record ?? []).map((d, i) => {
              const order = picked(l.id, i);
              return (
                <button key={i} type="button" className={`fr-tile${order >= 0 ? ' picked' : ''}`} disabled={!act || room.solved}
                  onClick={() => act?.({ kind: 'tile', lock: l.id, index: i })} aria-label={`${l.recordLabel} ${i + 1}번째 조각 ${d}`}>
                  {d}{order >= 0 && <i>{order + 1}</i>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className={`fr-slots${room.lastTilesWrong ? ' wrong' : ''}`}>
        {[0, 1].map((i) => <span key={i} className="fr-slot">{room.selected[i]?.digit ?? ''}</span>)}
      </div>
      {room.lastTilesWrong && <p className="fr-bad">조각이 맞지 않습니다. 다시 찾아보세요.</p>}
      {act && !room.solved && (
        <div className="fr-actions">
          <button type="button" className="sr-btn" onClick={() => act({ kind: 'resetTiles' })}>초기화</button>
          <button type="button" className="sr-btn primary" onClick={() => act({ kind: 'confirmTiles' })}>맞추기</button>
        </div>
      )}
      <Hints list={room.hints.tiles} />
    </div>
  );
}

function Invitation({ room, animating }: { room: PublicFinalRoom; animating: boolean }) {
  const inv = room.invitation!;
  return (
    <div className={`fr-invite${animating ? ' animating' : ''}`} role="status">
      <div className="fr-confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.15}s` }} />)}</div>
      <div className="fr-invite-card">
        {room.finalNumber && <div className="fr-final-number">{room.finalNumber}</div>}
        <h2>{inv.title}</h2>
        <p className="fr-invite-msg">{inv.message.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</p>
        <p className="fr-invite-call">{inv.call}</p>
      </div>
    </div>
  );
}

function Hints({ list }: { list: string[] }) {
  if (list.length === 0) return null;
  return <ol className="fr-hints">{list.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>;
}

function useJustBecameTrue(value: boolean, ms: number): boolean {
  const prev = useRef<boolean | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = value;
    if (was === false && value) {
      setOn(true);
      const t = window.setTimeout(() => setOn(false), ms);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [value, ms]);
  return on;
}

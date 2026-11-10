/**
 * STAGE 3 · ROOM 2 「사계절의 봉인」 화면.
 *
 * 같은 그림을 공개 화면(조작 없음)과 운영자 화면(onAction이 있으면 클릭 가능)이 함께 쓴다.
 * 그리는 정보는 공개 상태(PublicSeasonsRoom)뿐이다 — 사진 계절·정답 순서·메달 목표·비밀번호는 여기에 없다.
 * 참가자 캐릭터는 움직이지 않는다 (고정된 방 장면 + 장치 화면 전환).
 *
 *  사진 화면:  사진 액자 4개 (두 번 클릭 = 맞바꾸기) / 아래 계절 문양 다이얼 (클릭 = 다음 계절) / 환경 단서 / 열쇠·상자
 *  메달 화면:  판 위 메달 4개 (클릭 = 시계 방향 90°) / 단서 / [초기화] [숫자 고리로 돌아가기]
 *  자물쇠 화면: 숫자 고리 4개 (▲▼) / [잠금 해제] [뒤로가기]
 *
 * 연출(찰칵·회전·자물쇠 열림)은 표시일 뿐이며 판정은 서버 엔진 상태가 정한다.
 */
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicSeasonsRoom, SeasonsAction } from '../game/seasonsRoom';
import { SEASON_LABEL } from '../game/seasonsRoom';
import { usePhotoSrc } from '../shared/localPhotos';
import { BoxIcon, KeyIcon, Medallion, MEDAL_GROOVE_Y, SeasonIcon } from './seasonsArt';

interface Props {
  room: PublicSeasonsRoom;
  /** 운영자 화면에서만: 클릭을 장치 조작 명령으로 보낸다. 없으면 보기 전용(공개 화면) */
  onAction?: (action: SeasonsAction) => void;
  busy?: boolean;
}

export function SeasonsRoomBoard({ room, onAction, busy }: Props) {
  const act = onAction && !busy ? onAction : undefined;
  const fx = useJustBecameTrue(room.photosSolved);
  const lockFx = useJustBecameTrue(room.completed);
  return (
    <div className={`sr-screen view-${room.view}${act ? ' operable' : ''}`}>
      <header className="sr-top">
        <span className="sr-tag">FINAL STAGE · ROOM 2</span>
        <span className="sr-title">{room.title}</span>
        <span className="sr-inv">
          {room.keyTaken && !room.boxOpened && <span className="sr-chip"><KeyIcon size={10} /> 열쇠</span>}
          {room.boxOpened && <span className="sr-chip">상자 열림</span>}
          {room.medallionsSolved && <span className="sr-chip">메달 해제</span>}
        </span>
      </header>
      {room.view === 'photos' && <PhotosView room={room} act={act} fx={fx} />}
      {room.view === 'medallions' && <MedallionsView room={room} act={act} />}
      {room.view === 'lock' && <LockView room={room} act={act} />}
      {(room.completed || lockFx) && <ExitOverlay animating={lockFx} />}
    </div>
  );
}

// ───────────────────────── 사진 ─────────────────────────

function PhotosView({ room, act, fx }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void; fx: boolean }) {
  return (
    <>
      <section className={`sr-photos${room.photosSolved ? ' solved' : ''}${fx ? ' fx' : ''}`}>
        {room.photos.map((p) => (
          <div key={p.slot} className="sr-slot">
            <button type="button" className={`sr-frame${room.selectedSlot === p.slot ? ' selected' : ''}`}
              disabled={!act || room.photosSolved} onClick={() => act?.({ kind: 'photo', slot: p.slot })}
              aria-label={`사진 ${p.label}${room.selectedSlot === p.slot ? ' (선택됨)' : ''}`}>
              <FramePhoto url={p.url} label={p.label} />
              <span className="sr-frame-label">{p.label}</span>
            </button>
            <button type="button" className="sr-dial" disabled={!act || room.photosSolved}
              onClick={() => act?.({ kind: 'symbol', slot: p.slot })} aria-label={`문양 ${SEASON_LABEL[room.symbols[p.slot]!]}`}>
              <span key={room.symbols[p.slot]} className="sr-dial-face"><SeasonIcon season={room.symbols[p.slot]!} size={52} /></span>
            </button>
          </div>
        ))}
      </section>
      <p className="sr-plaque">{room.clues.photos}</p>
      {act && !room.photosSolved && <p className="sr-op-tip">사진 두 장을 차례로 누르면 자리를 바꿉니다 · 문양을 누르면 다음 계절로 돌아갑니다</p>}
      {room.photosSolved && (
        <section className="sr-reward">
          {!room.keyTaken ? (
            <button type="button" className="sr-key" disabled={!act} onClick={() => act?.({ kind: 'takeKey' })}>
              <KeyIcon size={44} /><span>{act ? '열쇠 줍기' : '숨겨진 열쇠가 나타났다!'}</span>
            </button>
          ) : (
            <button type="button" className="sr-box" disabled={!act} onClick={() => act?.({ kind: 'openBox' })}>
              <BoxIcon open={false} size={70} /><span>{act ? '열쇠로 상자 열기' : '잠긴 퍼즐 상자'}</span>
            </button>
          )}
        </section>
      )}
      <Hints list={room.hints.photos} />
    </>
  );
}

/** 액자 사진: local:키(이 컴퓨터 브라우저에 불러온 사진) 또는 주소. 없으면 「준비 중」 */
function FramePhoto({ url, label }: { url: string | null; label: string }) {
  const src = usePhotoSrc(url);
  if (!src) return <span className="sr-missing">사진 {label}<small>준비 중</small></span>;
  return <img src={src} alt={`사진 ${label}`} draggable={false} />;
}

// ───────────────────────── 메달 ─────────────────────────

function MedallionsView({ room, act }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void }) {
  const rotations = useClockwise(room.medallions.map((m) => m.angle));
  return (
    <>
      <section className="sr-plate" style={{ '--groove': MEDAL_GROOVE_Y } as CSSProperties}>
        <div className="sr-groove" />
        {room.medallions.map((m, i) => (
          <div key={i} className="sr-medal-slot">
            <span className="sr-pointer">▼</span>
            <button type="button" className="sr-medal-btn" disabled={!act} onClick={() => act?.({ kind: 'medallion', index: i })}
              aria-label={`메달 ${i + 1} 돌리기`}>
              <Medallion season={m.season} rotation={rotations[i] ?? m.angle} solved={room.medallionsSolved && m.angle === 0} />
            </button>
          </div>
        ))}
      </section>
      <p className="sr-plaque">{room.clues.medallions}</p>
      {act && (
        <div className="sr-actions">
          <button type="button" className="sr-btn" onClick={() => act({ kind: 'resetMedallions' })}>초기화</button>
          {room.medallionsSolved && <button type="button" className="sr-btn primary" onClick={() => act({ kind: 'view', to: 'lock' })}>숫자 고리로 돌아가기 ▶</button>}
        </div>
      )}
      <Hints list={room.hints.medallions} />
    </>
  );
}

/** 각도가 바뀔 때 항상 시계 방향으로 돌도록 누적 각도를 만든다 (270° → 0°도 +90°) */
function useClockwise(angles: number[]): number[] {
  const acc = useRef<number[] | null>(null);
  if (acc.current === null || acc.current.length !== angles.length) acc.current = [...angles];
  acc.current = acc.current.map((prev, i) => prev + ((((angles[i]! - prev) % 360) + 360) % 360));
  return acc.current;
}

// ───────────────────────── 숫자 고리 자물쇠 ─────────────────────────

function LockView({ room, act }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void }) {
  const wrong = room.lastUnlock && !room.lastUnlock.correct && room.lastUnlock.code === room.rings.join('');
  return (
    <>
      <p className="sr-plaque top">{room.clues.lock}</p>
      <section className={`sr-lock${wrong ? ' wrong' : ''}${room.completed ? ' open' : ''}`}>
        <div className="sr-shackle" />
        <div className="sr-lock-body">
          {room.rings.map((d, i) => (
            <div key={i} className="sr-ring">
              {act && <button type="button" className="sr-ring-btn" onClick={() => act({ kind: 'ring', index: i, delta: 1 })} aria-label={`고리 ${i + 1} 올리기`}>▲</button>}
              <div className="sr-ring-window">
                <span className="sr-ring-ghost">{(d + 9) % 10}</span>
                <span key={d} className="sr-ring-digit">{d}</span>
                <span className="sr-ring-ghost">{(d + 1) % 10}</span>
              </div>
              {act && <button type="button" className="sr-ring-btn" onClick={() => act({ kind: 'ring', index: i, delta: -1 })} aria-label={`고리 ${i + 1} 내리기`}>▼</button>}
            </div>
          ))}
        </div>
      </section>
      {wrong && <p className="sr-wrong">자물쇠가 열리지 않습니다.</p>}
      {act && !room.completed && (
        <div className="sr-actions">
          <button type="button" className="sr-btn" onClick={() => act({ kind: 'view', to: 'medallions' })}>◀ 뒤로가기</button>
          <button type="button" className="sr-btn primary" onClick={() => act({ kind: 'unlock' })}>잠금 해제</button>
        </div>
      )}
      <Hints list={room.hints.lock} />
    </>
  );
}

function Hints({ list }: { list: string[] }) {
  if (list.length === 0) return null;
  return <ol className="sr-hints">{list.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>;
}

function ExitOverlay({ animating }: { animating: boolean }) {
  return (
    <div className={`sr-exit${animating ? ' animating' : ' done'}`} aria-live="polite">
      <div className="sr-exit-leaf left" />
      <div className="sr-exit-leaf right" />
      <div className="sr-exit-text">두 번째 봉인이 풀렸습니다!</div>
    </div>
  );
}

/** 값이 이 화면에서 false → true로 바뀐 순간부터 잠깐 true (새로 연 화면·재접속에서는 연출 없이 결과만) */
function useJustBecameTrue(value: boolean, ms = 2600): boolean {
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

/** 공개 화면용 (조작 없음) */
export function SeasonsRoomScreen({ room }: { room: PublicSeasonsRoom }) {
  return <SeasonsRoomBoard room={room} />;
}

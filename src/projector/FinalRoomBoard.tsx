/**
 * STAGE 3 · ROOM 3 「마지막 약속」 화면 (공개 화면·운영자 공용, onAction이 있으면 운영자 조작).
 *
 *  ┌ 소망의 기록 (8단 밸브 4개) ┐  ┌ 가운데 문: 양옆 봉인 → HOPE 이중 고리 ┐  ┌ 시작의 기록 (8단 밸브 4개) ┐
 *  HOPE 정렬 → 문이 열림 → 초대장 (11월 21일 — 소망부 마지막 교제)
 *
 * 공개 상태(PublicFinalRoom)만 그린다: 회로 목표·밸브별 정답 여부는 없다. 판정은 서버 엔진이 하고, 여기 연출은 표시일 뿐이다.
 * - 밸브: 상태 × 45° 로 관 방향(한쪽 팔)이 돈다 → 8칸이 모두 다른 모양 (0과 4도 다름). 회로가 풀리면 관에 흐름이 켜진다.
 * - HOPE: 한 단어를 안쪽 원판·바깥쪽 고리 두 영역으로 잘라 각각 상태 × 45° 로 돌린다 (0 = 바로 섬).
 *   틀린 시도는 마지막 모습을 잠깐 붉게 보여 준 뒤 처음 상태로 돌아간다 (그동안 운영자 클릭 잠금).
 * 그림: 승인된 ROOM 3 제작 그림이 아직 없어 CSS·SVG 임시 디자인 (ROOM 2 v0와 같은 목재·금테 톤). 콘셉트 PNG는 쓰지 않는다.
 */
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import { type FinalAction, HOPE_CLICKS, type HopeRing, type PublicFinalRoom, VALVE_STATES } from '../game/finalRoom';

interface Props {
  room: PublicFinalRoom;
  onAction?: (action: FinalAction) => void;
  busy?: boolean;
}

const STEP_DEG = 360 / VALVE_STATES; // 45°
/** 틀린 HOPE 모습을 보여 주는 시간 (그동안 클릭 잠금) */
export const HOPE_WRONG_MS = 1600;
/** 문 열림 뒤 초대장이 나오기까지 */
const DOOR_MS = 1800;

export function FinalRoomBoard({ room, onAction, busy }: Props) {
  const wrongFx = useWrongFlash(room.hope.lastWrong);
  const operator = !!onAction; // 버튼 자리는 계속 그리고, 보내는 중(busy)에는 누를 수만 없게
  const act = onAction && !busy ? onAction : undefined;
  const activeFx = useJustBecameTrue(room.hope.active, 1400);
  const solvedFx = useJustBecameTrue(room.solved, DOOR_MS + 1200);
  const [left, right] = room.circuits;
  return (
    <div className={`sr-screen fr-screen${act ? ' operable' : ''}`}>
      <header className="sr-top">
        <span className="sr-tag">FINAL STAGE · ROOM 3</span>
        <span className="sr-title">{room.title}</span>
        <span className="sr-inv">{room.circuits.map((c) => c.open && <span key={c.id} className="sr-chip">{c.seal} 해제</span>)}</span>
      </header>
      {left && <Circuit c={left} side="left" operator={operator} act={act} hints={room.hints.locks[left.id] ?? []} />}
      {right && <Circuit c={right} side="right" operator={operator} act={act} hints={room.hints.locks[right.id] ?? []} />}
      <section className={`fr-core${room.hope.active ? ' active' : ''}${activeFx ? ' fx' : ''}${room.solved ? ' solved' : ''}`}>
        <Door room={room} opening={solvedFx} />
        {room.hope.active && !room.solved && <HopePuzzle room={room} operator={operator} act={wrongFx ? undefined : act} wrong={wrongFx ? room.hope.lastWrong : null} />}
        {room.solved && <HopeDial inner={0} outer={0} state="solved" />}
      </section>
      {room.solved && room.invitation && <Invitation room={room} animating={solvedFx} />}
    </div>
  );
}

// ───────────────────────── 양옆 회로 ─────────────────────────

function Circuit({ c, side, operator, act, hints }: { c: PublicFinalRoom['circuits'][number]; side: 'left' | 'right'; operator: boolean; act?: (a: FinalAction) => void; hints: string[] }) {
  return (
    <section className={`fr-side ${side}${c.open ? ' open' : ''}${c.wrong ? ' wrong' : ''}`}>
      <h3>{c.title}</h3>
      <p className="fr-clue">{c.clue}</p>
      <div className="fr-circuit">
        <span className="fr-pipe" aria-hidden />
        {c.valves.map((v, i) => (
          <button key={i} type="button" className="fr-valve-btn" disabled={!act || c.open}
            onClick={() => act?.({ kind: 'valve', lock: c.id, index: i, from: v })} aria-label={`${c.title} 밸브 ${i + 1} 돌리기 (지금 ${v}칸)`}>
            <Valve state={v} flowing={c.open} />
          </button>
        ))}
      </div>
      {c.open ? <p className="fr-ok">{c.seal} 해제 · 동력 연결됨</p>
        : c.wrong ? <p className="fr-bad">동력이 흐르지 않습니다</p> : null}
      {operator && !c.open && <button type="button" className="sr-btn primary" disabled={!act} onClick={() => act?.({ kind: 'power', lock: c.id })}>동력 연결</button>}
      {!c.open && <Hints list={hints} />}
    </section>
  );
}

/** 8단 밸브: 바깥 눈금 8개 + 상태 방향으로 뻗은 관(한쪽 팔) + 손잡이. 돌 때는 항상 시계 방향 */
function Valve({ state, flowing }: { state: number; flowing: boolean }) {
  const deg = useClockwise(state, VALVE_STATES) * STEP_DEG;
  return (
    <svg className={`fr-valve${flowing ? ' flowing' : ''}`} viewBox="0 0 40 40" aria-hidden>
      <circle cx="20" cy="20" r="18" className="fr-valve-rim" />
      {Array.from({ length: VALVE_STATES }, (_, k) => (
        <rect key={k} x="19.2" y="2.6" width="1.6" height="3" className="fr-valve-tick" transform={`rotate(${k * STEP_DEG} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="13" className="fr-valve-face" />
      <g className="fr-valve-rot" style={{ transform: `rotate(${deg}deg)` }}>
        <rect x="16.5" y="7" width="7" height="13" rx="1" className="fr-valve-conduit" />
        <polygon points="20,4.5 17,9 23,9" className="fr-valve-pointer" />
      </g>
      <circle cx="20" cy="20" r="4.5" className="fr-valve-hub" />
    </svg>
  );
}

// ───────────────────────── 가운데 문 · HOPE ─────────────────────────

function Door({ room, opening }: { room: PublicFinalRoom; opening: boolean }) {
  const [left, right] = room.circuits;
  return (
    <div className={`fr-door${room.solved ? ' open' : ''}${opening ? ' opening' : ''}`} aria-hidden>
      <span className="fr-door-leaf left" />
      <span className="fr-door-leaf right" />
      <span className={`fr-seal left${left?.open ? ' released' : ''}`}>{left?.open ? '◎' : '✦'}</span>
      <span className={`fr-seal right${right?.open ? ' released' : ''}`}>{right?.open ? '◎' : '✦'}</span>
      {!room.hope.active && <p className="fr-door-note">두 기록에 동력이 모두 흐르면<br />가운데 봉인이 깨어납니다</p>}
    </div>
  );
}

function HopePuzzle({ room, operator, act, wrong }: { room: PublicFinalRoom; operator: boolean; act?: (a: FinalAction) => void; wrong: PublicFinalRoom['hope']['lastWrong'] }) {
  const h = room.hope;
  const used = HOPE_CLICKS - h.clicksLeft;
  const turn = (ring: HopeRing) => act?.({ kind: 'hopeRing', ring, attempt: h.attempt, click: used });
  return (
    <div className="fr-hope">
      {/* 틀린 모습은 직전 시도(resetKey = 그 시도 번호)에 이어서 돌고, 끝나면 새 시도 번호로 제자리(처음 상태) */}
      <HopeDial inner={wrong ? wrong.inner : h.inner} outer={wrong ? wrong.outer : h.outer} state={wrong ? 'wrong' : 'live'} resetKey={wrong ? wrong.attempt : h.attempt} />
      <div className="fr-hope-panel">
        <p className="fr-hope-clue">{h.clue}</p>
        <div className="fr-pips" aria-label={`남은 회전 ${wrong ? 0 : h.clicksLeft}번`}>
          {Array.from({ length: HOPE_CLICKS }, (_, i) => <span key={i} className={i < (wrong ? HOPE_CLICKS : used) ? 'used' : ''} />)}
        </div>
        {wrong ? <p className="fr-bad">글자가 맞지 않습니다 · 고리가 처음으로 돌아갑니다</p>
          : <p className="fr-hope-left">남은 회전 {h.clicksLeft} / {HOPE_CLICKS}</p>}
        {operator && (
          <div className="fr-actions">
            <button type="button" className="sr-btn" disabled={!act} onClick={() => turn('inner')}>안쪽 고리 ↻</button>
            <button type="button" className="sr-btn" disabled={!act} onClick={() => turn('outer')}>바깥쪽 고리 ↻</button>
            <button type="button" className="sr-btn" disabled={!act || used === 0} onClick={() => act?.({ kind: 'resetHope' })}>처음으로</button>
          </div>
        )}
        <Hints list={room.hints.hope} />
      </div>
    </div>
  );
}

/**
 * HOPE 이중 고리: 같은 글자 그림을 안쪽 원판(clip r<INNER_R)과 바깥쪽 고리(clip INNER_R≤r)로 나눠 따로 돌린다.
 * 단어는 하나뿐이고(복제 없음) 가운데 글자 부분은 안쪽, 양 끝 글자 부분은 바깥쪽에 걸쳐 있다.
 * resetKey(시도 번호)가 바뀌면 처음 상태로 돌아갈 때는 회전 애니메이션 없이 제자리로 (시계 방향 누적 끊기).
 */
function HopeDial({ inner, outer, state, resetKey = 0 }: { inner: number; outer: number; state: 'live' | 'wrong' | 'solved'; resetKey?: number }) {
  const innerDeg = useClockwise(inner, 8, resetKey) * STEP_DEG;
  const outerDeg = useClockwise(outer, 8, resetKey) * STEP_DEG;
  const uid = useId().replace(/:/g, '');
  const word = <text x="0" y="0" className="fr-hope-word" textAnchor="middle" dominantBaseline="central">HOPE</text>;
  return (
    <svg className={`fr-dial ${state}`} viewBox="-120 -120 240 240" role="img" aria-label={state === 'solved' ? 'HOPE (바로 섬)' : 'HOPE 이중 고리'}>
      <defs>
        <clipPath id={`fr-in-${uid}`}><circle r={INNER_R} /></clipPath>
        <clipPath id={`fr-out-${uid}`}><path d={`M-${OUTER_R},0a${OUTER_R},${OUTER_R} 0 1,0 ${OUTER_R * 2},0a${OUTER_R},${OUTER_R} 0 1,0 -${OUTER_R * 2},0Z M-${INNER_R},0a${INNER_R},${INNER_R} 0 1,1 ${INNER_R * 2},0a${INNER_R},${INNER_R} 0 1,1 -${INNER_R * 2},0Z`} clipRule="evenodd" fillRule="evenodd" /></clipPath>
      </defs>
      <circle r={OUTER_R + 8} className="fr-dial-rim" />
      <g className="fr-dial-rot outer" style={{ transform: `rotate(${outerDeg}deg)` }}>
        <g clipPath={`url(#fr-out-${uid})`}><circle r={OUTER_R} className="fr-dial-outer" />{word}</g>
        {Array.from({ length: 8 }, (_, k) => <rect key={k} x="-1.5" y={-OUTER_R} width="3" height="7" className="fr-dial-tick" transform={`rotate(${k * 45})`} />)}
      </g>
      <g className="fr-dial-rot inner" style={{ transform: `rotate(${innerDeg}deg)` }}>
        <g clipPath={`url(#fr-in-${uid})`}><circle r={INNER_R} className="fr-dial-inner" />{word}</g>
      </g>
      <circle r={INNER_R} className="fr-dial-seam" />
    </svg>
  );
}
const INNER_R = 50;
const OUTER_R = 104;

// ───────────────────────── 초대장 ─────────────────────────

function Invitation({ room, animating }: { room: PublicFinalRoom; animating: boolean }) {
  const inv = room.invitation!;
  return (
    <div className={`fr-invite${animating ? ' animating' : ''}`} role="status" style={{ '--fr-door-ms': `${DOOR_MS}ms` } as CSSProperties}>
      <div className="fr-confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.15}s` }} />)}</div>
      <div className="fr-invite-card">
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

// ───────────────────────── 연출 도우미 ─────────────────────────

/**
 * 상태(0..n-1) → 누적 칸 수. 한 칸씩 늘면 시계 방향으로 이어서 돈다 (7 → 0도 +1칸).
 * resetKey가 바뀌면(틀린 HOPE 시도 뒤 처음 상태) 누적을 끊고 제자리로 놓는다.
 */
function useClockwise(state: number, n: number, resetKey = 0): number {
  const ref = useRef<{ acc: number; key: number } | null>(null);
  if (ref.current === null || ref.current.key !== resetKey) ref.current = { acc: state, key: resetKey };
  else {
    const prev = ((ref.current.acc % n) + n) % n;
    ref.current.acc += ((state - prev) % n + n) % n;
  }
  return ref.current.acc;
}

/**
 * 틀린 HOPE 시도가 새로 기록되면 HOPE_WRONG_MS 동안 true (처음 연 화면·재접속에서는 연출 없이 지금 상태만).
 * 렌더 중에 바로 판단한다 → 3번째 클릭의 회전이 처음 상태로 튀지 않고 틀린 모습으로 이어진다.
 */
function useWrongFlash(lastWrong: PublicFinalRoom['hope']['lastWrong']): boolean {
  const seen = useRef<number | null | undefined>(undefined);
  const until = useRef(0);
  const [, rerender] = useState(0);
  const attempt = lastWrong?.attempt ?? null;
  if (seen.current !== undefined && attempt !== null && attempt !== seen.current) until.current = Date.now() + HOPE_WRONG_MS;
  seen.current = attempt;
  const on = Date.now() < until.current;
  useEffect(() => {
    if (!on) return undefined;
    const t = window.setTimeout(() => rerender((n) => n + 1), Math.max(0, until.current - Date.now()) + 20);
    return () => window.clearTimeout(t);
  }, [on, attempt]);
  return on;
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

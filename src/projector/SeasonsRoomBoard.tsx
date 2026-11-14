/**
 * STAGE 3 · ROOM 2 「사계절의 봉인」 화면.
 *
 * 같은 그림을 공개 화면(조작 없음)과 운영자 화면(onAction이 있으면 클릭 가능)이 함께 쓴다.
 * 그리는 정보는 공개 상태(PublicSeasonsRoom)뿐이다 — 사진 계절·정답 순서·메달 목표·비밀번호는 여기에 없다.
 * 참가자 캐릭터는 움직이지 않는다 (고정된 방 장면 + 장치 화면 전환).
 *
 *  PHASE A 사진:  사진 판 창 4개 (두 번 클릭 = 맞바꾸기) / 아래 계절 문양 패 (클릭 = 다음 계절) / 열쇠·상자
 *  PHASE B 메달:  메달 받침 아래 원판 4개 (클릭 = 시계 방향 90°) / [초기화] [숫자 고리로 돌아가기]
 *  PHASE C 자물쇠: 자물쇠 받침 아래 숫자 바퀴 4개 (받침의 ▲ = 올리기, ▼ = 내리기) / [잠금 해제] [뒤로가기]
 *  공통: 방 배경 · 위 가운데 제목 판 · 오른쪽 위 PHASE 배지 · 아래 안내 판 (단계 이름 · 단서 · 힌트/안내)
 *
 * 그림(2026-11-10 승인 콘셉트): public/assets/stage3/room2/approved-concept-v1 (stage3Room2Assets.ts의 ROOM2_CONCEPT_ASSETS · R2C).
 * 1920×1080 설계 캔버스 좌표를 화면 비율(%)로 바꿔 그린다. 판 그림의 창은 투명이고 사진·원판·숫자는 그 아래 층에 앱이 그린다.
 * 글자·숫자·사진은 그림에 없다 (예시 0000 · 세피아 풍경은 시안일 뿐).
 *
 * 연출(찰칵·회전·자물쇠 열림)은 표시일 뿐이며 판정은 서버 엔진 상태가 정한다.
 */
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicSeasonsRoom, Season, SeasonsAction } from '../game/seasonsRoom';
import { SEASON_LABEL } from '../game/seasonsRoom';
import { usePhotoSrc } from '../shared/localPhotos';
import { doorLeafStyle } from './stage3DoorAssets';
import { useCompletionSequence } from './roomCompletion';

/** 출구 문 열림 시간 (CSS .sr-exit 애니메이션 2600ms와 같음) */
const EXIT_DOOR_MS = 2600;
import { BoxIcon, KeyIcon, MEDAL_GROOVE_Y } from './seasonsArt';
import { R2C, R2C_ANCHORS, R2C_MEDAL_INNER, type R2Rect, r2Box, ROOM2_CONCEPT_ASSETS as A } from './stage3Room2Assets';

interface Props {
  room: PublicSeasonsRoom;
  /** 운영자 화면에서만: 클릭을 장치 조작 명령으로 보낸다. 없으면 보기 전용(공개 화면) */
  onAction?: (action: SeasonsAction) => void;
  busy?: boolean;
}

const pct = (v: number) => `${v * 100}%`;
/** 설계 캔버스 rect → 절대 위치 (부모 = 캔버스 전체 또는 지정 rect) */
const at = (r: R2Rect, parent?: R2Rect): CSSProperties => {
  const b = r2Box(r, parent);
  return { left: pct(b.left), top: pct(b.top), width: pct(b.width), height: pct(b.height) };
};

/** 현재 장치 화면 (공개 상태 view에서 바로 정함) */
const PHASE: Record<PublicSeasonsRoom['view'], { code: string; name: string; howTo: string }> = {
  photos: { code: 'PHASE A', name: '사진 액자', howTo: '사진 두 장을 차례로 선택하면 자리를 바꿉니다 · 각 액자 아래 계절 문양은 따로 바꿀 수 있습니다' },
  medallions: { code: 'PHASE B', name: '회전 메달', howTo: '메달은 각각 시계 방향으로 90°씩 돌아갑니다' },
  lock: { code: 'PHASE C', name: '숫자 자물쇠', howTo: '▲ · ▼ 표시로 각 숫자 고리를 한 칸씩 조정합니다' },
};

export function SeasonsRoomBoard({ room, onAction, busy }: Props) {
  const act = onAction && !busy ? onAction : undefined;
  const fx = useJustBecameTrue(room.photosSolved);
  // 완료 순서 (2026-11-14): 완성 비밀번호(열린 자물쇠) → 출구 문 열림 → 열린 뒤 화면
  const finish = useCompletionSequence(room.completed, EXIT_DOOR_MS);
  const wrong = room.view === 'lock' && !!room.lastUnlock && !room.lastUnlock.correct && room.lastUnlock.code === room.rings.join('');
  const phase = PHASE[room.view];
  const clue = room.view === 'photos' ? room.clues.photos : room.view === 'medallions' ? room.clues.medallions : room.clues.lock;
  const hints = room.view === 'photos' ? room.hints.photos : room.view === 'medallions' ? room.hints.medallions : room.hints.lock;
  return (
    <div className={`sr-screen r2 view-${room.view}${act ? ' operable' : ''}${room.completed ? ' completed' : ''}`} style={{ '--r2-chamber': `url(${A.chamber})` } as CSSProperties}>
      <header className="r2-plate r2-title" style={{ ...at(R2C.titlePlate), backgroundImage: `url(${A.titlePlate})` }}>
        <span className="r2-tag">FINAL STAGE · ROOM 2</span>
        <span className="r2-name">{room.title}</span>
      </header>
      <div className="r2-plate r2-badge" style={{ ...at(R2C.phaseBadge), backgroundImage: `url(${A.phaseBadge})` }} title={phase.name}>
        <span>✦ {phase.code} ✦</span>
      </div>
      <div className="r2-inv">
        {room.keyTaken && !room.boxOpened && <span className="r2-chip"><KeyIcon size={10} /> 열쇠</span>}
        {room.boxOpened && <span className="r2-chip">상자 열림</span>}
        {room.medallionsSolved && <span className="r2-chip">메달 해제</span>}
      </div>
      {room.view === 'photos' && <PhotosView room={room} act={act} fx={fx} />}
      {room.view === 'medallions' && <MedallionsView room={room} act={act} />}
      {room.view === 'lock' && <LockView room={room} act={act} wrong={wrong} />}
      <section className="r2-plate r2-plaque" style={{ ...at(R2C.instructionPlaque), backgroundImage: `url(${A.instructionPlaque})` }}>
        <div className="r2-plaque-in">
          <span className="r2-plaque-phase">{phase.name}</span>
          <p className="r2-clue">{clue}</p>
          {wrong ? <p className="r2-sub wrong">자물쇠가 열리지 않습니다.</p>
            : hints.length > 0 ? <ol className="r2-hints">{hints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>
            : <p className="r2-sub">{phase.howTo}</p>}
        </div>
      </section>
      <Actions room={room} act={act} />
      {room.completed && finish !== 'reveal' && <ExitOverlay animating={finish === 'door'} />}
    </div>
  );
}

/** 운영자 조작 버튼 (안내 판 아래 띠). 공개 화면에는 없음 */
function Actions({ room, act }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void }) {
  if (!act) return null;
  if (room.view === 'photos') return null;
  if (room.view === 'medallions') {
    return (
      <div className="r2-actions">
        <button type="button" className="r2-btn" onClick={() => act({ kind: 'resetMedallions' })}>초기화</button>
        {room.medallionsSolved && <button type="button" className="r2-btn primary" onClick={() => act({ kind: 'view', to: 'lock' })}>숫자 고리로 돌아가기 ▶</button>}
      </div>
    );
  }
  if (room.completed) return null;
  return (
    <div className="r2-actions">
      <button type="button" className="r2-btn" onClick={() => act({ kind: 'view', to: 'medallions' })}>◀ 뒤로가기</button>
      <button type="button" className="r2-btn primary" onClick={() => act({ kind: 'unlock' })}>잠금 해제</button>
    </div>
  );
}

// ───────────────────────── 사진 (PHASE A) ─────────────────────────

function PhotosView({ room, act, fx }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void; fx: boolean }) {
  const W = R2C_ANCHORS.photoWindows;
  return (
    <section className={`r2-photos${room.photosSolved ? ' solved' : ''}${fx ? ' fx' : ''}`}>
      {/* 사진은 판 그림의 투명 창 아래, 창마다 잘라서 (사진 비율이 달라도 창 밖으로 나가지 않음) */}
      {room.photos.map((p) => (
        <div key={p.id} className="r2-photo" style={at(W[p.slot]!)}>
          <FramePhoto url={p.url} label={p.label} />
          <span className="r2-frame-label">{p.label}</span>
        </div>
      ))}
      <img className="r2-board-img" src={A.photoBoard} alt="" draggable={false} style={at(R2C.photoBoard)} />
      {room.selectedSlot !== null && R2C_ANCHORS.photoSelections[room.selectedSlot] && (
        <img className="r2-selection" src={A.photoSelection} alt="" draggable={false} style={at(R2C_ANCHORS.photoSelections[room.selectedSlot]!)} />
      )}
      {room.photos.map((p) => {
        const selected = room.selectedSlot === p.slot;
        return (
          <button key={`hit${p.slot}`} type="button" className={`r2-hit r2-frame-hit${selected ? ' selected' : ''}`} style={at(R2C_ANCHORS.photoSelections[p.slot]!)}
            disabled={!act || room.photosSolved} onClick={() => act?.({ kind: 'photo', slot: p.slot })}
            aria-label={`사진 ${p.label}${selected ? ' (선택됨)' : ''}`} />
        );
      })}
      {room.photos.map((p) => {
        const season = room.symbols[p.slot]!;
        return (
          <button key={`d${p.slot}`} type="button" className="r2-hit r2-dial" style={at(R2C_ANCHORS.seasonSlots[p.slot]!)}
            disabled={!act || room.photosSolved} onClick={() => act?.({ kind: 'symbol', slot: p.slot })} aria-label={`문양 ${SEASON_LABEL[season]}`}>
            <img key={season} className="r2-dial-face" src={A.seasons[season]} alt="" draggable={false} />
          </button>
        );
      })}
      {room.photosSolved && (
        <div className="r2-reward">
          {!room.keyTaken ? (
            <button type="button" className="r2-reward-card key" disabled={!act} onClick={() => act?.({ kind: 'takeKey' })}>
              <KeyIcon size={40} /><span>{act ? '열쇠 줍기' : '숨겨진 열쇠가 나타났다!'}</span>
            </button>
          ) : (
            <button type="button" className="r2-reward-card" disabled={!act} onClick={() => act?.({ kind: 'openBox' })}>
              <BoxIcon open={false} size={56} /><span>{act ? '열쇠로 상자 열기' : '잠긴 퍼즐 상자'}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** 액자 사진: local:키(이 컴퓨터 브라우저에 불러온 사진) 또는 주소. 없으면 「준비 중」 */
function FramePhoto({ url, label }: { url: string | null; label: string }) {
  const src = usePhotoSrc(url);
  if (!src) return <span className="r2-missing">사진 {label}<small>준비 중</small></span>;
  return <img src={src} alt={`사진 ${label}`} draggable={false} />;
}

// ───────────────────────── 메달 (PHASE B) ─────────────────────────

function MedallionsView({ room, act }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void }) {
  const rotations = useClockwise(room.medallions.map((m) => m.angle));
  const slots = R2C_ANCHORS.medallionSlots.slice(0, room.medallions.length);
  // 판의 물길 홈: 메달 사이 빈칸에만 (메달 위에는 돌아가는 메달 자신의 홈). 높이 = 메달 중심 + 지름 × MEDAL_GROOVE_Y
  const grooveY = slots.length ? slots[0]![1] + slots[0]![3] / 2 + slots[0]![3] * MEDAL_GROOVE_Y : 0;
  const half = (s: R2Rect) => (s[2] / 2) * Math.sqrt(1 - (2 * MEDAL_GROOVE_Y) ** 2);
  const edges = [R2C_MEDAL_INNER.left, ...slots.flatMap((s) => [s[0] + s[2] / 2 - half(s), s[0] + s[2] / 2 + half(s)]), R2C_MEDAL_INNER.right];
  const grooves = slots.length ? Array.from({ length: slots.length + 1 }, (_, i) => [edges[i * 2]!, edges[i * 2 + 1]!] as const) : [];
  return (
    <section className={`r2-medals${room.medallionsSolved ? ' solved' : ''}`}>
      {room.medallions.map((m, i) => {
        const s = slots[i];
        if (!s) return null;
        return (
          <button key={i} type="button" className="r2-hit r2-medal-btn" disabled={!act} onClick={() => act?.({ kind: 'medallion', index: i })}
            style={at(s)} aria-label={`메달 ${i + 1} 돌리기`}>
            <MedalDisc season={m.season} rotation={rotations[i] ?? m.angle} solved={room.medallionsSolved && m.angle === 0} />
          </button>
        );
      })}
      {/* 고정 받침 (황동 테·다이아몬드). 원판 자리는 뚫려 있다 */}
      <img className="r2-board-img" src={A.medallionMount} alt="" draggable={false} style={at(R2C.medallionMount)} />
      {grooves.map(([x0, x1], i) => (
        <span key={i} className="r2-groove" style={{ left: pct(x0 / 1920), width: pct((x1 - x0) / 1920), top: pct(grooveY / 1080) }} />
      ))}
    </section>
  );
}

/**
 * 돌아가는 원판: 계절 원판 그림 + 기존 규칙의 표시(위쪽 ▲, 아래로 굽은 물길 홈)를 한 층에서 함께 돌린다.
 * 좌표는 기존 Medallion(64 격자)과 같다 — 0°일 때 문양이 바로 서고 홈 양 끝이 판의 홈(MEDAL_GROOVE_Y)과 이어진다.
 */
function MedalDisc({ season, rotation, solved }: { season: Season; rotation: number; solved: boolean }) {
  return (
    <svg className={`r2-medal${solved ? ' solved' : ''}`} viewBox="0 0 64 64" aria-label={`${SEASON_LABEL[season]} 메달`}>
      <g className="r2-medal-rot" style={{ transform: `rotate(${rotation}deg)`, transformOrigin: '32px 32px' }}>
        <image href={A.medallions[season]} x="0" y="0" width="64" height="64" preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />
        <polygon points="32,4.5 27.5,11 36.5,11" fill="#ffe9a8" stroke="#3a2210" strokeWidth="1" />
        <path d="M1 40 L14 40 Q32 56 50 40 L63 40" stroke="#1a0d04" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M1 40 L14 40 Q32 56 50 40 L63 40" stroke={solved ? '#7fd3ff' : '#8a5a2a'} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 각도가 바뀔 때 항상 시계 방향으로 돌도록 누적 각도를 만든다 (270° → 0°도 +90°) */
function useClockwise(angles: number[]): number[] {
  const acc = useRef<number[] | null>(null);
  if (acc.current === null || acc.current.length !== angles.length) acc.current = [...angles];
  acc.current = acc.current.map((prev, i) => prev + ((((angles[i]! - prev) % 360) + 360) % 360));
  return acc.current;
}

// ───────────────────────── 숫자 자물쇠 (PHASE C) ─────────────────────────

function LockView({ room, act, wrong }: { room: PublicSeasonsRoom; act?: (a: SeasonsAction) => void; wrong: boolean }) {
  const state = room.completed ? ' open' : wrong ? ' wrong' : '';
  return (
    <section className={`r2-lock${state}`}>
      {/* 빈 바퀴 면(아래 층) 위에 실제 숫자 → 받침 그림(▲▼ 포함)이 위를 덮는다 */}
      {room.rings.map((d, i) => {
        const s = R2C_ANCHORS.wheelSlots[i];
        if (!s) return null;
        return (
          <div key={i} className="r2-wheel" style={at(s)}>
            <img src={A.wheels[i % A.wheels.length]} alt="" draggable={false} />
            <span key={d} className="r2-wheel-digit">{d}</span>
          </div>
        );
      })}
      <img className="r2-board-img" src={A.lockMount} alt="" draggable={false} style={at(R2C.lockMount)} />
      {/* ▲▼는 받침 그림에 새겨져 있다 → 운영자만 그 자리를 누를 수 있다 (공개 화면은 버튼 없음) */}
      {act && room.rings.map((_, i) => (
        <span key={`a${i}`}>
          <button type="button" className="r2-hit r2-arrow" style={at(R2C_ANCHORS.arrowUp[i]!)} onClick={() => act({ kind: 'ring', index: i, delta: 1 })} aria-label={`고리 ${i + 1} 올리기`} />
          <button type="button" className="r2-hit r2-arrow" style={at(R2C_ANCHORS.arrowDown[i]!)} onClick={() => act({ kind: 'ring', index: i, delta: -1 })} aria-label={`고리 ${i + 1} 내리기`} />
        </span>
      ))}
    </section>
  );
}

function ExitOverlay({ animating }: { animating: boolean }) {
  return (
    <div className={`sr-exit${animating ? ' animating' : ' done'}`} aria-live="polite">
      <div className="sr-exit-leaf left" style={doorLeafStyle('left')} />
      <div className="sr-exit-leaf right" style={doorLeafStyle('right')} />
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

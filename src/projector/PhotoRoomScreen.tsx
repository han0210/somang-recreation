/**
 * 프로젝터 FINAL STAGE · ROOM 1 「가려진 하계수양회 단체사진」 화면 (공개 상태만 읽음, 조작 요소 없음).
 *
 *  ┌ 제목 판 (FINAL STAGE · ROOM 1 · 방 이름) ─────────────────────── 확인 n / 5 ┐
 *  │ 금테 액자 속 단체사진 (가로 약 75%)               │ 현재 순위 TOP 5         │
 *  │ + 얼굴 전체 가면 5개 (번호표, 확인되면 이름표)     ├─────────────────────────┤
 *  │                                                   │ 힌트 1~5 (공개한 것만)  │
 *  ├ 가면 카드 5장 (화면 전체 폭, 가면 번호 순: ? → 숫자 + 이름) ─────────────────┤
 *  └─────────────────────────────────────────────────────────────────────────────┘
 *  (2026-11-10 사용자 배치 참조 이미지 기준)
 *  가면 5개를 모두 확인하면 → 화면 가운데에 큰 비밀번호 장치 팝업 (뒤 화면은 그대로, 가면 카드는 가리지 않음)
 *  → 정답이면 기존 문 열림 연출.
 *
 * - 그림: public/assets/stage3/room1/v1 (stage3Room1Assets.ts). 글자·숫자·이름은 모두 앱이 그린다.
 * - 사진은 view.escape.photoRoom.photoUrl만 쓴다. 문이 열리기 전에는 가면이 입혀진 이미지 주소만 온다.
 * - 힌트 문구는 운영자가 공개한 것만 공개 상태에 들어 있다 (공개 전에는 번호와 잠김 표시만).
 * - 순위는 공개 상태의 ranking(기존 순위 계산·공동 순위) 그대로, TOP 5는 기존 순위 패널과 같은 규칙(앞 5명).
 * - 문이 열리는 연출은 표시일 뿐이며 진행·완료 판정은 엔진 상태(doorOpen)가 결정한다.
 */
import { maskRankName } from './rankName';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG } from '../game/config';
import { levelFromExp } from '../game/level';
import type { PublicPhotoRoom } from '../game/photoRoom';
import type { PublicView } from '../game/publicView';
import { usePhotoSrc } from '../shared/localPhotos';
import { faceMaskBox, PASSWORD_SLOTS, ROOM1_ASSETS, ROOM1_FACE_MASKS } from './stage3Room1Assets';

/** 문 열림 연출 시간 */
export const DOOR_FX_MS = 3200;

const pct = (v: number) => `${v * 100}%`;
/** 얼굴 공개 타원은 가면 상자보다 사방 REVEAL_PAD(상자 비율)만큼 크게 — 사진에 구운 픽셀 가면 타원 가장자리까지 덮는다 */
const REVEAL_PAD = 0.03;
/** 공개 타원(.pr-face-reveal) 안에 원본 사진 전체를 놓는 위치: 사진 좌표 → 타원 좌표 (사진 전체 = 1×1) */
export function revealImageStyle(box: { left: number; top: number; width: number; height: number }): CSSProperties {
  const k = 1 + 2 * REVEAL_PAD;
  return {
    left: pct((-box.left / box.width + REVEAL_PAD) / k), top: pct((-box.top / box.height + REVEAL_PAD) / k),
    width: pct(1 / box.width / k), height: pct(1 / box.height / k),
  };
}
const assetVars = {
  '--pr-wall': `url(${ROOM1_ASSETS.wall})`,
  '--pr-frame': `url(${ROOM1_ASSETS.photoFrame})`,
  '--pr-parchment': `url(${ROOM1_ASSETS.parchment})`,
  '--pr-card': `url(${ROOM1_ASSETS.card})`,
  '--pr-lock': `url(${ROOM1_ASSETS.passwordPanel})`,
} as CSSProperties;

export function PhotoRoomScreen({ view }: { view: PublicView }) {
  const room = view.escape?.photoRoom;
  const doorFx = useDoorOpening(room ?? null);
  if (!room) return null;
  const solvedCount = room.masks.filter((m) => m.solved).length;
  // 가면 오답 표시: 직전 제출이 이 방의 가면 퍼즐이고 틀렸을 때 그 카드만 (이름은 보여 주지 않음)
  const last = view.escape?.lastAttempt;
  const wrongMask = last && !last.correct ? room.masks.find((m) => last.puzzleId === `${room.id}-mask-${m.no}`)?.no ?? null : null;
  // 힌트 요청자도 순위판과 같은 규칙으로 가린다 (사진 속 정답이 참가자 이름이므로)
  const nameOf = (id: string | null) => (id ? maskRankName(view.participants.find((p) => p.id === id)?.name ?? '') : '');
  return (
    <div className={`pr-screen${room.passwordUnlocked ? ' unlocked' : ''}${room.doorOpen ? ' opened' : ''}`} style={assetVars}>
      <header className="pr-top">
        <span className="pr-tag">FINAL STAGE · ROOM 1</span>
        <span className="pr-title">{room.title}</span>
        <span className="pr-count">확인 <b>{solvedCount}</b> / {room.masks.length}</span>
      </header>
      <PhotoPanel room={room} />
      <DigitRow room={room} wrongMask={wrongMask} />
      <aside className="pr-side">
        <RankingPanel ranking={view.ranking} />
        <HintPanel room={room} nameOf={nameOf} />
      </aside>
      {/* 문이 열리는 연출이 끝나면 팝업을 내려 원본 사진을 보여 준다 (연출 중에는 문짝이 덮음) */}
      {room.passwordUnlocked && !(room.doorOpen && !doorFx) && <PasswordPopup room={room} />}
      {(doorFx || room.doorOpen) && <DoorOverlay animating={doorFx} />}
    </div>
  );
}

function PhotoPanel({ room }: { room: PublicPhotoRoom }) {
  // local:키(이 컴퓨터 브라우저에 불러온 사진) 또는 주소 (2026-11-10: 외부 업로드 없이 로컬 전달)
  const photoSrc = usePhotoSrc(room.photoUrl);
  // 사진을 못 불러오면(주소 오류 등) 깨진 그림 대신 안내 판
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = !!photoSrc && failedSrc !== photoSrc;
  const ratio = room.photoSize ? `${room.photoSize.w} / ${room.photoSize.h}` : '3 / 2';
  // 맞힌 가면 자리에만 원본 얼굴 (로컬 원본 사진이 있을 때). 못 불러오면 가면을 그대로 둔다
  const faceSrc = usePhotoSrc(room.facePhotoUrl);
  const [failedFace, setFailedFace] = useState<string | null>(null);
  const showFace = !!faceSrc && failedFace !== faceSrc;
  return (
    <section className="pr-photo-frame">
      <img className="pr-deco pr-ivy-hang" src={ROOM1_ASSETS.ivyHang} alt="" />
      <div className="pr-photo-area">
        <div className="pr-photo" style={{ aspectRatio: ratio } as CSSProperties}>
          {showPhoto
            ? <img className="pr-photo-img" src={photoSrc!} alt="하계수양회 단체사진 (가면으로 가려진 다섯 명)" draggable={false} onError={() => setFailedSrc(photoSrc)} />
            : <div className="pr-photo-missing">사진 준비 중<br /><small>(가면이 입혀진 단체사진 등록 필요)</small></div>}
          {room.masks.filter((m) => m.rect).map((m) => {
            const box = faceMaskBox(m.rect!);
            return (
              <div key={m.no} className={`pr-face${m.solved ? ' solved' : ''}${room.doorOpen ? ' revealed' : ''}`}
                style={{ left: pct(box.left), top: pct(box.top), width: pct(box.width), height: pct(box.height) }}>
                {!room.doorOpen && m.solved && showFace && (
                  // 원본 사진 전체를 가면 상자 기준으로 놓고 타원으로 잘라 그 얼굴만 보이게 한다 (구운 가면 타원과 같은 자리·크기)
                  <span className="pr-face-reveal">
                    <img src={faceSrc!} alt="" draggable={false} onError={() => setFailedFace(faceSrc)}
                      style={revealImageStyle(box)} />
                  </span>
                )}
                {!room.doorOpen && !(m.solved && showFace) && <img className="pr-face-mask" src={ROOM1_FACE_MASKS[(m.no - 1) % ROOM1_FACE_MASKS.length]} alt="" draggable={false} />}
                {!room.doorOpen && !(m.solved && showFace) && <span className="pr-face-no">{m.no}</span>}
                {m.solved && <span className="pr-face-name">{m.name}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function DigitRow({ room, wrongMask }: { room: PublicPhotoRoom; wrongMask: number | null }) {
  return (
    <section className="pr-digits" aria-label="가면별로 공개된 숫자">
      {room.masks.map((m) => (
        <div key={m.no} className={`pr-digit${m.solved ? ' open' : ''}${wrongMask === m.no ? ' wrong' : ''}`}>
          <span className="pr-digit-label">가면 {m.no}</span>
          <span className="pr-digit-value">{m.digit ?? '?'}</span>
          <span className="pr-digit-name">{m.solved ? m.name : wrongMask === m.no ? '오답' : ' '}</span>
        </div>
      ))}
    </section>
  );
}

/** 현재 순위 TOP 5: 공개 상태 ranking(기존 순위 계산·공동 순위) 앞 5명. 레벨 = 100 EXP당 1 (기존 계산) */
function RankingPanel({ ranking }: { ranking: PublicView['ranking'] }) {
  const top = ranking.slice(0, 5);
  return (
    <section className="pr-rank" aria-label="현재 순위">
      <div className="pr-panel-head pr-rank-head"><h3>🏆 현재 순위 TOP 5</h3></div>
      {top.length === 0 ? <p className="pr-empty">아직 순위가 없습니다</p> : (
        <ol>
          {top.map((p) => (
            <li key={p.id} className={p.rank! <= 3 ? `medal-${p.rank}` : ''}>
              <b className="pr-rank-no">{p.rank}위</b>
              <span className="pr-rank-name">{maskRankName(p.name)}</span>
              <span className="pr-rank-lv">Lv {levelFromExp(p.points, DEFAULT_CONFIG.expPerLevel)}</span>
              <span className="pr-rank-pt">{p.points}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** 힌트 1~5: 공개된 힌트만 문구, 나머지는 잠김. 공개한 사람·차감 EXP 표시 */
function HintPanel({ room, nameOf }: { room: PublicPhotoRoom; nameOf: (id: string | null) => string }) {
  const opened = room.hints.filter((h) => h.revealed).length;
  return (
    <section className="pr-hintboard" aria-label="힌트">
      <div className="pr-panel-head"><h3>힌트</h3><span>공개 {opened} / {room.hints.length}</span></div>
      <ol>
        {room.hints.map((h) => (
          <li key={h.no} className={h.revealed ? 'open' : 'locked'}>
            <b className="pr-hint-no">힌트 {h.no}</b>
            {h.revealed
              ? <span className="pr-hint-text">{h.text}{h.paidBy && <small className="pr-hint-paid"> · {nameOf(h.paidBy)} −{h.cost}</small>}</span>
              : <span className="pr-hint-text locked">잠김</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** 가면 5개 확인 후: 화면 가운데 큰 비밀번호 장치 팝업 (아래 가면 카드의 숫자는 가리지 않는다) */
function PasswordPopup({ room }: { room: PublicPhotoRoom }) {
  const last = room.lastPasswordAttempt;
  const wrong = !!last && !last.correct && !room.doorOpen;
  // 열리기 전: 빈 칸 (틀린 시도는 붉은 글자). 열린 뒤: 서버가 보낸 비밀번호
  const shown = room.doorOpen ? room.password ?? '' : wrong ? last!.answer.replace(/\D/g, '') : '';
  return (
    <div className="pr-pw-backdrop">
      <section className={`pr-pw-popup${room.doorOpen ? ' open' : ''}${wrong ? ' wrong' : ''}`} aria-label="비밀번호 장치">
        <h3>마지막 단서</h3>
        <p className="pr-final-clue">{room.finalClue}</p>
        <div className="pr-password">
          {PASSWORD_SLOTS.map((s, i) => (
            <span key={i} className="pr-slot" style={{ left: pct(s.x), top: pct(s.y), width: pct(s.w), height: pct(s.h) }}>{shown[i] ?? ''}</span>
          ))}
        </div>
        <p className={`pr-lock-state${room.doorOpen ? ' open' : wrong ? ' wrong' : ''}`}>
          {room.doorOpen ? '문이 열렸습니다' : wrong ? '문이 열리지 않습니다. 다시 생각해 보세요.' : '아래 가면 카드의 숫자로 다섯 자리를 맞춰 보세요'}
        </p>
        {room.passwordHints.length > 0 && (
          <ol className="pr-hints">{room.passwordHints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>
        )}
      </section>
    </div>
  );
}

function DoorOverlay({ animating }: { animating: boolean }) {
  return (
    <div className={`pr-door${animating ? ' animating' : ' done'}`} aria-live="polite">
      <div className="pr-door-leaf left" />
      <div className="pr-door-leaf right" />
      <div className="pr-door-text">첫 번째 문이 열렸습니다!</div>
    </div>
  );
}

/**
 * doorOpen이 이 화면에서 false → true로 바뀐 순간에만 연출 (새로 연 화면·재접속은 이미 열린 상태를 정지 화면으로 보여 준다).
 */
function useDoorOpening(room: PublicPhotoRoom | null): boolean {
  const open = room?.doorOpen ?? false;
  const prev = useRef<boolean | null>(null);
  const [fx, setFx] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = open;
    if (was === false && open) {
      setFx(true);
      const t = window.setTimeout(() => setFx(false), DOOR_FX_MS);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open]);
  return fx;
}

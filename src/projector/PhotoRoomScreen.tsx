/**
 * 프로젝터 STAGE 3 · ROOM 1 「가려진 하계수양회 단체사진」 화면 (공개 상태만 읽음, 조작 요소 없음).
 *
 *  ┌ STAGE 3 · ROOM 1 제목 ───────────────────────────── 확인 n / 5 ┐
 *  │ 단체사진 (가면이 입혀진 이미지) + 가면 번호표   │ 보기 이름 5개 (사용됨 표시) │
 *  │ 숫자 칸 5개 (가면 번호 순, 미확인은 ?)          │ 공유 단서 5개 (양피지)      │
 *  └ (5개 확인 후) 마지막 단서 · 비밀번호 칸 5개 · 공개된 힌트 ──────────────────┘
 *
 * - 사진은 view.escape.photoRoom.photoUrl만 쓴다. 문이 열리기 전에는 가면이 입혀진 이미지 주소만 온다.
 * - 숫자는 자동으로 정렬하지 않는다 (가면 번호 자리 그대로).
 * - 문이 열리는 연출은 표시일 뿐이며 진행·완료 판정은 엔진 상태(doorOpen)가 결정한다.
 * - 그림 에셋이 아직 없어 CSS 픽셀 테두리(Stage 3 승인 시안의 어두운 목재·금색 테두리·양피지 색)로 그린다 (임시).
 */
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicPhotoRoom } from '../game/photoRoom';
import type { PublicView } from '../game/publicView';
import { usePhotoSrc } from '../shared/localPhotos';

/** 문 열림 연출 시간 */
export const DOOR_FX_MS = 3200;

export function PhotoRoomScreen({ view }: { view: PublicView }) {
  const room = view.escape?.photoRoom;
  const doorFx = useDoorOpening(room ?? null);
  if (!room) return null;
  const solvedCount = room.masks.filter((m) => m.solved).length;
  return (
    <div className="pr-screen">
      <header className="pr-top">
        <span className="pr-tag">FINAL STAGE · ROOM 1</span>
        <span className="pr-title">{room.title}</span>
        <span className="pr-count">확인 <b>{solvedCount}</b> / {room.masks.length}</span>
      </header>
      <PhotoPanel room={room} />
      <DigitRow room={room} />
      <aside className="pr-side">
        <section className="pr-names">
          <h3>보기 이름</h3>
          <ul>{room.names.map((n) => <li key={n.name} className={n.used ? 'used' : ''}>{n.name}{n.used && ' ✓'}</li>)}</ul>
          <p className="pr-note">이름은 한 번씩만 사용할 수 있습니다</p>
        </section>
        <section className="pr-clues">
          <h3>공유 단서</h3>
          <ol>{room.clues.map((c) => <li key={c.id}>{c.text}</li>)}</ol>
        </section>
      </aside>
      {room.passwordUnlocked && <PasswordPanel room={room} />}
      {(doorFx || room.doorOpen) && <DoorOverlay animating={doorFx} />}
    </div>
  );
}

function PhotoPanel({ room }: { room: PublicPhotoRoom }) {
  // local:키(이 컴퓨터 브라우저에 불러온 사진) 또는 주소 (2026-11-10: 외부 업로드 없이 로컬 전달)
  const photoSrc = usePhotoSrc(room.photoUrl);
  const ratio = room.photoSize ? `${room.photoSize.w} / ${room.photoSize.h}` : '3 / 2';
  return (
    <section className="pr-photo-frame">
      <div className="pr-photo" style={{ aspectRatio: ratio } as CSSProperties}>
        {photoSrc
          ? <img src={photoSrc} alt="하계수양회 단체사진 (가면으로 가려진 다섯 명)" draggable={false} />
          : <div className="pr-photo-missing">사진 준비 중<br /><small>(가면이 입혀진 단체사진 등록 필요)</small></div>}
        {/* 가면 번호는 사진에 입혀져 있으므로, 확인된 가면에만 이름표를 단다 */}
        {room.masks.filter((m) => m.rect && m.solved).map((m) => (
          <div key={m.no} className="pr-mask-tag solved"
            style={{ left: `${(m.rect!.x + m.rect!.w / 2) * 100}%`, top: `${(m.rect!.y + m.rect!.h / 2) * 100}%` }}>
            <b>{m.no}</b><span>{m.name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DigitRow({ room }: { room: PublicPhotoRoom }) {
  return (
    <section className="pr-digits" aria-label="가면별로 공개된 숫자">
      {room.masks.map((m) => (
        <div key={m.no} className={`pr-digit${m.solved ? ' open' : ''}`}>
          <span className="pr-digit-label">가면 {m.no}</span>
          <span className="pr-digit-value">{m.digit ?? '?'}</span>
          <span className="pr-digit-name">{m.solved ? m.name : ' '}</span>
        </div>
      ))}
    </section>
  );
}

function PasswordPanel({ room }: { room: PublicPhotoRoom }) {
  const last = room.lastPasswordAttempt;
  // 열리기 전: 빈 칸 (틀린 시도는 붉은 글자로 잠깐 보여 준다). 열린 뒤: 서버가 보낸 비밀번호
  const shown = room.doorOpen ? room.password ?? '' : last && !last.correct ? last.answer.replace(/\D/g, '') : '';
  return (
    <section className={`pr-password${room.doorOpen ? ' open' : ''}`}>
      <p className="pr-final-clue">{room.finalClue}</p>
      <div className={`pr-dial${last && !last.correct && !room.doorOpen ? ' wrong' : ''}`}>
        {[0, 1, 2, 3, 4].map((i) => <span key={i}>{shown[i] ?? ''}</span>)}
      </div>
      {last && !last.correct && !room.doorOpen && <p className="pr-wrong">문이 열리지 않습니다. 다시 생각해 보세요.</p>}
      {room.passwordHints.length > 0 && (
        <ol className="pr-hints">{room.passwordHints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>
      )}
    </section>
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

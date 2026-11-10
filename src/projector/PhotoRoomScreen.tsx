/**
 * 프로젝터 FINAL STAGE · ROOM 1 「가려진 하계수양회 단체사진」 화면 (공개 상태만 읽음, 조작 요소 없음).
 *
 * 배치: 승인 콘셉트 (design-references/escape-room/room1-concept-v1/room1-investigation-concept.png · room1-password-concept.png)
 *  ┌ 랜턴 ┌ 제목 판 (FINAL STAGE · ROOM 1 / 방 이름) ┐            ┌ 확인 n / 5 ┐
 *  │ ┌ 황동 액자 속 단체사진 (+ 얼굴 가면 5개) ───────┐ ┌ 현재 순위 TOP 5 ┐
 *  │ │                                                 │ └─────────────────┘
 *  │ │                                                 │ ┌ 힌트 1~5 (잠김) ┐
 *  │ └─────────────────────────────────────────────────┘ └─────────────────┘
 *  └  가면 카드 5장 (미확인 / 숫자 + 이름 / 오답)
 *  가면 5개 확인 → 어둡게 + 가운데 「비밀번호 잠금장치」 팝업 (바퀴 5개 위에 실제 숫자, 아래 가면 카드는 어둡게 하지 않음)
 *  → 정답이면 기존 문 열림 연출 → 원본 사진.
 *
 * - 그림: public/assets/stage3/room1/approved-concept-v1 (개별 PNG 21장, stage3Room1Assets.ts의 ROOM1_CONCEPT_ASSETS · R1C 배치).
 *   1920×1080 설계 캔버스 좌표를 화면 비율(%)로 바꿔 그리므로 어떤 16:9 크기에서도 같은 구도. 글자·순위·숫자는 모두 앱이 그린다.
 * - 얼굴 가면 그림은 기존 v1(ROOM1_FACE_MASKS) 그대로.
 * - 사진은 view.escape.photoRoom.photoUrl만 쓴다. 문이 열리기 전에는 가면이 입혀진 이미지 주소만 온다.
 * - 힌트 문구는 운영자가 공개한 것만 공개 상태에 들어 있다 (공개 전에는 번호와 잠김 표시만).
 * - 순위는 공개 상태의 ranking(기존 순위 계산·공동 순위) 그대로, TOP 5는 기존 순위 패널과 같은 규칙(앞 5명), 이름은 가림.
 * - 문이 열리는 연출은 표시일 뿐이며 진행·완료 판정은 엔진 상태(doorOpen)가 결정한다.
 */
import { maskRankName } from './rankName';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG } from '../game/config';
import { levelFromExp } from '../game/level';
import type { PublicPhotoRoom } from '../game/photoRoom';
import type { PublicView } from '../game/publicView';
import { usePhotoSrc } from '../shared/localPhotos';
import {
  type ConceptRect, conceptBox, faceMaskBox, fitPhotoBox, R1C, R1C_CARD, R1C_HINT_ROWS, R1C_RANK_ROWS, R1C_WHEEL_FACE, R1C_WHEELS,
  ROOM1_CONCEPT_ASSETS as A, ROOM1_FACE_MASKS,
} from './stage3Room1Assets';

/** 문 열림 연출 시간 */
export const DOOR_FX_MS = 3200;

const pct = (v: number) => `${v * 100}%`;
/** 설계 캔버스 rect → 절대 위치 스타일 (부모 = 설계 캔버스 전체 또는 지정한 rect) */
const at = (r: ConceptRect, parent?: ConceptRect): CSSProperties => {
  const b = conceptBox(r, parent);
  return { left: pct(b.left), top: pct(b.top), width: pct(b.width), height: pct(b.height) };
};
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
    <div className={`pr-screen${room.passwordUnlocked ? ' unlocked' : ''}${room.doorOpen ? ' opened' : ''}`}
      style={{ '--pr-room-bg': `url(${A.roomBackground})` } as CSSProperties}>
      <img className="pr-layer pr-lantern" src={A.lantern} alt="" draggable={false} style={at(R1C.lantern)} />
      <header className="pr-layer pr-title-plate" style={{ ...at(R1C.titlePlate), backgroundImage: `url(${A.titlePlate})` }}>
        <span className="pr-tag">FINAL STAGE · ROOM 1</span>
        <span className="pr-title">{room.title}</span>
      </header>
      <div className="pr-layer pr-progress-plate" style={{ ...at(R1C.progressPlate), backgroundImage: `url(${A.progressPlate})` }}>
        확인 <b>{solvedCount}</b> / {room.masks.length}
      </div>
      <PhotoPanel room={room} />
      <RankingPanel ranking={view.ranking} />
      <HintPanel room={room} nameOf={nameOf} />
      <MaskCards room={room} wrongMask={wrongMask} />
      {/* 문이 열리는 연출이 끝나면 팝업을 내려 원본 사진을 보여 준다 (연출 중에는 문짝이 덮음) */}
      {room.passwordUnlocked && !(room.doorOpen && !doorFx) && <PasswordPopup room={room} />}
      {(doorFx || room.doorOpen) && <DoorOverlay animating={doorFx} />}
    </div>
  );
}

function PhotoPanel({ room }: { room: PublicPhotoRoom }) {
  // local:키(이 컴퓨터 브라우저에 불러온 사진) 또는 주소 (2026-11-10: 외부 업로드 없이 로컬 전달)
  const photoSrc = usePhotoSrc(room.photoUrl);
  // 사진을 못 불러오면(주소 오류 등) 깨진 그림 대신 중립 자리 그림
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = !!photoSrc && failedSrc !== photoSrc;
  // 사진 자리(액자 안쪽 창) 안에서 실제 사진 비율대로 가운데 맞춤 → 가면·얼굴 공개 좌표는 이 상자 기준
  const [, , aw, ah] = R1C.photoArea;
  const box = fitPhotoBox(room.photoSize ? room.photoSize.w / room.photoSize.h : 3 / 2, aw / ah);
  // 맞힌 가면 자리에만 원본 얼굴 (로컬 원본 사진이 있을 때). 못 불러오면 가면을 그대로 둔다
  const faceSrc = usePhotoSrc(room.facePhotoUrl);
  const [failedFace, setFailedFace] = useState<string | null>(null);
  const showFace = !!faceSrc && failedFace !== faceSrc;
  return (
    <section className="pr-layer pr-photo-area" style={at(R1C.photoArea)}>
      {!showPhoto && (
        <div className="pr-photo-missing">
          <img src={A.photoPlaceholder} alt="" draggable={false} />
          <span>사진 준비 중<small>가면이 입혀진 단체사진을 이 컴퓨터에 불러와 주세요</small></span>
        </div>
      )}
      <div className="pr-photo" style={{ left: pct(box.left), top: pct(box.top), width: pct(box.width), height: pct(box.height) }}>
        {showPhoto && <img className="pr-photo-img" src={photoSrc!} alt="하계수양회 단체사진 (가면으로 가려진 다섯 명)" draggable={false} onError={() => setFailedSrc(photoSrc)} />}
        {room.masks.filter((m) => m.rect).map((m) => {
          const f = faceMaskBox(m.rect!);
          return (
            <div key={m.no} className={`pr-face${m.solved ? ' solved' : ''}${room.doorOpen ? ' revealed' : ''}`}
              style={{ left: pct(f.left), top: pct(f.top), width: pct(f.width), height: pct(f.height) }}>
              {!room.doorOpen && m.solved && showFace && (
                // 원본 사진 전체를 가면 상자 기준으로 놓고 타원으로 잘라 그 얼굴만 보이게 한다 (구운 가면 타원과 같은 자리·크기)
                <span className="pr-face-reveal">
                  <img src={faceSrc!} alt="" draggable={false} onError={() => setFailedFace(faceSrc)} style={revealImageStyle(f)} />
                </span>
              )}
              {!room.doorOpen && !(m.solved && showFace) && <img className="pr-face-mask" src={ROOM1_FACE_MASKS[(m.no - 1) % ROOM1_FACE_MASKS.length]} alt="" draggable={false} />}
              {!room.doorOpen && !(m.solved && showFace) && <span className="pr-face-no">{m.no}</span>}
              {m.solved && <span className="pr-face-name">{m.name}</span>}
            </div>
          );
        })}
      </div>
      {/* 액자는 사진 위에 (안쪽 창은 투명). 얼굴 이름표가 액자 아래로 숨지 않게 가면 층보다는 아래 */}
      <img className="pr-photo-frame" src={A.photographFrame} alt="" draggable={false} style={at(R1C.photographFrame, R1C.photoArea)} />
    </section>
  );
}

/** 가면 카드 5장: 미확인(가면 그림) / 확인(체크 + 숫자 + 이름) / 직전 오답(흔들림 + 「오답」) */
function MaskCards({ room, wrongMask }: { room: PublicPhotoRoom; wrongMask: number | null }) {
  const cardRect = (i: number): ConceptRect => [R1C_CARD.xs[i] ?? R1C_CARD.xs[0] + i * 320, R1C_CARD.y, R1C_CARD.w, R1C_CARD.h];
  const inCard: ConceptRect = [0, 0, R1C_CARD.w, R1C_CARD.h];
  return (
    <section className="pr-layer pr-cards" aria-label="가면별로 공개된 숫자">
      {room.masks.map((m, i) => (
        <div key={m.no} className={`pr-card${m.solved ? ' open' : ''}${wrongMask === m.no ? ' wrong' : ''}`}
          style={{ ...at(cardRect(i)), backgroundImage: `url(${A.maskCard})` }}>
          <span className="pr-card-no">{m.no}</span>
          {m.solved ? (
            <>
              <img className="pr-card-check" src={A.confirmedIcon} alt="" draggable={false} style={at([62, 18, 58, 50], inCard)} />
              <span className="pr-card-digit">{m.digit ?? ''}</span>
              <span className="pr-card-name">{m.name}</span>
            </>
          ) : (
            <>
              <img className="pr-card-mask" src={A.maskIcon} alt="" draggable={false} style={at(R1C_CARD.maskIcon, inCard)} />
              <span className="pr-card-label">{wrongMask === m.no ? '오답' : '미확인'}</span>
            </>
          )}
        </div>
      ))}
    </section>
  );
}

/** 현재 순위 TOP 5: 공개 상태 ranking(기존 순위 계산·공동 순위) 앞 5명. 레벨 = 100 EXP당 1 (기존 계산). 왕관은 1·2·3위 (공동이면 같은 왕관) */
function RankingPanel({ ranking }: { ranking: PublicView['ranking'] }) {
  const top = ranking.slice(0, 5);
  const panel = R1C.rankingPanel;
  return (
    <section className="pr-layer pr-rank" aria-label="현재 순위" style={{ ...at(panel), backgroundImage: `url(${A.rankingPanel})` }}>
      <h3 className="pr-rank-head" style={{ top: pct((203 - panel[1]) / panel[3]) }}>현재 순위</h3>
      {top.length === 0 && <p className="pr-empty" style={{ top: pct((R1C_RANK_ROWS[2] - panel[1]) / panel[3]) }}>아직 순위가 없습니다</p>}
      {top.map((p, i) => (
        <div key={p.id} className={`pr-rank-row${p.rank! <= 3 ? ` medal-${p.rank}` : ''}`} style={{ top: pct((R1C_RANK_ROWS[i]! - panel[1]) / panel[3]) }}>
          <span className="pr-rank-crown">{p.rank! <= 3 && <img src={A.crowns[p.rank! - 1]} alt="" draggable={false} />}</span>
          <b className="pr-rank-no">{p.rank}위</b>
          <span className="pr-rank-name">{maskRankName(p.name)}</span>
          <span className="pr-rank-lv">LV. {levelFromExp(p.points, DEFAULT_CONFIG.expPerLevel)}</span>
        </div>
      ))}
    </section>
  );
}

/** 힌트 1~5: 공개된 힌트만 문구(+요청자·차감), 나머지는 자물쇠 + 잠김 */
function HintPanel({ room, nameOf }: { room: PublicPhotoRoom; nameOf: (id: string | null) => string }) {
  const opened = room.hints.filter((h) => h.revealed).length;
  const panel = R1C.hintPanel;
  return (
    <section className="pr-layer pr-hintboard" aria-label="힌트" style={{ ...at(panel), backgroundImage: `url(${A.hintPanel})` }}>
      <h3 className="pr-hint-head" style={{ top: pct((530 - panel[1]) / panel[3]) }}>힌트</h3>
      {room.hints.slice(0, R1C_HINT_ROWS.length).map((h, i) => (
        <div key={h.no} className={`pr-hint-row${h.revealed ? ' open' : ' locked'}`} style={{ top: pct((R1C_HINT_ROWS[i]! - panel[1]) / panel[3]) }}>
          <b className="pr-hint-no">{h.no}.</b>
          {h.revealed ? (
            <span className="pr-hint-text">{h.text}{h.paidBy && <small className="pr-hint-paid"> · {nameOf(h.paidBy)} −{h.cost}</small>}</span>
          ) : (
            <>
              <img className="pr-hint-lock" src={A.hintLocked} alt="" draggable={false} />
              <span className="pr-hint-locked">잠김</span>
            </>
          )}
        </div>
      ))}
      <span className="pr-hint-count" style={{ top: pct((770 - panel[1]) / panel[3]) }}>공개 {opened} / {room.hints.length}</span>
    </section>
  );
}

/** 가면 5개 확인 후: 어둡게 + 가운데 비밀번호 잠금장치 (아래 가면 카드의 숫자는 어둡게 하지 않는다) */
function PasswordPopup({ room }: { room: PublicPhotoRoom }) {
  const last = room.lastPasswordAttempt;
  const wrong = !!last && !last.correct && !room.doorOpen;
  // 열리기 전: 빈 바퀴 (틀린 시도는 붉은 숫자). 열린 뒤: 서버가 보낸 비밀번호. 시안의 0은 예시일 뿐이다
  const shown = room.doorOpen ? room.password ?? '' : wrong ? last!.answer.replace(/\D/g, '') : '';
  const popup = R1C.passwordPopup;
  return (
    <div className="pr-pw-layer">
      <div className="pr-pw-scrim" />
      {(room.finalClue || room.passwordHints.length > 0) && (
        <div className="pr-pw-clue">
          {room.finalClue && <p>{room.finalClue}</p>}
          {room.passwordHints.length > 0 && <ol>{room.passwordHints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ol>}
        </div>
      )}
      <section className={`pr-pw-popup${room.doorOpen ? ' open' : ''}${wrong ? ' wrong' : ''}`} aria-label="비밀번호 장치" style={at(popup)}>
        <img className="pr-pw-shell" src={A.passwordPopup} alt="" draggable={false} />
        <h3 className="pr-pw-title" style={{ top: pct((378 - popup[1]) / popup[3]) }}>비밀번호 잠금장치</h3>
        {R1C_WHEELS.xs.map((x, i) => {
          const wheel: ConceptRect = [x, R1C_WHEELS.y, R1C_WHEELS.w, R1C_WHEELS.h];
          const inWheel: ConceptRect = [0, 0, R1C_WHEELS.w, R1C_WHEELS.h];
          return (
            <div key={i} className="pr-wheel" style={at(wheel, popup)}>
              <img src={A.passwordWheels[i]} alt="" draggable={false} />
              <span className="pr-wheel-face" style={at([R1C_WHEEL_FACE.x, R1C_WHEEL_FACE.y, R1C_WHEEL_FACE.w, R1C_WHEEL_FACE.h], inWheel)} />
              <span className="pr-wheel-digit">{shown[i] ?? ''}</span>
            </div>
          );
        })}
      </section>
      <p className={`pr-lock-state${room.doorOpen ? ' open' : wrong ? ' wrong' : ''}`}>
        {room.doorOpen ? '문이 열렸습니다' : wrong ? '문이 열리지 않습니다. 다시 생각해 보세요.' : '아래 가면 카드의 숫자로 다섯 자리를 맞춰 보세요'}
      </p>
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

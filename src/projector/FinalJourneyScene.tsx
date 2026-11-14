/**
 * FINAL STAGE 최종 여정 화면 (공개 화면 전용, 조작 없음) — 승인 final-journey-concept-v1 그림을 층별로 쌓는다.
 *
 * - FinalStageScreen: ROOM 3가 있는 단계에서 프로젝터가 그리는 것. 공개 상태(phase·서버 기록 시각)로 연출 구간을 골라
 *   A 도착·고장 → ROOM 3 화면(미션 안내·진행·복구) → B 수리 완료·자동 출발 → C 종착역 도착 → 기존 초대장 순서로 보인다.
 * - PlazaEntryBanner: D. 운영자가 연 엔딩 광장 위에 잠깐 「종착역에서 크리스마스 광장으로」.
 * - 층: 배경(터널·승강장) → 신호 → [열차 묶음: 소망호 v2 → 등 조각(고장: 꺼짐 / 수리·출발: 켜짐) → 경고등 → 전조등 빛 → 복구 불꽃 4칸] → 문구 판 → 초대장.
 *   열차 묶음 안의 모든 층은 같은 원점·배율(trainLayers, 소망호 v2 manifest)이라 열차와 함께 움직인다.
 *   열차 묶음은 가로로만 움직이므로 바퀴는 언제나 레일 위 (finalJourney.trainBox).
 * - 애니메이션은 CSS. 구간 안에서 지난 시간만큼 음수 지연을 주어 새로고침·재접속 때 같은 지점부터 이어 그린다.
 * - 열차 그림·방향(오른쪽)·도착 감속 곡선은 기존 Stage 1·2와 같다. 출발 버튼·확인·보상은 없다.
 */
import { type CSSProperties, useEffect, useReducer, useRef } from 'react';
import type { PublicFinalRoom } from '../game/finalRoom';
import type { PublicView } from '../game/publicView';
import { FinalRoomBoard, InvitationCard } from './FinalRoomBoard';
import {
  BANNER, type Box, FINAL_JOURNEY_ASSETS as A, finalJourneyBeat, JOURNEY_TEXT, JOURNEY_TIMING as T, type JourneyBeat, type JourneyScene,
  plazaBannerState, SIGNAL, STOP_X, trainBox, trainLayers, TRAIN_SCALE,
} from './finalJourney';
import { px } from './room3Layout';
import { TrainPassengers } from './TrainPassengers';
import { useLiveEntry } from '../shared/liveCodeEntry';
import { type SeatedPassenger, trainPassengers } from '../lobby/seatedPassengers';

const ms = (v: number) => `${Math.round(v)}ms`;
const at = (b: Box): CSSProperties => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });

/**
 * 연출 기준 시각: 이 화면이 바뀌는 순간을 직접 봤으면 이 컴퓨터 시각(서버와 시계 차이 없음),
 * 처음 연 화면·재접속이면 공개 상태의 서버 기록 시각 (지난 연출은 건너뛰고 지금 구간부터).
 */
function useLiveAnchor(key: string | null, serverAt: number | null): number | null {
  const ref = useRef<{ key: string | null; at: number | null } | null>(null);
  if (!ref.current || ref.current.key !== key) {
    const live = !!ref.current && key !== null;
    ref.current = { key, at: key === null ? null : live ? Date.now() : serverAt };
  }
  return ref.current.at;
}

/** 다음 구간이 오면 다시 그린다 */
function useTickAfter(waitMs: number | null, dep: string) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (waitMs === null) return undefined;
    const t = window.setTimeout(tick, waitMs + 16);
    return () => window.clearTimeout(t);
  }, [waitMs, dep]);
}

export function useFinalJourney(view: PublicView, room: PublicFinalRoom) {
  const stepAt = useLiveAnchor(room.phase === 'waiting' ? `step:${view.escape?.step.id ?? ''}` : null, view.escape?.stepEnteredAt ?? null);
  const solvedAt = useLiveAnchor(room.solved ? `solved:${room.id}` : null, room.solvedAt);
  const state = finalJourneyBeat({ phase: room.phase, stepEnteredAt: stepAt, solvedAt }, Date.now());
  useTickAfter(state.nextChangeMs, state.beat);
  return state;
}

/** ROOM 3 단계의 프로젝터 화면 */
export function FinalStageScreen({ view, room, names }: { view: PublicView; room: PublicFinalRoom; names?: Record<string, string> }) {
  const { beat, t } = useFinalJourney(view, room);
  // 운영자가 입력 중인 숫자 (같은 노트북 브라우저 실시간, 2026-11-14)
  const liveDigits = useLiveEntry(room.phase === 'active' ? room.circuits.find((c) => c.active)?.id ?? null : null);
  if (beat === 'board' || beat === 'restored') return <FinalRoomBoard room={room} names={names} showInvitation={false} liveDigits={liveDigits} />;
  return <FinalJourneyScene key={beat} beat={beat} t={t} room={room} seated={trainPassengers(view.participants)} />;
}

/**
 * Stage 3 도착 (2026-11-14 사용자 결정): ROOM 3 도착 장면과 같은 터널·열차 도착·정차, 문구는 Stage 3 도착 브리핑
 * (JOURNEY_TEXT.arrival 「사라진 종착역」). 고장 연출(빨간 신호·경고등·등 꺼짐)은 ROOM 3 브리핑에만 있다.
 * 예전 도착 문구(「…사라진 종착역을 향해 출발합니다.」)는 ROOM 3 완료 뒤 수리·출발 문구(JOURNEY_TEXT.repair)에 합쳤다.
 * Stage 3 첫 단계(열차 이동)에서 보이고, 운영자가 ROOM 1을 시작할 때까지 정차한 모습으로 머문다.
 * 기준 시각은 이 화면이 처음 그려진 순간 — Stage 2 완료 전환 중에는 블랙아웃이 걷힐 때(reveal) 처음 그려지므로 그때부터 도착이 시작된다.
 * 장면이 하나뿐이고 CSS 애니메이션이 끝 모습에서 멈추므로(both) 다시 그리기 타이머가 필요 없다. 새로고침하면 도착을 처음부터 다시 보인다 (약 3.6초).
 */
export function Stage3ArrivalScreen({ view }: { view: PublicView }) {
  // t는 0 고정: 다시 그려질 때 지연 값이 바뀌면 진행 중인 애니메이션 위치가 밀리므로 바꾸지 않는다
  return <FinalJourneyScene beat="arrival" t={0} seated={trainPassengers(view.participants)} />;
}

/** 열차 연출 장면 하나 (beat가 바뀌면 key로 새로 그려 애니메이션을 처음부터 — t만큼 지난 지점에서) */
export function FinalJourneyScene({ beat, t, room, text: textOverride, seated = [] }: {
  beat: Exclude<JourneyBeat, 'board' | 'restored'>; t: number; room?: PublicFinalRoom;
  /** 문구 바꾸기 (Stage 3 도착: 원래 Stage 3 도착 문구) */
  text?: { tag: string; main: string; sub: string | null };
  /** 열차 창가 탑승자 (로비에서 탑승한 사람) */
  seated?: readonly SeatedPassenger[];
}) {
  const scene: JourneyScene = beat === 'terminal' || beat === 'invitation' ? 'terminal' : 'tunnel';
  const train = trainBox(scene);
  const fx = trainLayers(TRAIN_SCALE);
  const lamps = beat === 'malfunction' ? 'off' : beat === 'repair' || beat === 'departure' ? 'on' : null; // 그 밖에는 그림 기본(켜짐)
  // 구간 안 시각 → CSS 지연 (음수 = 이미 지난 만큼)
  const fade = beat === 'terminal' ? T.sceneFadeMs : 0;
  // ROOM 3 시작(malfunction)은 이미 멈춰 있는 소망호에서 시작한다 (2026-11-14: 들어오는 움직임 없음, 문이 열리며 보임)
  const arriving = beat === 'arrival' || beat === 'terminal';
  const stopAt = arriving ? fade + T.arriveMs : 0;
  const text = textOverride ?? (beat === 'arrival' ? JOURNEY_TEXT.arrival : beat === 'malfunction' ? JOURNEY_TEXT.malfunction
    : beat === 'repair' || beat === 'departure' ? JOURNEY_TEXT.repair : JOURNEY_TEXT.terminal);
  // 문구: 도착 장면은 멈춘 뒤, 수리 장면은 바로 뒤, 출발·초대장 구간은 이어지는 장면이라 처음부터 보임
  const bannerAt = arriving || beat === 'malfunction' ? stopAt + T.bannerAfterStopMs : beat === 'repair' ? 500 : 0;
  // 출발·초대장 구간은 앞 장면 문구(수리·출발 / 종착역)가 이어지므로 바로 보임
  const bannerInstant = beat === 'departure' || beat === 'invitation';
  const style = {
    '--fj-t': ms(-t),
    '--fj-fade': ms(fade),
    '--fj-arrive': ms(T.arriveMs),
    '--fj-arrive-from': px(-(STOP_X[scene] + train.w)),
    '--fj-depart': ms(T.departMs),
    '--fj-depart-to': px(1920 - STOP_X.tunnel + 40),
    '--fj-stop-at': ms(stopAt),
    '--fj-banner-at': ms(bannerAt),
    '--fj-sparks-at': ms(T.sparksFromMs),
    '--fj-sparks': ms(T.sparksToMs - T.sparksFromMs),
  } as CSSProperties;
  /**
   * 신호 (2026-11-14): 바뀌는 순간이 보이게 두 장을 겹친다.
   *  도착: 초록(다가오는 동안) → 열차가 멈추면 빨강 / ROOM 3 시작: 빨강 / 수리: 빨강 → 초록 / 출발: 초록
   */
  const signal: { base: 'stop' | 'clear'; to: 'stop' | 'clear' | null } | null = scene !== 'tunnel' ? null
    : beat === 'arrival' ? { base: 'clear', to: 'stop' }
    : beat === 'malfunction' ? { base: 'stop', to: null }
    : beat === 'repair' ? { base: 'stop', to: 'clear' }
    : { base: 'clear', to: null };
  const headlights = beat === 'repair' || beat === 'departure';
  const invitation = beat === 'invitation' ? room?.invitation : null;
  return (
    <div className={`fj-screen beat-${beat} scene-${scene}`} style={style} aria-label="소망호 최종 여정">
      <img className="fj-layer fj-bg" src={scene === 'tunnel' ? A.tunnel : A.terminal} alt="" style={at({ x: 0, y: 0, w: 1920, h: 1080 })} />
      {signal && <Signal kind={signal.base} />}
      {signal?.to && <Signal kind={signal.to} switching />}
      <div className="fj-layer fj-train" style={at(train)} data-motion={beat === 'departure' ? 'depart' : arriving ? 'arrive' : 'stop'}>
        <img className="fj-train-img" src={A.train} alt="소망호" style={at({ x: 0, y: 0, w: train.w, h: train.h })} />
        <TrainPassengers seated={seated} style={at({ x: 0, y: 0, w: train.w, h: train.h })} />
        {lamps && <img className={`fj-fx fj-lamp ${lamps}`} src={A.lampMarker[lamps]} alt="" style={at(fx.marker)} />}
        {lamps && <img className={`fj-fx fj-lamp ${lamps}`} src={A.lampMain[lamps]} alt="" style={at(fx.main)} />}
        {beat === 'malfunction' && <img className="fj-fx fj-warning" src={A.warning} alt="" style={at(fx.warning)} />}
        {headlights && <img className="fj-fx fj-bloom" src={A.headlightBloom} alt="" style={at(fx.bloom)} />}
        {beat === 'repair' && <div className="fj-fx fj-sparks" aria-hidden style={{ ...at(fx.sparks), backgroundImage: `url(${A.sparks})` }} />}
      </div>
      {invitation
        ? <InvitationCard invitation={invitation} animating={t < 1500} delayMs={0} variant="terminal" />
        : <Banner text={text} kind={beat === 'repair' || beat === 'departure' ? 'ok' : 'info'} instant={bannerInstant} />}
    </div>
  );
}

/** 신호등 한 장. switching이면 장면 안 정해진 순간(도착: 정차, 수리: 시작 직후)에 위에 켜진다 */
function Signal({ kind, switching = false }: { kind: 'stop' | 'clear'; switching?: boolean }) {
  return (
    <img className={`fj-layer fj-signal ${kind}${switching ? ' switch' : ''}`} src={kind === 'stop' ? A.signalStop : A.signalClear}
      alt={kind === 'stop' ? '정지 신호' : '진행 신호'} style={at(SIGNAL)} />
  );
}

function Banner({ text, kind, instant }: { text: { tag: string; main: string; sub: string | null }; kind: 'info' | 'ok'; instant?: boolean }) {
  const h = text.sub ? BANNER.h3 : BANNER.h2;
  return (
    <section className={`fj-layer fj-banner ${kind}${instant ? ' instant' : ''}`} style={at({ x: BANNER.x, y: BANNER.y, w: BANNER.w, h })} role="status">
      <span className="fj-tag" style={{ fontSize: px(24) }}>{text.tag}</span>
      <span className="fj-main" style={{ fontSize: px(text.sub ? 46 : 44) }}>{text.main}</span>
      {text.sub && <span className="fj-sub" style={{ fontSize: px(32) }}>{text.sub}</span>}
    </section>
  );
}

/**
 * 엔딩 광장 초대장 (2026-11-14 사용자 결정): 광장 현수막 글·진입 안내 대신 ROOM 3 종착역 뒤와 같은 마지막 교제 초대장(문구·효과 그대로).
 * 광장에 들어가는 순간을 직접 봤으면 떠오름 효과, 새로 연 화면은 바로 보임. 캐릭터가 가려지지 않게 현수막 자리에 놓는다.
 */
export function PlazaInvitation({ view }: { view: PublicView }) {
  const inv = view.escape?.plaza?.invitation ?? null;
  const enteredAt = useLiveAnchor(view.escape?.plaza ? `plaza:${view.escape.step.id}` : null, view.escape?.stepEnteredAt ?? null);
  const fresh = enteredAt !== null && Date.now() - enteredAt < 1500;
  if (!inv) return null;
  return <InvitationCard invitation={inv} animating={fresh} delayMs={0} variant="plaza" />;
}

/** D: 엔딩 광장(기존 장면) 위에 들어간 직후 잠깐 보이는 안내 문구. 광장 장면·순위·단체 사진은 그대로 (2026-11-14부터 공개 화면은 PlazaInvitation을 쓴다) */
export function PlazaEntryBanner({ view }: { view: PublicView }) {
  const enteredAt = useLiveAnchor(view.escape?.plaza ? `plaza:${view.escape.step.id}` : null, view.escape?.stepEnteredAt ?? null);
  const s = plazaBannerState(enteredAt, Date.now());
  useTickAfter(s?.leftMs ?? null, s ? 'on' : 'off');
  if (!s) return null;
  return (
    <div className="fj-plaza-entry" style={{ '--fj-t': ms(-s.t), '--fj-plaza': ms(T.plazaBannerMs) } as CSSProperties} aria-live="polite">
      <Banner text={JOURNEY_TEXT.plaza} kind="info" />
    </div>
  );
}

/**
 * 처음 로비 프로젝터 UI — 「주황색 지붕 소망역」 QR 화면 Spring Frame v2 (2026-11-13 승인).
 *
 * 운영자의 QR 보이기/숨기기(기존 공유 신호 → qrVisible)로 두 화면을 한 번에 바꾼다 (lobbyQrMode):
 *  - QR ON (안내): 배경 어둡게 → 가운데 큰 안내 틀(「Patience of hope」·실제 접속 QR·접속 방법) + 아래 여정 틀
 *  - QR OFF (역 전경): 위 가운데 작은 제목 + 객차 문 위 「소망호 탑승하기」. 역·열차를 가리는 큰 틀 없음
 *  - 오른쪽 위 입장 인원은 두 화면 모두 같은 자리
 * 모든 층을 계속 그려 두고 투명도만 함께 바꾼다 (한 번의 전환, QR은 다시 만들지 않음). 이 화면에는 조작이 없다.
 * 틀은 승인 PNG(둘레 4px 투명 여백 그대로 — 보이는 틀 − (4, 4)), 글자·숫자·QR은 앱이 Galmuri로 그린다. 시안의 견본 QR·「시안용 QR」은 쓰지 않는다.
 * 좌표는 1920 × 1080 기준(lobby/orangeRoof.ts) → px()로 화면 크기에 맞춰 함께 줄어든다.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { PublicView } from '../game/publicView';
import { BOARDING_SIGN_AT, BOARDING_SIGN_TEXT_OFFSET, type Box, JOURNEY_ROUTE, lobbyQrMode, QR_DIM_ALPHA, type Qr2Frame, qr2Box, qr2Url } from '../lobby/orangeRoof';
import { GAME_TITLE } from '../shared/branding';
import { JoinQr } from '../shared/JoinQr';

/** 1920 기준 → 화면 (게임 좌표 = 1920 ÷ 2, 1 = var(--px)) */
const px = (v: number) => `calc(var(--px) * ${(v / 2).toFixed(2)})`;
const at = (bx: Box): CSSProperties => ({ left: px(bx.x), top: px(bx.y), width: px(bx.w), height: px(bx.h) });

/**
 * 틀 하나. 안의 글자 자리는 1920 화면 절대 좌표로 주고, 틀 PNG 왼쪽 위를 빼서 틀 안 좌표로 바꾼다.
 * @param shown 이 모드에서 보이는가 (안 보이면 투명 + 화면 읽기 프로그램에서 숨김)
 */
function Frame({ id, shown, className, label, children }: { id: Qr2Frame; shown: boolean; className: string; label: string; children?: (abs: (x: number, y: number) => { x: number; y: number }) => ReactNode }) {
  const box = qr2Box(id);
  const abs = (x: number, y: number) => ({ x: x - box.x, y: y - box.y });
  return (
    <section className={`or2-frame ${className}${shown ? ' shown' : ''}`} style={{ ...at(box), backgroundImage: `url(${qr2Url(id)})` }} aria-label={label} aria-hidden={!shown}>
      {children?.(abs)}
    </section>
  );
}

/** 가운데 정렬 글줄: (cx, cy) = 글자 가운데 (틀 안 좌표), size = 글자 크기 (1920 기준) */
function Line({ c, size, w = 900, className, children }: { c: { x: number; y: number }; size: number; w?: number; className: string; children: ReactNode }) {
  return (
    <div className={`or2-line ${className}`} style={{ left: px(c.x - w / 2), width: px(w), top: px(c.y - size * 0.7), height: px(size * 1.4), fontSize: px(size) }}>
      {children}
    </div>
  );
}

/**
 * 여정 노선 자리 (1920 기준, 2026-11-14 승인 스테이지 이름 2줄).
 * 출발역 + 정류장 3개를 250 간격으로, 화살표는 그 사이 가운데. 노선 전체가 여정 틀(보이는 틀 470–1463) 가운데에 오도록 맞췄다.
 * 정류장은 위 줄 번호(ROUTE_LABEL_Y) · 아래 줄 이름(ROUTE_TITLE_Y), 출발역·화살표는 두 줄 사이 높이(ROUTE_MID_Y).
 */
const ORIGIN_X = 582;
const STOP_X = [812, 1062, 1312];
const ARROW_X = [697, 937, 1187];
const ROUTE_LABEL_Y = 985;
const ROUTE_TITLE_Y = 1017;
const ROUTE_MID_Y = 1001;

export function OrangeRoofHud({ view, qrVisible }: { view: PublicView; qrVisible: boolean }) {
  const mode = lobbyQrMode(qrVisible);
  const boarded = view.participants.filter((p) => p.boarded).length;
  const total = view.participants.length;
  return (
    <div className={`or2-hud ${qrVisible ? 'qr-on' : 'qr-off'}`} data-qr={qrVisible ? 'on' : 'off'}>
      {/* 1. 배경 어둡게 (안내 틀·인원 판 뒤) */}
      <div className={`or2-dim${mode.dim ? ' shown' : ''}`} style={{ background: `rgba(0, 0, 0, ${QR_DIM_ALPHA})` }} aria-hidden />

      {/* 2. QR ON: 가운데 큰 안내 틀 */}
      <Frame id="info" shown={mode.info} className="or2-info" label="휴대폰 접속 안내">
        {(a) => (
          <>
            <Line c={a(958, 310)} size={72} className="or2-title-big" ><span lang="en">{GAME_TITLE}</span></Line>
            <div className="or2-rule" style={{ left: px(a(562, 0).x), width: px(1358 - 562), top: px(a(0, 367).y) }} />
            {/* 실제 접속 주소 QR (흰 바탕 350 × 350, 시안 자리) */}
            <div className="or2-qr" style={{ left: px(a(584, 0).x), top: px(a(0, 420).y), width: px(350), height: px(350) }}><JoinQr /></div>
            <Line c={a(1155, 455)} size={38} w={400} className="or2-ink">휴대폰으로 접속</Line>
            <Line c={a(1155, 545)} size={32} w={400} className="or2-ink">① QR 스캔</Line>
            <Line c={a(1155, 622)} size={32} w={400} className="or2-ink">② 이름 입력</Line>
            <Line c={a(1155, 700)} size={30} w={420} className="or2-ink">③ 승강장에서 소망호 탑승</Line>
          </>
        )}
      </Frame>

      {/* 3. QR ON: 아래 여정 틀 (제목과 노선 사이 간격) */}
      <Frame id="journey" shown={mode.journey} className="or2-journey" label="함께 떠나는 여정">
        {(a) => (
          <>
            <Line c={a(960, 951)} size={22} w={400} className="or2-ink">함께 떠나는 여정</Line>
            <Line c={a(ORIGIN_X, ROUTE_MID_Y)} size={28} w={200} className="or2-ink">{JOURNEY_ROUTE.origin}</Line>
            {JOURNEY_ROUTE.stops.map((stop, i) => (
              <div key={stop.label} role="group" aria-label={`${stop.label} ${stop.title}`}>
                <Line c={a(STOP_X[i]!, ROUTE_LABEL_Y)} size={24} w={230} className="or2-ink"><span lang="en">{stop.label}</span></Line>
                <Line c={a(STOP_X[i]!, ROUTE_TITLE_Y)} size={20} w={230} className="or2-ink"><span lang="en">{stop.title}</span></Line>
              </div>
            ))}
            {ARROW_X.map((x) => <Line key={x} c={a(x, ROUTE_MID_Y)} size={28} w={60} className="or2-arrow"><span aria-hidden>→</span></Line>)}
          </>
        )}
      </Frame>

      {/* 4. QR OFF: 위 가운데 작은 제목 */}
      <Frame id="title" shown={mode.title} className="or2-title" label="제목">
        {(a) => <Line c={a(962, 83)} size={38} w={400} className="or2-title-small"><span lang="en">{GAME_TITLE}</span></Line>}
      </Frame>

      {/* 5. QR OFF: 객차 문 위 탑승 안내 (그림 아래 화살표가 문을 가리킨다) */}
      <Frame id="boarding" shown={mode.boardingSign} className="or2-boarding" label="탑승 안내">
        {(a) => <Line c={a(BOARDING_SIGN_AT[0] + BOARDING_SIGN_TEXT_OFFSET[0], BOARDING_SIGN_AT[1] + BOARDING_SIGN_TEXT_OFFSET[1])} size={26} w={270} className="or2-ink">소망호 탑승하기</Line>}
      </Frame>

      {/* 6. 두 모드 공통: 오른쪽 위 입장 인원 (같은 자리) */}
      <Frame id="count" shown={mode.count} className="or2-count" label="입장 인원">
        {(a) => (
          <>
            <Line c={a(1729, 66)} size={19} w={240} className="or2-ink">입장 인원</Line>
            <Line c={a(1729, 97)} size={32} w={240} className="or2-count-num"><span><b>{boarded}</b>{' / '}{total}</span></Line>
          </>
        )}
      </Frame>
    </div>
  );
}

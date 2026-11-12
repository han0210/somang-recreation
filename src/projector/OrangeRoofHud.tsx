/**
 * 처음 로비 프로젝터 UI — 승인 「주황색 지붕 소망역」 (2026-11-12, orange-roof-approved-v1).
 *
 * 시안 두 장과 짝 (orangeRoofHudMode):
 *  - 참가자 대기 (운영자가 QR을 보이는 동안): 왼쪽 위 제목 · 가운데 QR · 오른쪽 위 입장 인원 · 왼쪽 아래 접속 방법 · 오른쪽 아래 여정
 *  - 직접 탑승 (운영자가 QR을 숨기면): 객차 문 위 「소망호 탑승하기」 · 오른쪽 위 「운영자 출발 대기」
 * 틀은 승인 PNG(투명 여백 4px 포함 그대로), 글자·숫자·QR은 앱이 Galmuri로 그린다. 시안의 견본 QR은 쓰지 않는다 (실제 접속 주소 QR).
 * 아래 두 판은 시안처럼 9-slice(바깥 20px 보존)로 늘인다. 좌표는 1920 × 1080 기준(lobby/orangeRoof.ts) → px().
 * 출발은 운영자만 (게임 시작). 이 화면에는 조작이 없다.
 */
import type { CSSProperties, ReactNode } from 'react';
import { APPROVED_STAGE_TITLES, stageLabel } from '../game/stageNames';
import type { PublicView } from '../game/publicView';
import { type Box, FRAME_SLICE, HUD, orangeRoofHudMode, orangeRoofUrl } from '../lobby/orangeRoof';
import { GAME_SUBTITLE, GAME_TITLE } from '../shared/branding';
import { JoinQr } from '../shared/JoinQr';

/** 1920 기준 → 화면 (게임 좌표 = 1920 ÷ 2, 1 = var(--px)) */
const px = (v: number) => `calc(var(--px) * ${(v / 2).toFixed(2)})`;
const at = (b: Box): CSSProperties => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
/** 판 안 가운데 정렬 글줄: y = 글자 가운데 (판 기준), size = 글자 크기 (1920 기준) */
const line = (y: number, size: number, extra: CSSProperties = {}): CSSProperties => ({ top: px(y - size * 0.7), height: px(size * 1.4), fontSize: px(size), ...extra });

function Frame({ box, file, slice, className, children, label }: { box: Box; file: Parameters<typeof orangeRoofUrl>[0]; slice?: boolean; className: string; children?: ReactNode; label?: string }) {
  const style: CSSProperties = slice
    ? { ...at(box), borderStyle: 'solid', borderWidth: px(FRAME_SLICE), borderImage: `url(${orangeRoofUrl(file)}) ${FRAME_SLICE} fill / ${px(FRAME_SLICE)} stretch`, boxSizing: 'border-box' }
    : { ...at(box), backgroundImage: `url(${orangeRoofUrl(file)})` };
  return (
    <section className={`or-panel ${slice ? 'sliced' : ''} ${className}`} style={style} aria-label={label}>
      {/* 9-slice는 테두리 안쪽이 내용 상자라, 판 기준 좌표를 쓰려고 테두리만큼 당긴 겹층에 글자를 둔다 */}
      <div className="or-content" style={slice ? { inset: `calc(${px(FRAME_SLICE)} * -1)` } : undefined}>{children}</div>
    </section>
  );
}

const STOPS: { no: number; name: string; sub: string }[] = [
  { no: 1, name: '소망역', sub: '로비' },
  { no: 2, name: APPROVED_STAGE_TITLES[1]!, sub: stageLabel(1) },
  { no: 3, name: APPROVED_STAGE_TITLES[2]!, sub: stageLabel(2) },
  { no: 4, name: APPROVED_STAGE_TITLES[3]!, sub: stageLabel(3) },
];
/** 여정 판 안 정류장 자리 (판 왼쪽 기준, 시안 실측): 번호 · 이름 가운데 x, 화살표 x */
const STOP_X = [{ badge: 65, name: 169 }, { badge: 316, name: 419 }, { badge: 566, name: 669 }, { badge: 816, name: 919 }];
const ARROW_X = [265, 515, 765];

export function OrangeRoofHud({ view, qrVisible }: { view: PublicView; qrVisible: boolean }) {
  const mode = orangeRoofHudMode(qrVisible);
  const boarded = view.participants.filter((p) => p.boarded).length;
  const total = view.participants.length;
  return (
    <div className="or-hud">
      <Frame box={HUD.title} file="title" className="or-title" label="제목">
        <h1 className="or-line or-title-main" lang="en" style={line(47, 40)}>{GAME_TITLE}</h1>
        <div className="or-line or-title-sub" style={line(83, 18)}>{GAME_SUBTITLE}</div>
      </Frame>

      {mode.count && (
        <Frame box={HUD.count} file="count" className="or-count" label="입장 인원">
          <div className="or-line or-count-label" style={line(29, 23)}>입장 인원</div>
          <div className="or-line or-count-num" style={line(74, 46)}><span><b>{boarded}</b>{' / '}{total}</span></div>
        </Frame>
      )}

      {mode.operatorWait && (
        <Frame box={HUD.operatorWait} file="operatorWait" className="or-wait" label="출발 상태">
          <div className="or-line or-wait-text" style={line(41, 30)}>운영자 출발 대기</div>
        </Frame>
      )}

      {mode.qr && (
        <Frame box={HUD.qr} file="qr" className="or-qr" label="접속 QR">
          <div className="or-line or-qr-title" style={line(22, 20)}>휴대폰으로 접속</div>
          {/* 실제 접속 주소 QR (시안의 견본 QR 아님). 흰 여백 포함 정사각, 판 가운데 */}
          <div className="or-qr-white" style={{ left: px((HUD.qr.w - 162) / 2), top: px(39), width: px(162), height: px(162) }}><JoinQr /></div>
          <div className="or-line or-qr-hint" style={line(213, 14)}>카메라로 찍어 주세요</div>
        </Frame>
      )}

      {mode.boardingSign && (
        <Frame box={HUD.boarding} file="boarding" className="or-boarding" label="탑승 안내">
          <div className="or-line or-boarding-text" style={line(32, 30)}>소망호 탑승하기</div>
        </Frame>
      )}

      {mode.guides && (
        <Frame box={HUD.connection} file="connection" slice className="or-connection" label="접속 방법">
          <div className="or-line or-heading" style={line(27, 26)}>접속 방법</div>
          <div className="or-rule" style={{ left: px(36), right: px(36), top: px(46) }} />
          <div className="or-line or-step" style={line(67, 25)}>① 중앙 QR 스캔 → ② 이름 입력</div>
          <div className="or-line or-step" style={line(104, 25)}>③ 승강장에서 <b>소망호 탑승</b></div>
        </Frame>
      )}

      {mode.guides && (
        <Frame box={HUD.journey} file="journey" slice className="or-journey" label="함께 떠나는 여정">
          <div className="or-tab" style={{ left: px(414), top: px(9), width: px(238), height: px(31), fontSize: px(22) }}>함께 떠나는 여정</div>
          {STOPS.map((s, i) => (
            <div key={s.no} className={`or-stop n${s.no}`}>
              <span className="or-badge" style={{ left: px(STOP_X[i]!.badge - 13), top: px(61), width: px(26), height: px(26), fontSize: px(19) }}>{s.no}</span>
              <span className="or-line or-stop-name" style={line(69, s.name.length > 6 ? 21 : 24, { left: px(STOP_X[i]!.name - 90), width: px(180), right: 'auto' })}>{s.name}</span>
              <span className="or-line or-stop-sub" style={line(99, 18, { left: px(STOP_X[i]!.name - 90), width: px(180), right: 'auto' })}>{s.sub}</span>
            </div>
          ))}
          {ARROW_X.map((x) => <span key={x} className="or-line or-arrow" aria-hidden style={line(74, 26, { left: px(x - 20), width: px(40), right: 'auto' })}>→</span>)}
        </Frame>
      )}
    </div>
  );
}

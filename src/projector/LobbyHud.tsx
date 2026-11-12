/**
 * 프로젝터 로비 UI (승인 미리보기 배치, 승인 UI 틀 시트 사용).
 *   왼쪽 위: 제목판 / 오른쪽 위: 입장 인원 / 가운데: QR 접속 패널(운영자가 숨길 수 있음 → 포털이 보인다)
 *   아래 왼쪽: 접속 방법 안내 / 아래 오른쪽: 함께 떠나는 여정 / 포털 오른쪽: 말풍선 안내
 * 틀 그림은 에셋, 글자·숫자·QR은 앱이 렌더링한다 (그림에 굽지 않음).
 * 지도 아이콘·휴대폰 그림·인원 아이콘은 납품 에셋에 없어 글자만 표시한다.
 * 처음 로비(2026-11-12): 승인 「주황색 지붕 소망역」 UI(OrangeRoofHud)로 바뀌었다. 아래 기존 틀은 단계 사이 로비에서만 쓴다.
 * transit(2026-11-06): 단계 사이 로비에서는 같은 틀로 「STAGE n 입장」 인원, 오른쪽 입구 안내, 지도 위치를 바꿔 보여 준다.
 */
import { APPROVED_STAGE_TITLES, stageLabel } from '../game/stageNames';
import type { CSSProperties } from 'react';
import type { PublicTransit, PublicView } from '../game/publicView';
import { HUD_TOP, K, QR_PANEL } from '../lobby/assets/lobbyArt';
import { useLobbyFrames } from '../lobby/assets/useLobbyFrames';
import { GAME_SUBTITLE, GAME_TITLE } from '../shared/branding';
import { JoinQr } from '../shared/JoinQr';
import { OrangeRoofHud } from './OrangeRoofHud';

const px = (artPx: number) => `calc(var(--px) * ${(artPx / K).toFixed(2)})`;
/** 가로 중앙 정렬은 left 50% + translateX(-50%)로 해상도와 무관하게 유지, 위 여백·크기는 승인 값 */
const qrPanelStyle: CSSProperties = { top: px(QR_PANEL.y), width: px(QR_PANEL.w), height: px(QR_PANEL.h) };

const STOPS = [
  { name: '소망역', sub: '(로비)' },
  { name: APPROVED_STAGE_TITLES[1]!, sub: `(${stageLabel(1)})` },
  { name: APPROVED_STAGE_TITLES[2]!, sub: `(${stageLabel(2)})` },
  { name: APPROVED_STAGE_TITLES[3]!, sub: `(${stageLabel(3)})` },
] as const;

export function LobbyHud({ view, qrVisible, transit = null }: { view: PublicView; qrVisible: boolean; transit?: PublicTransit | null }) {
  if (!transit) return <OrangeRoofHud view={view} qrVisible={qrVisible} />;
  return <TransitLobbyHud view={view} qrVisible={qrVisible} transit={transit} />;
}

/** 단계 사이 로비 UI (기존 승인 틀, 변경 없음) */
function TransitLobbyHud({ view, qrVisible, transit }: { view: PublicView; qrVisible: boolean; transit: PublicTransit | null }) {
  const f = useLobbyFrames();
  if (!f) return null; // 틀을 불러오기 전에는 그리지 않는다 (임시 도형 없음)
  const src = (url: string): CSSProperties => ({ borderImageSource: `url(${url})` });
  // 단계 사이 로비: 참가자(boarded) 중 다음 스테이지 입구로 들어간 사람
  const entered = transit ? view.participants.filter((p) => p.enteredNext).length : view.participants.filter((p) => p.boarded).length;
  const total = transit ? view.participants.filter((p) => p.boarded).length : view.participants.length;
  const here = transit ? transit.fromStageId : 0;
  return (
    <>
      <div className="lh-panel lh-title" style={src(f.title)}>
        {/* 승인 미리보기처럼 두 줄: "Patience" / "of hope" (철자는 공식 상수 그대로) */}
        <h1 className="lh-title-main" lang="en">{GAME_TITLE.replace(' of ', '\nof ')}</h1>
        <div className="lh-title-sub">{GAME_SUBTITLE}</div>
      </div>

      <div className="lh-panel lh-count" style={{ ...src(f.small), top: px(HUD_TOP) }}>
        <div className="lh-count-label">{transit ? `${stageLabel(transit.toStageId)} 입장` : '입장 인원'}</div>
        <div className="lh-count-num"><b>{entered}</b> / {total}</div>
      </div>

      {transit
        ? <div className="lh-bubble transit" style={{ backgroundImage: `url(${f.bubble})` }}>오른쪽 입구로<br />걸어가서 입장해요!</div>
        : <div className="lh-bubble" style={{ backgroundImage: `url(${f.bubble})` }}>중앙의 포털로<br />이동해서 입장해요!</div>}

      {/* 숨기면 패널 전체를 지운다 (빈 자리 없음). 크기·위치는 승인 배치(QR_PANEL)를 960 논리 좌표로 환산 */}
      {qrVisible && (
        <div className="lh-panel lh-qr" style={{ ...src(f.parchment), ...qrPanelStyle }}>
          <div className="lh-qr-title">QR 코드로 접속하기</div>
          <div className="lh-qr-white"><JoinQr /></div>
          <div className="lh-qr-hint">휴대폰 카메라로 찍어 주세요</div>
        </div>
      )}

      <div className="lh-panel lh-guide" style={src(f.dark)}>
        {transit ? (
          <ol>
            <li><b>{stageLabel(transit.fromStageId)} 완료!</b></li>
            <li>휴대폰으로 캐릭터를 움직여</li>
            <li>오른쪽 <b>{transit.toTitle}</b> 입구로 입장하세요!</li>
          </ol>
        ) : (
          <ol>
            <li>휴대폰으로 QR 코드를 찍고</li>
            <li>자신의 이름을 입력한 후</li>
            <li>중앙의 <b>포털로 이동해 입장</b>하세요!</li>
          </ol>
        )}
      </div>

      <div className="lh-panel lh-map" style={src(f.parchment)}>
        <div className="lh-panel lh-map-title" style={src(f.small)}>함께 떠나는 여정</div>
        <div className="lh-map-row">
          {STOPS.map((s, i) => (
            <div key={s.name} className={`lh-stop ${i === here ? 'is-here' : ''}`}>
              <div className="lh-stop-name">{s.name}</div>
              <div className="lh-stop-sub">{s.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

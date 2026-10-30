/**
 * 프로젝터 로비 UI (승인 레퍼런스 배치).
 *   왼쪽 위: 제목판 (Patience of hope / 소망으로 이어지는 우리의 여정)
 *   오른쪽 위: 입장 인원
 *   가운데: QR 접속 패널 (운영자가 숨길 수 있음 → 숨기면 포털이 보인다)
 *   아래 왼쪽: 접속 방법 안내판 / 아래 오른쪽: 함께 떠나는 여정 지도
 * 모두 게임 상태로 그리는 독립 컴포넌트이며, 배경 그림에 굽지 않는다. QR은 기존 JoinQr(라이브러리 생성)를 그대로 쓴다.
 */
import type { CSSProperties } from 'react';
import type { PublicView } from '../game/publicView';
import { artUrl, darkPanel, iconCave, iconForest, iconLibrary, iconPeople, iconPhone, iconStation, iconTrain, parchmentPanel, qrPanel, vineCorner, woodPanel } from '../lobby/art/uiArt';
import { GAME_SUBTITLE, GAME_TITLE } from '../shared/branding';
import { JoinQr } from '../shared/JoinQr';

const frame = (key: string, draw: Parameters<typeof artUrl>[1]): CSSProperties => ({ borderImageSource: `url(${artUrl(key, draw)})` });
const Img = ({ k, draw, w, className }: { k: string; draw: Parameters<typeof artUrl>[1]; w: number; className?: string }) => (
  <img className={`px-img ${className ?? ''}`} src={artUrl(k, draw)} alt="" style={{ width: `calc(var(--px) * ${w})` }} />
);

const STOPS = [
  { key: 'station', draw: iconStation, name: '소망역', sub: '(로비)' },
  { key: 'forest', draw: iconForest, name: '기도의 숲', sub: '(STAGE 1)' },
  { key: 'library', draw: iconLibrary, name: '기억의 도서관', sub: '(STAGE 2)' },
  { key: 'cave', draw: iconCave, name: '사라진 종착역', sub: '(STAGE 3)' },
] as const;

export function LobbyHud({ view, qrVisible }: { view: PublicView; qrVisible: boolean }) {
  const entered = view.participants.filter((p) => p.boarded).length;
  return (
    <>
      <div className="lh-panel lh-title" style={frame('wood', woodPanel)}>
        <Img k="train" draw={iconTrain} w={64} className="lh-title-train" />
        <Img k="vine" draw={vineCorner} w={72} className="lh-title-vine" />
        <Img k="vine" draw={vineCorner} w={60} className="lh-title-vine top" />
        <h1 className="lh-title-main" lang="en">{GAME_TITLE}</h1>
        <div className="lh-title-sub" style={frame('parch', parchmentPanel)}>{GAME_SUBTITLE}</div>
      </div>

      <div className="lh-panel lh-count" style={frame('wood', woodPanel)}>
        <div className="lh-count-label"><Img k="people" draw={iconPeople} w={22} /> 입장 인원</div>
        <div className="lh-count-num"><b>{entered}</b> / {view.participants.length}</div>
      </div>

      {qrVisible && (
        <div className="lh-panel lh-qr" style={frame('qr', qrPanel)}>
          <div className="lh-qr-title">QR 코드로 접속하기</div>
          <div className="lh-qr-white"><JoinQr /></div>
          <div className="lh-qr-hint">휴대폰 카메라로 찍어 주세요</div>
        </div>
      )}

      <div className="lh-panel lh-guide" style={frame('dark', darkPanel)}>
        <Img k="phone" draw={iconPhone} w={26} />
        <ol>
          <li>휴대폰으로 QR 코드를 찍고</li>
          <li>자신의 이름을 입력한 후</li>
          <li>중앙의 <b>포털로 이동해 입장</b>하세요!</li>
        </ol>
      </div>

      <div className="lh-panel lh-map" style={frame('parch', parchmentPanel)}>
        <div className="lh-map-title" style={frame('wood', woodPanel)}>함께 떠나는 여정</div>
        <div className="lh-map-row">
          {STOPS.map((s, i) => (
            <div key={s.key} className={`lh-stop ${i === 0 ? 'is-here' : ''}`}>
              <Img k={s.key} draw={s.draw} w={34} />
              <div className="lh-stop-name">{s.name}</div>
              <div className="lh-stop-sub">{s.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

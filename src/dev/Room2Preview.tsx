/**
 * STAGE 3 ROOM 2 「사계절의 봉인」 디자인 미리보기 (#/room2). 서버·세션·실시간 동기화와 무관.
 *
 * - 가상 설정(seasonsRoomFixtures)만 쓴다. 사진은 로컬 키(room2-test-a…d)라서 가짜 그림을 「사진 불러오기」로 넣어야 보인다.
 * - 화면은 운영 공개 화면·운영자 화면과 같은 SeasonsRoomBoard를 그대로 쓴다.
 * - 「장치 조작」을 켜면 운영자처럼 눌러 볼 수 있다 (같은 엔진 규칙, 이 페이지 안에서만).
 * (배포 빌드에는 이 페이지가 들어가지 않는다 — vite.config의 production 입력에 index.html 없음)
 */
import { useMemo, useState } from 'react';
import { localPhotoKeys, type SeasonsAction } from '../game/seasonsRoom';
import { LocalPhotoLoader } from '../host/SeasonsRoomPanel';
import { SeasonsRoomBoard } from '../projector/SeasonsRoomBoard';
import { ROOM2_PREVIEW_ROOM, ROOM2_PREVIEW_STEPS, room2PreviewEngine, room2PreviewMech, room2PreviewView } from './room2PreviewState';

const SIZES = [
  { label: '창 크기', w: 0, h: 0 },
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

export function Room2Preview() {
  const [stepIndex, setStepIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [size, setSize] = useState(0);
  const [panel, setPanel] = useState(true);
  const [operable, setOperable] = useState(true);
  const [tick, setTick] = useState(0);
  const { engine, errors } = useMemo(() => room2PreviewEngine(ROOM2_PREVIEW_STEPS[stepIndex]!.commands, Date.now()), [stepIndex, nonce]);
  const room = useMemo(() => room2PreviewView(engine).escape?.seasonsRoom ?? null, [engine, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [lastError, setLastError] = useState<string | null>(null);
  const act = (action: SeasonsAction) => {
    const r = engine.dispatch(room2PreviewMech(action), Date.now());
    setLastError(r.ok ? null : r.error);
    setTick((t) => t + 1);
  };
  const keys = localPhotoKeys(ROOM2_PREVIEW_ROOM);
  const s = SIZES[size]!;
  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>ROOM 2 미리보기</strong>
          <span className="r1p-src">가상 설정 (테스트)</span>
          <span className="r1p-group">
            {ROOM2_PREVIEW_STEPS.map((x, i) => (
              <button key={x.label} className={i === stepIndex ? 'primary' : ''} onClick={() => { setStepIndex(i); setNonce((n) => n + 1); setLastError(null); }}>{x.label}</button>
            ))}
          </span>
          <span className="r1p-group">
            {SIZES.map((x, i) => <button key={x.label} className={i === size ? 'primary' : ''} onClick={() => setSize(i)}>{x.label}</button>)}
          </span>
          <label><input type="checkbox" checked={operable} onChange={(e) => setOperable(e.target.checked)} /> 장치 조작 (운영자처럼)</label>
          <button onClick={() => setPanel(false)}>도구 숨기기</button>
          {(errors.length > 0 || lastError) && <span className="r1p-err">{lastError ?? errors[0]}</span>}
          <details className="r1p-photos"><summary>사진 불러오기 ({keys.join(', ')})</summary><LocalPhotoLoader keys={keys} /></details>
        </div>
      )}
      {!panel && <button className="r1p-show" onClick={() => setPanel(true)}>도구</button>}
      <div className="r1p-stage">
        <div className={`projector-frame ${s.w ? 'r1p-fixed' : ''}`} style={s.w ? { width: s.w, height: s.h } : undefined}>
          <div className="projector">
            {/* 공개 화면 겹층은 클릭을 통과시키므로, 미리보기에서 장치를 누를 수 있게 이 층만 클릭을 받는다 */}
            <div className="overlay" style={{ pointerEvents: operable ? 'auto' : undefined }}>{room && <SeasonsRoomBoard room={room} onAction={operable ? act : undefined} />}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

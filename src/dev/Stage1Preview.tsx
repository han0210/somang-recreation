/**
 * STAGE 1 「기도의 숲」 프로젝터 미리보기 (#/stage1). 서버·세션·실시간 동기화와 무관.
 *
 * - 활성 21개 판 모양 + 가상 글자·문제·이름 (stage1PreviewState). 실제 정답·명단은 나오지 않는다.
 * - 화면은 공개 화면과 같은 Stage1Screen·StageClearOverlay를 그대로 쓴다 (조작 요소 없음).
 * - 「진행 · 문제 선택」 → 「정답 처리 (+100)」 순서로 누르면 같은 화면에서 정답 연출이 한 번 나온다.
 * (배포 빌드에는 이 페이지가 들어가지 않는다 — vite.config의 production 입력에 index.html 없음)
 */
import { useState } from 'react';
import { APPROVED_STAGE_TITLES } from '../game/stageNames';
import { Stage1Screen, StageClearOverlay } from '../projector/Stage1Screen';
import { STAGE1_PREVIEW_STEPS } from './stage1PreviewState';

const SIZES = [
  { label: '창 크기', w: 0, h: 0 },
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

export function Stage1Preview() {
  const [stepIndex, setStepIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [size, setSize] = useState(0);
  const [panel, setPanel] = useState(true);
  const step = STAGE1_PREVIEW_STEPS[stepIndex]!;
  const s = SIZES[size]!;
  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>STAGE 1 미리보기</strong>
          <span className="r1p-src">활성 판 모양 + 가상 글자·이름</span>
          <span className="r1p-group">
            {STAGE1_PREVIEW_STEPS.map((x, i) => (
              <button key={x.label} className={i === stepIndex ? 'primary' : ''} onClick={() => { setStepIndex(i); setNonce((n) => n + 1); }}>{x.label}</button>
            ))}
          </span>
          <span className="r1p-group">
            {SIZES.map((x, i) => <button key={x.label} className={i === size ? 'primary' : ''} onClick={() => setSize(i)}>{x.label}</button>)}
          </span>
          <button onClick={() => setPanel(false)}>도구 숨기기</button>
        </div>
      )}
      {!panel && <button className="r1p-show" onClick={() => setPanel(true)}>도구</button>}
      <div className="r1p-stage">
        <div className={`projector-frame ${s.w ? 'r1p-fixed' : ''}`} style={s.w ? { width: s.w, height: s.h } : undefined}>
          <div className="projector">
            {/* 완료 연출은 누를 때마다 처음부터 (key) */}
            {step.clear
              ? <StageClearOverlay key={nonce} title={APPROVED_STAGE_TITLES[1]!} board={step.view.crossword} />
              : <Stage1Screen view={step.view} />}
          </div>
        </div>
      </div>
    </div>
  );
}

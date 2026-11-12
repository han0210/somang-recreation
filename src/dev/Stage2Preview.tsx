/**
 * STAGE 2 「기억의 도서관」 프로젝터 미리보기 (#/stage2). 서버·세션·실시간 동기화와 무관.
 *
 * - 화면은 공개 화면과 같은 Stage2Screen·LibraryClearOverlay를 그대로 쓴다 (조작 요소 없음).
 * - 「도착 → 시작」: 소망호 도착·브리핑을 실제 시간대로 틀고, 「▶ 게임 시작」을 누르면 검은 화면 전환 뒤 퀴즈 (공개 화면과 같은 useStageIntro).
 * - 가상 이름·문제(stage2PreviewState). 「객관식 · 정답」 → 「+100점」 순서로 누르면 같은 화면에서 점수 연출이 한 번 나온다.
 * (배포 빌드에는 이 페이지가 들어가지 않는다 — vite.config의 production 입력에 index.html 없음)
 */
import { useState } from 'react';
import type { PublicView } from '../game/publicView';
import { LibraryClearOverlay, Stage2Screen } from '../projector/Stage2Screen';
import { useStageIntro } from '../projector/useStage1Intro';
import { STAGE2_PREVIEW_PLAYING, STAGE2_PREVIEW_STEPS } from './stage2PreviewState';

const SIZES = [
  { label: '창 크기', w: 0, h: 0 },
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

export function Stage2Preview() {
  const [stepIndex, setStepIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [size, setSize] = useState(0);
  const [panel, setPanel] = useState(true);
  const [intro, setIntro] = useState<{ enteredAt: number; begunAt: number | null }>({ enteredAt: Date.now(), begunAt: null });
  const step = STAGE2_PREVIEW_STEPS[stepIndex]!;
  const s = SIZES[size]!;
  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>STAGE 2 미리보기</strong>
          <span className="r1p-src">승인 시안 + 가상 이름·문제</span>
          <span className="r1p-group">
            {STAGE2_PREVIEW_STEPS.map((x, i) => (
              <button key={x.label} className={i === stepIndex ? 'primary' : ''} onClick={() => { setStepIndex(i); setNonce((n) => n + 1); setIntro({ enteredAt: Date.now(), begunAt: null }); }}>{x.label}</button>
            ))}
          </span>
          {step.intro && (
            <button className="primary" disabled={intro.begunAt !== null} onClick={() => setIntro((s) => ({ ...s, begunAt: Date.now() }))}>▶ 게임 시작</button>
          )}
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
            {step.clear ? <LibraryClearOverlay key={nonce} total={step.view.stageQuestionCount} />
              : step.intro ? <IntroPreview key={nonce} view={intro.begunAt === null
                ? { ...step.view, stageEnteredAt: intro.enteredAt, stageBegunAt: null }
                : { ...STAGE2_PREVIEW_PLAYING, stageEnteredAt: intro.enteredAt, stageBegunAt: intro.begunAt }} />
                : <Stage2Screen view={step.view} />}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 공개 화면과 같은 연출 훅으로 그린다 (화면이 켜진 채 「게임 시작」을 본 경우와 같음) */
function IntroPreview({ view }: { view: PublicView }) {
  const intro = useStageIntro(view);
  return <Stage2Screen view={view} intro={intro?.stage === 'stage2' ? intro : null} />;
}

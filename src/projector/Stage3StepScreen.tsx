/**
 * STAGE 3 「사라진 종착역」 이동·장애물·해결 단계 공용 화면 (공개 화면, 조작 없음).
 * 방(ROOM 1~3)·엔딩 광장이 아닌 단계에서 보인다: 챕터·단계 제목, 이야기 문구, 12단계 진행, 열차 상태.
 * 참가자 캐릭터는 움직이지 않는다. 그림은 ROOM과 같은 톤의 임시 CSS 디자인.
 */
import { APPROVED_STAGE_TITLES, stageLabel } from '../game/stageNames';
import type { PublicView } from '../game/publicView';

const KIND_LABEL = { travel: '열차 이동', obstacle: '장애물', investigation: '조사', resolution: '해결', ending: '도착' } as const;

export function Stage3StepScreen({ view }: { view: PublicView }) {
  const e = view.escape;
  if (!e) return null;
  const { step, chapter } = e;
  return (
    <div className={`sr-screen s3-step kind-${step.kind}`}>
      <header className="sr-top">
        <span className="sr-tag">{stageLabel(3)}</span>
        <span className="sr-title">{APPROVED_STAGE_TITLES[3]}{chapter ? ` · ${chapter.title}` : ''}</span>
        <span className="sr-chip">{KIND_LABEL[step.kind]} {step.index + 1} / {step.total}</span>
      </header>
      <div className="s3-track" aria-hidden>
        <div className={`s3-train ${e.train}`}><span /><span /><span /></div>
      </div>
      <section className="s3-card">
        {chapter && step.kind === 'obstacle' && <p className="s3-obstacle">⚠ {chapter.obstacle}</p>}
        <h2>{step.title}</h2>
        <p>{step.narration}</p>
      </section>
      <ol className="s3-progress" aria-label="진행">
        {Array.from({ length: step.total }, (_, i) => <li key={i} className={i < step.index ? 'done' : i === step.index ? 'now' : ''} />)}
      </ol>
    </div>
  );
}

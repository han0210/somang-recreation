/**
 * 디자인 데모 (#/design).
 * 실제 게임 엔진·씬을 그대로 쓰되, 저장하지 않는 메모리 저장소로 원하는 장면을 바로 만든다.
 * - 배경 테마 5종 비교 (STAGE 2는 A/B/C 후보)
 * - 정답·레벨업·동시 정답 효과, 이동 연출
 * - 제안 기능(정답자 클로즈업 카드) 켜고 끄기
 */
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DEFAULT_THEME_BY_STAGE, THEME_LABELS, type ThemeKey } from '../art/themes';
import { GAME_CONTEXT } from '../data';
import { createGameEngine } from '../game/engine';
import type { GameCommand, GameEvent, StageId } from '../game/types';
import type { SceneApi } from '../projector/BusScene';
import { ProjectorScreen } from '../projector/ProjectorScreen';
import { createHostStore } from '../shared/gameStore';

const THEMES: { key: ThemeKey; stage: StageId; status: string }[] = [
  { key: 'forest', stage: 1, status: '확정' },
  { key: 'cave', stage: 2, status: '후보 A' },
  { key: 'library', stage: 2, status: '후보 B' },
  { key: 'cave-library', stage: 2, status: '후보 C' },
  { key: 'castle', stage: 3, status: '확정' },
];

/** 순위·레벨이 다양하게 보이도록 미리 정한 EXP (데모용) */
const DEMO_EXP = [275, 180, 150, 125, 225, 75, 50, 100, 0, 150, 25, 75, 200, 50, 0, 100, 125, 25, 50, 75];

/** 해당 스테이지 첫 문제에 버스가 정차한 장면의 이벤트 로그 */
function sceneEvents(stage: StageId): GameEvent[] {
  const engine = createGameEngine(GAME_CONTEXT);
  const run = (cmd: GameCommand) => engine.dispatch(cmd, 0);
  GAME_CONTEXT.participants.forEach((p, i) => {
    run({ type: 'BOARD', participantId: p.id });
    if (DEMO_EXP[i]) run({ type: 'ADJUST_EXP', participantId: p.id, delta: DEMO_EXP[i]! });
  });
  run({ type: 'START_GAME' });
  const target = GAME_CONTEXT.questions.findIndex((q) => q.stageId === stage);
  for (let i = 0; i < target; i++) run({ type: 'NEXT_QUESTION' });
  return [...engine.events];
}

export function DesignDemo() {
  const store = useMemo(() => {
    const s = createHostStore(GAME_CONTEXT, { persist: false });
    s.load(sceneEvents(1));
    return s;
  }, []);
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const apiRef = useRef<SceneApi | null>(null);
  const variantRef = useRef<ThemeKey>('library');
  const [current, setCurrent] = useState<ThemeKey>('forest');
  const [closeup, setCloseup] = useState(true);
  const [overlay, setOverlay] = useState(true);

  const themeFor = useCallback((stage: StageId) => (stage === 2 ? variantRef.current : DEFAULT_THEME_BY_STAGE[stage]), []);

  const goTheme = (key: ThemeKey, stage: StageId) => {
    if (stage === 2) variantRef.current = key;
    setCurrent(key);
    if (view.stage?.id === stage) apiRef.current?.previewTheme(key);
    else store.load(sceneEvents(stage));
  };

  const boarded = view.participants.filter((p) => p.boarded);
  const pick = () => boarded[Math.floor(Math.random() * boarded.length)];
  const gainExp = (levelUp: boolean, count = 1) => {
    for (let i = 0; i < count; i++) {
      const p = pick();
      if (!p) return;
      const toNext = 100 - (p.exp % 100);
      const delta = levelUp ? toNext : toNext > 50 ? 50 : 25;
      store.dispatch({ type: 'ADJUST_EXP', participantId: p.id, delta });
    }
  };

  return (
    <div className="demo design">
      <div className="demo-projector">
        <ProjectorScreen
          source={store}
          themeFor={themeFor}
          closeupCards={closeup}
          showOverlay={overlay}
          onSceneReady={(api) => { apiRef.current = api; }}
        />
      </div>
      <aside className="design-panel">
        <h1>디자인 데모</h1>
        <p className="hint">실제 게임 화면 그대로입니다. 버튼으로 장면과 효과를 바꿔 보세요. 기록은 저장되지 않습니다.</p>

        <section>
          <h2>배경 테마</h2>
          <div className="design-buttons">
            {THEMES.map((t) => (
              <button key={t.key} className={current === t.key ? 'active' : ''} onClick={() => goTheme(t.key, t.stage)}>
                {THEME_LABELS[t.key]} <span className="tag">{t.status}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2>연출</h2>
          <div className="design-buttons">
            <button onClick={() => apiRef.current?.previewTheme(current)}>버스 출발 · 정차</button>
            <button onClick={() => gainExp(false)}>정답 효과 (1명)</button>
            <button onClick={() => gainExp(false, 3)}>동시 정답 (3명)</button>
            <button onClick={() => gainExp(true)}>레벨업 효과</button>
          </div>
          <p className="hint">캐릭터는 가만히 있을 때도 숨쉬기(1px)와 눈 깜빡임을 합니다.</p>
        </section>

        <section>
          <h2>보기 옵션</h2>
          <label className="check"><input id="opt-closeup" type="checkbox" checked={closeup} onChange={(e) => setCloseup(e.target.checked)} /> 정답자 클로즈업 카드 <span className="tag">제안</span></label>
          <label className="check"><input id="opt-overlay" type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> 문제·순위 패널 표시</label>
        </section>

        <section className="design-notes">
          <h2>확인해 주세요</h2>
          <ul>
            <li>STAGE 2 테마: A 동굴 / B 도서관 / C 동굴 속 도서관 중 선택</li>
            <li>정답자 클로즈업 카드 사용 여부</li>
            <li>현재 그래픽은 모두 코드로 그린 픽셀 아트입니다. 손으로 그린 PNG로 바꿀 부분이 있으면 알려 주세요.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}

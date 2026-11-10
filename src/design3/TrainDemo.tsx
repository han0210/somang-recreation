import { legacyLevel } from '../game/level';
/**
 * 구원열차(열차) 데모 (#/train) — 버스안과 비교하기 위한 열차안 시안.
 * 게임 엔진·UI 조각은 디자인 시안 v2와 공유하고, 씬만 열차용(SceneTrain)으로 바꿨다.
 */
import Phaser from 'phaser';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { computeTrainLayout, type TrainLayout, trainSlot } from '../art/trainLayout';
import type { CastMember } from '../design2/demoCast';
import {
  buildStore, NameTag, placeTags, PortraitCard, ProgressMap, QuestionV2, TopV2, useGains,
} from '../design2/DesignV2';
import type { NameMode } from '../design2/sceneV2';
import { loadFonts } from '../shared/fonts';
import type { HostStore } from '../shared/gameStore';
import { type CameraMode, type FocusInfo, SceneTrain, type TrainApi, trainOrigin } from './sceneTrain';

const COUNTS = [10, 15, 20] as const;

export function TrainDemo() {
  const [count, setCount] = useState<number>(20);
  const [camera, setCamera] = useState<CameraMode>('whole');
  const [nameMode, setNameMode] = useState<NameMode>('always');
  const { store, cast } = useMemo(() => buildStore(count), [count]);
  const layout = useMemo(() => computeTrainLayout(count), [count]);

  const gain = (levelUp: boolean, n = 1) => {
    const ps = store.getView().participants;
    for (let i = 0; i < n; i++) {
      const p = ps[Math.floor(Math.random() * ps.length)]!;
      const toNext = 100 - (p.points % 100);
      store.dispatch({ type: 'ADJUST_EXP', participantId: p.id, delta: levelUp ? toNext : toNext > 50 ? 50 : 25 });
    }
  };

  return (
    <div className="demo design">
      <div className="demo-projector">
        <TrainScreen key={count} store={store} layout={layout} cast={cast} nameMode={nameMode} camera={camera} />
      </div>
      <aside className="design-panel">
        <h1>구원열차(열차) 시안</h1>
        <p className="hint">기관차 1량 + 객차 {layout.cars}량 (객차당 5명). 1920×1080 기준 실제 화면이며 기록은 저장되지 않습니다.</p>
        <section>
          <h2>탑승 인원</h2>
          <div className="seg">{COUNTS.map((c) => <button key={c} className={count === c ? 'active' : ''} onClick={() => setCount(c)}>{c}명 · {Math.ceil(c / 5)}량</button>)}</div>
        </section>
        <section>
          <h2>카메라</h2>
          <div className="design-buttons">
            <button className={camera === 'whole' ? 'active' : ''} onClick={() => setCamera('whole')}>전체 고정 · 열차 전체가 항상 보임</button>
            <button className={camera === 'focus' ? 'active' : ''} onClick={() => setCamera('focus')}>정답 객차 확대 · 정답 순간 해당 객차를 2배로</button>
          </div>
        </section>
        <section>
          <h2>이름 표시</h2>
          <div className="seg">
            {([['always', '항상'], ['events', '정답 때만'], ['none', '숨김']] as const).map(([m, label]) => (
              <button key={m} className={nameMode === m ? 'active' : ''} onClick={() => setNameMode(m)}>{label}</button>
            ))}
          </div>
        </section>
        <section>
          <h2>연출</h2>
          <div className="design-buttons">
            <button onClick={() => gain(false)}>정답 효과 (1명)</button>
            <button onClick={() => gain(false, 3)}>동시 정답 (3명)</button>
            <button onClick={() => gain(true)}>레벨업 효과</button>
            <button onClick={() => store.dispatch({ type: 'REVEAL_ANSWER' })}>정답 공개</button>
            <button onClick={() => store.dispatch({ type: 'NEXT_QUESTION' })}>다음 문제 (기차 출발 → 정차)</button>
          </div>
        </section>
      </aside>
    </div>
  );
}

function TrainScreen({ store, layout, cast, nameMode, camera }: { store: HostStore; layout: TrainLayout; cast: CastMember[]; nameMode: NameMode; camera: CameraMode }) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const host = useRef<HTMLDivElement>(null);
  const apiRef = useRef<TrainApi | null>(null);
  const [moving, setMoving] = useState(false);
  const [focus, setFocus] = useState<FocusInfo | null>(null);
  const gains = useGains(view);
  const init = useRef({ nameMode, camera });

  useEffect(() => { apiRef.current?.setNameMode(nameMode); }, [nameMode]);
  useEffect(() => { apiRef.current?.setCameraMode(camera); }, [camera]);
  useEffect(() => {
    let game: Phaser.Game | null = null;
    let cancelled = false;
    void loadFonts().then(() => {
      if (cancelled || !host.current) return;
      game = new Phaser.Game({
        type: Phaser.AUTO, parent: host.current, width: 960, height: 540, pixelArt: true, roundPixels: true, banner: false,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene: new SceneTrain({
          source: store, layout, cast, nameMode: init.current.nameMode, cameraMode: init.current.camera,
          onTravel: setMoving, onFocus: setFocus, onReady: (api) => { apiRef.current = api; },
        }),
      });
    });
    return () => { cancelled = true; game?.destroy(true); };
  }, [store, layout, cast]);

  const origin = trainOrigin(layout);
  const castById = new Map(cast.map((c) => [c.id, c]));
  const byId = new Map(view.participants.map((p) => [p.id, p]));
  const latest = gains.at(-1);
  const xOf = (id: string) => { const c = castById.get(id); return c ? trainSlot(layout, c.seat).centerX : undefined; };

  return (
    <div className="projector-frame">
      <div className="projector v2">
        <div className="projector-canvas" ref={host} />
        <div className="overlay">
          <div className="hud">
            <span className="hud-pill">STAGE {view.stage?.id ?? 1} · {view.stage?.title ?? '기도의 숲'}</span>
            <span className="hud-pill">구원열차 {layout.cars}량 · {view.participants.filter((p) => p.boarded).length}명</span>
          </div>
          {!focus && !moving && <QuestionV2 view={view} />}
          {moving && <div className="panel travel">다음 역으로 출발합니다…</div>}
          {!focus && (latest && castById.get(latest.id) && byId.get(latest.id)
            ? <PortraitCard key={latest.key} member={castById.get(latest.id)!} p={byId.get(latest.id)!} gain={latest} />
            : <TopV2 view={view} castById={castById} />)}
          {!focus && placeTags(gains, xOf).map(({ g, x, lift }) => {
            const p = byId.get(g.id);
            if (!p) return null;
            return <NameTag key={g.key} x={origin.x + x} y={origin.y + layout.windowY - (g.levelUp ? 46 : 18) - lift} p={p} />;
          })}
          {focus && (
            <div className="panel focus-banner">
              <span className="focus-car">{focus.car + 1}호차</span>
              {focus.ids.map((id) => {
                const p = byId.get(id);
                return p ? <span key={id} className="focus-name">{p.name} <b>Lv.{legacyLevel(p.points)}</b></span> : null;
              })}
            </div>
          )}
          <ProgressMap view={view} moving={moving} />
        </div>
      </div>
    </div>
  );
}

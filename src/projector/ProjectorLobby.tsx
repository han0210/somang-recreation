/**
 * 프로젝터 로비 (공유 가로 로비, 960 × 540 고정 카메라).
 * 휴대폰들의 위치는 허브(feed)가 계산해 주고, 이름·캐릭터·입장 여부는 공개 상태(PublicView)에서 가져온다.
 * 포털 입장이 공개 상태에 반영되면(boarded) 그 캐릭터가 포털로 빨려 들어가는 연출 후 사라진다.
 * 여러 명이 동시에 입장해도 각자 연출 목록에 따로 들어간다.
 * scene(2026-11-06): 단계 사이 로비에서는 같은 그림에 오른쪽 입구(다음 스테이지 이름)를 그리고,
 * 입장 여부는 enteredNext로 본다. 화면은 공유 상태만 따르며 첫 입장자를 따라가지 않는다 (고정 카메라).
 */
import { useEffect, useRef } from 'react';
import type { PublicView } from '../game/publicView';
import { ENDING_SCENE_KEY, INITIAL_SCENE, type LobbyScene, sceneSpawnX, WORLD_H, WORLD_W } from '../lobby/geometry';
import { createLobbyRenderer, ENTER_FX_MS, type EnteringActor, type LobbyActor, seatedIn } from '../lobby/lobbyRenderer';
import type { LobbyPosition } from '../lobby/lobbySync';
import { loadLobbyArt } from '../lobby/assets/lobbyArt';
import { loadEndingArt } from '../lobby/endingArt';
import { loadFonts } from '../shared/fonts';

export interface LobbyFeed {
  players(now: number, scene?: string): LobbyPosition[];
}

type Entrant = PublicView['participants'][number];
/** 이 장면에서 "입장함"으로 보는 기준: 처음 로비 = boarded, 단계 사이 로비 = enteredNext */
export const enteredIn = (scene: LobbyScene) => (p: Entrant): boolean => (scene.kind === 'ending' ? false : scene.kind === 'initial' ? p.boarded : !!p.enteredNext);

/** 공개 명단으로 광장 입장을 그린 뒤, 위치가 확인된 참가자는 기존 허브의 이동·이탈을 따른다. */
export function endingActors(
  scene: LobbyScene,
  participants: readonly Entrant[],
  positions: readonly LobbyPosition[],
  seenInEnding: Set<string>,
): LobbyActor[] {
  const live = new Map(positions.filter((p) => p.scene === ENDING_SCENE_KEY).map((p) => [p.id, p]));
  const actors: LobbyActor[] = [];
  for (const p of participants) {
    if (!p.boarded) continue;
    const pos = live.get(p.id);
    if (pos) seenInEnding.add(p.id);
    else if (seenInEnding.has(p.id)) continue;
    actors.push({ id: p.id, name: p.name, avatar: p.avatar, x: pos?.x ?? sceneSpawnX(scene, p.seat), dir: pos?.dir ?? 0 });
  }
  return actors;
}

/** 직전 프레임과 비교해 새로 입장한 사람을 연출 목록에 넣는다 (순수 함수, 테스트 대상) */
export function detectEntries(
  prevBoarded: ReadonlySet<string>,
  view: Pick<PublicView, 'participants'>,
  lastX: ReadonlyMap<string, number>,
  now: number,
  scene: LobbyScene = INITIAL_SCENE,
): { boarded: Set<string>; started: EnteringActor[] } {
  const isIn = enteredIn(scene);
  const boarded = new Set(view.participants.filter(isIn).map((p) => p.id));
  const started: EnteringActor[] = [];
  for (const p of view.participants) {
    if (!boarded.has(p.id) || prevBoarded.has(p.id)) continue;
    const x = lastX.get(p.id);
    // 로비에 보이던 사람만 걸어 들어가는 연출 (운영자가 처리한 사람은 포털에서 바로 반짝임)
    started.push({ id: p.id, name: p.name, avatar: p.avatar, fromX: x ?? scene.portalX, startedAt: now });
  }
  return { boarded, started };
}

/**
 * @param frozen 엔딩 광장 단체 사진: true인 동안 캐릭터를 멈춘 순간의 자리 그대로 그린다 (재배치하지 않음)
 */
export function ProjectorLobby({ view, feed, scene = INITIAL_SCENE, frozen = false }: { view: PublicView; feed: LobbyFeed | null; scene?: LobbyScene; frozen?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;

  useEffect(() => {
    let stopped = false;
    let raf = 0;
    void Promise.all([loadFonts(), loadLobbyArt(), loadEndingArt().catch((err: unknown) => {
      console.error('[display] 엔딩 광장 그림을 불러오지 못해 겨울 대체 배경을 씁니다', err);
      return null;
    })]).then(([, art, endingArt]) => {
      if (stopped || !canvasRef.current) return;
      const renderer = createLobbyRenderer(canvasRef.current, art, { endingArt });
      let prevBoarded: Set<string> | null = null;
      let prevScene = sceneRef.current.key;
      const lastX = new Map<string, number>();
      const seenInEnding = new Set<string>();
      let entering: EnteringActor[] = [];
      let frozenActors: LobbyActor[] | null = null;
      const loop = () => {
        if (stopped) return;
        const now = Date.now();
        const v = viewRef.current;
        const roster = new Map(v.participants.map((p) => [p.id, p]));
        const sc = sceneRef.current;
        const isIn = enteredIn(sc);
        if (prevBoarded === null || prevScene !== sc.key) {
          // 처음 열 때·장면이 바뀔 때는 연출 없음 (새로고침·재접속해도 이미 들어간 사람은 다시 빨려 들어가지 않음)
          prevBoarded = new Set(v.participants.filter(isIn).map((p) => p.id));
          prevScene = sc.key;
          entering = [];
          lastX.clear();
          seenInEnding.clear();
        } else {
          const r = detectEntries(prevBoarded, v, lastX, now, sc);
          prevBoarded = r.boarded;
          entering = [...entering.filter((e) => now - e.startedAt < ENTER_FX_MS), ...r.started];
        }
        const positions = feedRef.current?.players(now, sc.key) ?? [];
        let actors: LobbyActor[] = sc.kind === 'ending' ? endingActors(sc, v.participants, positions, seenInEnding) : positions
          .filter((p) => roster.has(p.id) && !isIn(roster.get(p.id)!))
          .map((p) => ({ ...p, name: roster.get(p.id)!.name, avatar: roster.get(p.id)!.avatar }));
        // 단체 사진 멈춤: 멈춘 순간의 자리·방향을 유지 (걷는 모습 대신 서 있는 모습)
        if (frozenRef.current) {
          frozenActors ??= actors.map((a) => ({ ...a, dir: 0 as const }));
          actors = frozenActors;
        } else frozenActors = null;
        for (const a of actors) lastX.set(a.id, a.x);
        renderer.draw({ now, actors, entering, scene: sc, seated: seatedIn(sc, v, entering) }, { left: 0, top: 0, viewW: WORLD_W, viewH: WORLD_H });
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }, (err: unknown) => console.error('[display] 로비 그림을 불러오지 못했습니다 (게임 진행에는 영향 없음)', err));
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={canvasRef} className="projector-lobby" width={1672} height={941} />;
}

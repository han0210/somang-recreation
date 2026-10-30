/**
 * 프로젝터 로비 (공유 가로 로비, 960 × 540 고정 카메라).
 * 휴대폰들의 위치는 허브(feed)가 계산해 주고, 이름·캐릭터·입장 여부는 공개 상태(PublicView)에서 가져온다.
 * 포털 입장이 공개 상태에 반영되면(boarded) 그 캐릭터가 포털로 빨려 들어가는 연출 후 사라진다.
 * 여러 명이 동시에 입장해도 각자 연출 목록에 따로 들어간다.
 */
import { useEffect, useRef } from 'react';
import type { PublicView } from '../game/publicView';
import { PORTAL_X, WORLD_H, WORLD_W } from '../lobby/geometry';
import { createLobbyRenderer, ENTER_FX_MS, type EnteringActor, type LobbyActor } from '../lobby/lobbyRenderer';
import type { LobbyPosition } from '../lobby/lobbySync';
import { loadLobbyArt } from '../lobby/assets/lobbyArt';
import { loadFonts } from '../shared/fonts';

export interface LobbyFeed {
  players(now: number): LobbyPosition[];
}

/** 직전 프레임과 비교해 새로 입장한 사람을 연출 목록에 넣는다 (순수 함수, 테스트 대상) */
export function detectEntries(
  prevBoarded: ReadonlySet<string>,
  view: Pick<PublicView, 'participants'>,
  lastX: ReadonlyMap<string, number>,
  now: number,
): { boarded: Set<string>; started: EnteringActor[] } {
  const boarded = new Set(view.participants.filter((p) => p.boarded).map((p) => p.id));
  const started: EnteringActor[] = [];
  for (const p of view.participants) {
    if (!boarded.has(p.id) || prevBoarded.has(p.id)) continue;
    const x = lastX.get(p.id);
    // 로비에 보이던 사람만 걸어 들어가는 연출 (운영자가 처리한 사람은 포털에서 바로 반짝임)
    started.push({ id: p.id, name: p.name, avatar: p.avatar, fromX: x ?? PORTAL_X, startedAt: now });
  }
  return { boarded, started };
}

export function ProjectorLobby({ view, feed }: { view: PublicView; feed: LobbyFeed | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const feedRef = useRef(feed);
  feedRef.current = feed;

  useEffect(() => {
    let stopped = false;
    let raf = 0;
    void Promise.all([loadFonts(), loadLobbyArt()]).then(([, art]) => {
      if (stopped || !canvasRef.current) return;
      const renderer = createLobbyRenderer(canvasRef.current, art);
      let prevBoarded: Set<string> | null = null;
      const lastX = new Map<string, number>();
      let entering: EnteringActor[] = [];
      const loop = () => {
        if (stopped) return;
        const now = Date.now();
        const v = viewRef.current;
        const roster = new Map(v.participants.map((p) => [p.id, p]));
        if (prevBoarded === null) {
          prevBoarded = new Set(v.participants.filter((p) => p.boarded).map((p) => p.id)); // 처음 열 때는 연출 없음
        } else {
          const r = detectEntries(prevBoarded, v, lastX, now);
          prevBoarded = r.boarded;
          entering = [...entering.filter((e) => now - e.startedAt < ENTER_FX_MS), ...r.started];
        }
        const actors: LobbyActor[] = (feedRef.current?.players(now) ?? [])
          .filter((p) => roster.has(p.id) && !roster.get(p.id)!.boarded)
          .map((p) => ({ ...p, name: roster.get(p.id)!.name, avatar: roster.get(p.id)!.avatar }));
        for (const a of actors) lastX.set(a.id, a.x);
        renderer.draw({ now, actors, entering }, { left: 0, top: 0, viewW: WORLD_W, viewH: WORLD_H });
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }, (err: unknown) => console.error('[display] 로비 그림을 불러오지 못했습니다 (게임 진행에는 영향 없음)', err));
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, []);

  return <canvas ref={canvasRef} className="projector-lobby" width={1672} height={941} />;
}

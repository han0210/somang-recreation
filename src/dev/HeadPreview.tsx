/**
 * 김하선 이동 방식 비교 (#/head, 개발용·서버 무관). 테스트 파생본이며 승인 아트가 아니다.
 * 실제 로비 렌더러(ProjectorLobby)로 김하선 네 가지를 나란히 움직인다:
 *   ① 기존 게임 캐릭터  ② 기존 몸 + 승인 머리(headSprite)  ③ 128 걷기 시트(walkSprite)  ④ 추천안 A: 승인 그림 슬라이드(idleSprite)
 * 하나만 보기: #/head?only=a|b|c|d
 * 로비 테스트 출연자 그대로 보기: #/head?cast=1 — 이혜진(걷기 시트 파일럿)·김하선(슬라이드)이 2초 오른쪽 → 멈춤 → 2초 왼쪽 → 멈춤(왼쪽 유지)을 반복,
 * 유영훈·김의종·박예은(2026-11-12 걷기 시트)도 같은 순서로 움직이고, 반예선은 제자리 (여러 캐릭터가 따로 움직이는지 확인).
 * 직접 조작: 키보드 ←/→(또는 A/D)를 누르고 있거나 화면 아래 ◀ ▶ 버튼을 누르고 있으면 이혜진을 직접 움직인다 (기존 걷기 속도).
 * 직접 조작을 시작하면 자동 순서는 멈추고, 「자동 순서」 버튼으로 되돌린다.
 * 움직임: 오른쪽 1초 → 멈춤 1초 → 왼쪽 1초 → 멈춤 2초 반복 (로비 걷기 속도, 서로 겹치지 않게 짧게).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { lobbyTestCast, testHeadSpriteFor, testWalkSpriteFor, walkPreviewCast } from '../data/lobbyTestCast';
import { officialParticipants } from '../data/officialRoster';
import type { PublicView } from '../game/publicView';
import { clampX, WALK_SPEED } from '../lobby/geometry';
import { ProjectorLobby, type LobbyFeed } from '../projector/ProjectorLobby';

const CYCLE = 5000;

/** 시간 t(ms)의 위치·방향: 0–1s 오른쪽, 1–2s 멈춤, 2–3s 왼쪽, 3–5s 멈춤 */
export function headPreviewWalk(t: number, startX: number): { x: number; dir: -1 | 0 | 1 } {
  const k = ((t % CYCLE) + CYCLE) % CYCLE;
  const d = (ms: number) => (WALK_SPEED * ms) / 1000;
  if (k < 1000) return { x: startX + d(k), dir: 1 };
  if (k < 2000) return { x: startX + d(1000), dir: 0 };
  if (k < 3000) return { x: startX + d(1000) - d(k - 2000), dir: -1 };
  return { x: startX, dir: 0 };
}

const CAST_CYCLE = 7000;

/** 걷기 시각 테스트 순서: 0–2s 오른쪽, 2–3s 멈춤, 3–5s 왼쪽, 5–7s 멈춤 (멈춘 동안 마지막 방향 = 왼쪽 유지는 렌더러가 기억) */
export function castPreviewWalk(t: number, startX: number): { x: number; dir: -1 | 0 | 1 } {
  const k = ((t % CAST_CYCLE) + CAST_CYCLE) % CAST_CYCLE;
  const d = (ms: number) => (WALK_SPEED * ms) / 1000;
  if (k < 2000) return { x: startX + d(k), dir: 1 };
  if (k < 3000) return { x: startX + d(2000), dir: 0 };
  if (k < 5000) return { x: startX + d(2000) - d(k - 3000), dir: -1 };
  return { x: startX, dir: 0 };
}

/** 걷는 사람과 출발 x (오른쪽으로 300 가도 화면 안(MAX_X 930), 제자리 출연자와 겹치지 않게) */
// 같은 순서로 같이 움직이므로 출발 간격(110 이상)이 그대로 유지돼 서로 겹치지 않는다
const CAST_WALKERS: Record<string, number> = { 김하선: 60, 유영훈: 170, 김의종: 280, 박예은: 520, 이혜진: 630 };

export function HeadPreview() {
  const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  const cast = params.get('cast');
  if (cast === 'all') {
    // 걷기 시트 전체 미리보기 (2026-11-13): #/head?cast=all, 반씩 보기 &part=1 · &part=2
    const part = params.get('part') === '1' ? 1 : params.get('part') === '2' ? 2 : undefined;
    return <CastPreview all={part ?? 0} />;
  }
  return cast === '1' ? <CastPreview /> : <CompareKim />;
}

/** 직접 조작 한 번(1프레임)만큼 이동: 누른 방향으로 기존 걷기 속도, 화면 양끝에서 멈춤 */
export function manualStep(x: number, dir: -1 | 0 | 1, dtMs: number): number {
  return clampX(x + (dir * WALK_SPEED * Math.min(dtMs, 100)) / 1000);
}

/** @param all 없으면 로비 테스트 출연자, 0이면 걷기 시트 전체, 1·2면 그 절반 (모두 lobbyX에서 출발해 같은 순서로 걷는다) */
function CastPreview({ all }: { all?: 0 | 1 | 2 } = {}) {
  const cast = useMemo(() => (all === undefined ? lobbyTestCast() : walkPreviewCast(all === 0 ? undefined : all)), [all]);
  const starts = useMemo<Record<string, number>>(() => (all === undefined ? CAST_WALKERS : Object.fromEntries(cast.map((p) => [p.name, p.lobbyX]))), [all, cast]);
  const view = useMemo(() => ({ participants: cast.map((p) => ({ ...p, boarded: false, enteredNext: false })) }) as unknown as PublicView, [cast]);
  // 직접 조작 상태 (렌더링과 무관하게 매 프레임 읽으므로 ref)
  const manual = useRef({ on: false, x: CAST_WALKERS['이혜진']!, dir: 0 as -1 | 0 | 1, last: 0 });
  const [manualOn, setManualOn] = useState(false);
  const press = (dir: -1 | 0 | 1) => {
    const m = manual.current;
    if (!m.on && dir !== 0) { m.on = true; setManualOn(true); }
    m.dir = dir;
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' ? -1 : e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' ? 1 : 0);
    const down = (e: KeyboardEvent) => { const d = key(e); if (d) { e.preventDefault(); press(d); } };
    const up = (e: KeyboardEvent) => { const d = key(e); if (d && manual.current.dir === d) press(0); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);
  const feed = useMemo<LobbyFeed>(() => {
    const t0 = Date.now();
    return {
      players: (now) => cast.map((p) => {
        const m = manual.current;
        if (p.name === '이혜진' && m.on) {
          m.x = manualStep(m.x, m.dir, m.last ? now - m.last : 0);
          m.last = now;
          return { id: p.id, x: m.x, dir: m.dir, scene: 'initial' };
        }
        const start = starts[p.name];
        return { id: p.id, ...(start === undefined ? { x: p.lobbyX, dir: 0 as const } : castPreviewWalk(now - t0, start)), scene: 'initial' };
      }),
    };
  }, [cast, starts]);
  const hold = (dir: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); press(dir); },
    onPointerUp: () => press(0), onPointerCancel: () => press(0), onPointerLeave: () => { if (manual.current.dir === dir) press(0); },
  });
  return (
    <div className="projector-frame">
      <div className="projector">
        <ProjectorLobby view={view} feed={feed} />
      </div>
      <div className="walk-test-pad">
        <button type="button" {...hold(-1)}>◀ 왼쪽</button>
        <span>{manualOn ? '이혜진 직접 조작 중 (←/→ 또는 버튼을 누르고 있기)' : '자동 순서: 2초 → · 멈춤 · 2초 ← · 멈춤 (←/→ 누르면 직접 조작)'}</span>
        <button type="button" {...hold(1)}>오른쪽 ▶</button>
        {manualOn && <button type="button" onClick={() => { manual.current.on = false; manual.current.dir = 0; manual.current.last = 0; setManualOn(false); }}>자동 순서</button>}
      </div>
    </div>
  );
}

function CompareKim() {
  const cast = useMemo(() => {
    const official = officialParticipants().find((p) => p.name.normalize('NFC') === '김하선')!;
    // ①·②는 기존 캐릭터 비교용: 공식 명단의 리허설 승인 그림(2026-11-12)은 빼고 쓴다
    const { walkSprite: _w, idleSprite: _i, idleFacing: _f, ...plain } = official.avatar;
    const kim = { ...official, avatar: plain };
    const slide = lobbyTestCast().find((p) => p.name === '김하선')!;
    const walk = testWalkSpriteFor('김하선');
    const head = testHeadSpriteFor('김하선');
    return [
      { ...kim, id: 'head-a', name: '① 기존 캐릭터', avatar: { ...kim.avatar }, lobbyX: 200 },
      { ...kim, id: 'head-b', name: '② 기존 몸 + 승인 머리', avatar: { ...kim.avatar, ...(head ? { headSprite: head } : {}) }, lobbyX: 200 + 220 },
      { ...kim, id: 'head-c', name: '③ 128 걷기 시트', avatar: { ...kim.avatar, ...(walk ? { walkSprite: walk } : {}) }, lobbyX: 200 + 440 },
      { ...slide, id: 'head-d', name: '④ A 슬라이드', lobbyX: 200 + 660 },
    ];
  }, []);
  // #/head?only=d 처럼 하나만 볼 수 있다 (a 기존, b 머리, c 걷기 시트, d 슬라이드)
  const only = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('only');
  const shown = useMemo(() => (only ? cast.filter((p) => p.id === `head-${only}`) : cast), [cast, only]);
  const view = useMemo(() => ({
    participants: shown.map((p) => ({ ...p, boarded: false, enteredNext: false })),
  }) as unknown as PublicView, [shown]);
  const feed = useMemo<LobbyFeed>(() => {
    const t0 = Date.now();
    return { players: (now) => shown.map((p) => ({ id: p.id, ...headPreviewWalk(now - t0, p.lobbyX - 75), scene: 'initial' })) };
  }, [shown]);
  return (
    <div className="projector-frame">
      <div className="projector">
        <ProjectorLobby view={view} feed={feed} />
      </div>
    </div>
  );
}

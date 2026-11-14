/**
 * 휴대폰 로비 화면 (가로). 내 캐릭터를 ◀ ▶로 움직이고, 처음 로비는 소망호 객차 문(계단) 앞에서 "탑승하기"(2026-11-12),
 * 단계 사이 로비는 입구 가까이에서 "입장하기"를 누른다.
 *
 * 흐름: 버튼 누름 → createLobbyPlayer(로컬 이동, 즉시 반응) → 방향이 바뀔 때만 공개 화면에 전송
 *       공개 화면의 1초 스냅샷 → createLobbyMirror → 다른 참가자 표시
 * mode='watch'는 입장 후 대기 화면 뒤에 로비를 보여줄 때(내 캐릭터·버튼 없음).
 * scene: 처음 로비(가운데 포털) 또는 단계 사이 로비(오른쪽 입구, 2026-11-06). 장면이 바뀌면 그 장면의 시작 위치에서 다시 시작하고,
 * 다른 장면의 위치는 보이지 않는다.
 * 승인 모바일 UI (2026-11-14, mobileUi.ts): 내 머리 위 이름표 없음(이름은 왼쪽 위 칩), 처음 로비에서 움직이는 동안 탑승 문 위 「소망호 탑승」 표시,
 * 이동 버튼은 기본·누름·잠김 그림, 탑승 버튼은 문 앞이면 금색·아니면(또는 요청 중) 흐린 그림. 입력 동작은 그대로.
 */
import { useEffect, useRef, useState } from 'react';
import type { PublicView } from '../game/publicView';
import type { JoinParticipant } from '../server/participantJoin';
import { INITIAL_SCENE, type LobbyScene, nearPortal, sceneSpawnX } from '../lobby/geometry';
import { createLobbyRenderer, ENTER_FX_MS, type EnteringActor, type LobbyActor, PHONE_TAG_FONT, phoneCameraLeft, phoneView, seatedIn } from '../lobby/lobbyRenderer';
import { createLobbyMirror, createLobbyPlayer, type LobbyPlayer } from '../lobby/lobbySync';
import type { PhoneLobbyLink } from '../lobby/supabaseLobby';
import type { SnapshotMessage } from '../lobby/lobbySync';
import { initialOnlyLobbyArt, type LobbyArt, loadInitialLobbyArt, loadLobbyArt } from '../lobby/assets/lobbyArt';
import { type ArtProgress, canDrawScene, retryUntil } from '../lobby/assets/artProgress';
import { type EndingArt, loadEndingArt } from '../lobby/endingArt';
import { loadFonts } from '../shared/fonts';
import { boardingMarker, lobbyEnterLabel, mobileUiUrl } from './mobileUi';

export interface LobbyConnector {
  (handlers: { onSnapshot(s: SnapshotMessage): void }): PhoneLobbyLink;
}

interface Props {
  participant: JoinParticipant;
  view: PublicView | null;
  connect: LobbyConnector;
  mode: 'play' | 'watch';
  /** 방금 입장: 내 캐릭터가 포털로 빨려 들어가는 연출을 보여준다 */
  enteringSince?: number | null;
  /** 내 캐릭터 위치 (입장 연출 시작점·재입장 위치 유지) */
  playerRef: React.MutableRefObject<LobbyPlayer | null>;
  busy?: boolean;
  onEnter?(x: number): void;
  scene?: LobbyScene;
  /** 엔딩 광장 단체 사진: 멈춤 (이동 버튼 잠금) */
  frozen?: boolean;
}

/** 이 장면에 아직 남아 있는 사람인가 (처음 로비: 포털 입장 전, 단계 사이 로비: 입구 입장 전) */
export function stillInScene(scene: LobbyScene, p: { boarded: boolean; enteredNext?: boolean }): boolean {
  if (scene.kind === 'ending') return p.boarded; // 엔딩 광장: 게임 참가자 모두
  return scene.kind === 'initial' ? !p.boarded : !p.enteredNext;
}

export function PhoneLobby({ participant, view, connect, mode, enteringSince, playerRef, busy, onEnter, scene = INITIAL_SCENE, frozen = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const enteringRef = useRef(enteringSince);
  enteringRef.current = enteringSince;
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  /** 지금 장면을 그릴 그림이 와서 그리고 있는가 / 받기가 한 번 이상 실패해 다시 시도 중인가 */
  const [artShown, setArtShown] = useState(false);
  const shownRef = useRef(false);
  const [artSlow, setArtSlow] = useState(false);

  // 연결·그리기 루프 (참가자·장면이 바뀌지 않는 한 한 번만)
  useEffect(() => {
    let stopped = false;
    let raf = 0;
    const mirror = createLobbyMirror(participant.id);
    const link = connect({ onSnapshot: (s) => mirror.apply(s, Date.now()) });
    const sc = sceneRef.current;
    if (!playerRef.current || playerRef.current.pid !== participant.id || playerRef.current.scene !== sc.key) {
      // 처음이거나 장면이 바뀜(스테이지 완료 → 단계 사이 로비): 그 장면의 시작 위치에서
      const seat = viewRef.current?.participants.find((p) => p.id === participant.id)?.seat ?? 0;
      playerRef.current = createLobbyPlayer({ pid: participant.id, startX: sceneSpawnX(sc, seat), send: (m) => link.send(m), scene: sc.key });
    } else {
      // 다시 만든 연결로 보내도록 교체 (위치는 유지)
      const prev = playerRef.current;
      playerRef.current = createLobbyPlayer({ pid: participant.id, startX: prev.x(), send: (m) => link.send(m), scene: sc.key });
    }
    const player = playerRef.current;
    if (modeRef.current === 'play') player.announce();

    const leave = () => { player.stopAll(); link.leave({ p: participant.id }); };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') leave();
      else if (modeRef.current === 'play') player.announce();
    };
    const onBlur = () => player.stopAll();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', leave);
    window.addEventListener('blur', onBlur);

    // 그림은 단계적으로 (2026-11-13): 처음 로비 그림이 오면 바로 그리고, 전체·엔딩 그림은 뒤에서 받아 오면 렌더러를 바꾼다.
    // 실패하면 계속 다시 시도한다 (빈 화면으로 남지 않음). 그릴 수 없는 동안은 「불러오는 중」을 보여 준다.
    let art: LobbyArt | null = null;
    let endingArt: EndingArt | null = null;
    const have: ArtProgress = { initial: false, full: false, ending: 'loading' };
    let renderer: ReturnType<typeof createLobbyRenderer> | null = null;
    const rebuild = () => {
      if (!art || !canvasRef.current) return;
      renderer = createLobbyRenderer(canvasRef.current, art, { tagFont: PHONE_TAG_FONT, endingArt, selfTag: false });
    };
    // 탑승 문 표시 그림 (없어도 로비는 그대로 — 받으면 그때부터 보인다)
    let marker: ReturnType<typeof boardingMarker> | null = null;
    const markerImage = new Image();
    markerImage.decoding = 'async';
    markerImage.onload = () => { if (!stopped) marker = boardingMarker(markerImage); };
    markerImage.onerror = () => console.warn('[join] 탑승 문 표시 그림을 불러오지 못했습니다');
    markerImage.src = mobileUiUrl('boardingMarker');
    const isStopped = () => stopped;
    const slow = () => setArtSlow(true);
    void retryUntil(() => Promise.all([loadFonts(), loadInitialLobbyArt()]), { stopped: isStopped, onRetry: slow }).then((r) => {
      if (!r || have.full) return; // 전체 그림이 먼저 왔으면 그대로
      art = initialOnlyLobbyArt(r[1]);
      have.initial = true;
      rebuild();
    });
    void retryUntil(() => Promise.all([loadFonts(), loadLobbyArt()]), { stopped: isStopped, onRetry: slow }).then((r) => {
      if (!r) return;
      art = r[1];
      have.initial = true;
      have.full = true;
      rebuild();
    });
    loadEndingArt().then((e) => { endingArt = e; have.ending = 'ready'; rebuild(); }, (err: unknown) => {
      console.error('[join] 엔딩 광장 그림을 불러오지 못해 겨울 대체 배경을 씁니다', err);
      have.ending = 'failed';
    });

    const loop = () => {
      if (stopped) return;
      raf = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const drawable = !!renderer && !!canvas && canDrawScene(sc.kind, have);
      if (drawable !== shownRef.current) { shownRef.current = drawable; setArtShown(drawable); }
      if (!drawable || !renderer || !canvas) return;
      const now = Date.now();
      const v = viewRef.current;
      const roster = new Map((v?.participants ?? []).map((p) => [p.id, p]));
      const playing = modeRef.current === 'play';
      if (playing) player.tick();
      const selfX = player.x();
      const actors: LobbyActor[] = mirror.players(now, sc.key)
        .filter((p) => roster.has(p.id) && stillInScene(sc, roster.get(p.id)!))
        .map((p) => ({ ...p, name: roster.get(p.id)!.name, avatar: roster.get(p.id)!.avatar }));
      const since = enteringRef.current;
      const entering: EnteringActor[] = [];
      if (playing) actors.push({ id: participant.id, name: participant.name, avatar: participant.avatar, x: selfX, dir: player.dir(), self: true });
      else if (since && now - since < ENTER_FX_MS) entering.push({ id: participant.id, name: participant.name, avatar: participant.avatar, fromX: selfX, startedAt: since });

      const near = playing && nearPortal(selfX, undefined, sc.portalX);
      if (near !== readyRef.current) { readyRef.current = near; setReady(near); }
      const rect = canvas.getBoundingClientRect();
      const { viewW, viewH, top } = phoneView(rect.width, rect.height, sc);
      const focusX = playing || since ? selfX : sc.portalX;
      const seated = v ? seatedIn(sc, v, entering) : [];
      renderer.draw({ now, actors, entering, portalReady: near, scene: sc, seated, marker: playing ? marker : null }, { left: phoneCameraLeft(focusX, viewW), top, viewW, viewH });
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('blur', onBlur);
      leave();
      link.close();
    };
    // connect는 세션 동안 바뀌지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participant.id, scene.key]);

  // 모드 전환: 입장하면 멈추고 로비에서 빠짐, 다시 로비로 오면 위치 알림
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (mode === 'play') player.announce();
    else player.stopAll();
  }, [mode, playerRef]);

  // 단체 사진 멈춤: 바로 정지 (멈춘 위치를 한 번 알림)
  useEffect(() => {
    if (frozen) playerRef.current?.stopAll();
  }, [frozen, playerRef]);

  // 개발·데스크톱 확인용 키보드 조작 (← → 이동, Enter·Space 입장)
  useEffect(() => {
    if (mode !== 'play') return;
    const key = (e: KeyboardEvent, down: boolean) => {
      const player = playerRef.current;
      if (!player) return;
      const dir = frozen ? 0 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (dir) { e.preventDefault(); if (down) player.press(dir); else player.release(dir); }
      if (down && (e.key === 'Enter' || e.key === ' ') && readyRef.current && !busy) onEnter?.(player.x());
    };
    const down = (e: KeyboardEvent) => { if (!e.repeat) key(e, true); };
    const up = (e: KeyboardEvent) => key(e, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [mode, busy, onEnter, playerRef, frozen]);

  return (
    <div className="lobby-stage">
      <canvas ref={canvasRef} className="lobby-canvas" />
      {!artShown && (
        <div className="lobby-loading px-frame" role="status">
          {artSlow ? '연결이 느려요. 로비를 다시 불러오는 중…' : '로비를 불러오는 중…'}
        </div>
      )}
      {mode === 'play' && (
        <>
          <div className={`lobby-pad${frozen ? ' is-frozen' : ''}`} role="group" aria-label="이동">
            <HoldButton label="왼쪽으로" glyph="◀" locked={frozen} onPress={() => { if (!frozen) playerRef.current?.press(-1); }} onRelease={() => playerRef.current?.release(-1)} />
            <HoldButton label="오른쪽으로" glyph="▶" locked={frozen} onPress={() => { if (!frozen) playerRef.current?.press(1); }} onRelease={() => playerRef.current?.release(1)} />
          </div>
          {scene.kind !== 'ending' && <button
            type="button"
            className={`lobby-enter${ready && !busy ? ' is-ready' : ''}${busy ? ' is-busy' : ''}`}
            disabled={!ready || busy}
            aria-busy={busy || undefined}
            onClick={() => { const p = playerRef.current; if (p && !busy) onEnter?.(p.x()); }}
          >
            {lobbyEnterLabel(scene, ready, !!busy)}
          </button>}
        </>
      )}
    </div>
  );
}

/**
 * 누르고 있는 동안만 이동하는 버튼.
 * 손가락을 떼거나(pointerup) 시스템이 터치를 취소하거나(pointercancel) 손가락이 버튼 밖으로 나가 포인터를 잃으면 즉시 멈춘다.
 * 그림: 기본 / 누르는 중(is-pressed — 터치에서는 :active가 믿을 만하지 않아 상태로 표시) / 잠김(locked: 단체 사진 멈춤).
 * 잠김은 disabled 속성 대신 aria-disabled로 표시한다 — 누르고 있던 손가락을 뗄 때(pointerup) 정지가 항상 전달되게 (기존 동작 그대로).
 */
function HoldButton({ label, glyph, locked = false, onPress, onRelease }: { label: string; glyph: string; locked?: boolean; onPress(): void; onRelease(): void }) {
  const active = useRef(false);
  const [pressed, setPressed] = useState(false);
  const end = () => { setPressed(false); if (active.current) { active.current = false; onRelease(); } };
  return (
    <button
      type="button"
      className={`lobby-move${pressed && !locked ? ' is-pressed' : ''}${locked ? ' is-disabled' : ''}`}
      aria-label={label}
      aria-disabled={locked || undefined}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setPressed(true);
        if (!active.current) { active.current = true; onPress(); }
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      {glyph}
    </button>
  );
}

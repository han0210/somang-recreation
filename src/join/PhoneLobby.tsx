/**
 * 휴대폰 로비 화면 (가로). 내 캐릭터를 ◀ ▶로 움직이고, 포털 가까이에서 "입장하기"를 누른다.
 *
 * 흐름: 버튼 누름 → createLobbyPlayer(로컬 이동, 즉시 반응) → 방향이 바뀔 때만 공개 화면에 전송
 *       공개 화면의 1초 스냅샷 → createLobbyMirror → 다른 참가자 표시
 * mode='watch'는 입장 후 대기 화면 뒤에 로비를 보여줄 때(내 캐릭터·버튼 없음).
 */
import { useEffect, useRef, useState } from 'react';
import type { PublicView } from '../game/publicView';
import type { JoinParticipant } from '../server/participantJoin';
import { nearPortal, PORTAL_X, spawnX } from '../lobby/geometry';
import { createLobbyRenderer, ENTER_FX_MS, type EnteringActor, type LobbyActor, PHONE_TAG_FONT, phoneCameraLeft, phoneView } from '../lobby/lobbyRenderer';
import { createLobbyMirror, createLobbyPlayer, type LobbyPlayer } from '../lobby/lobbySync';
import type { PhoneLobbyLink } from '../lobby/supabaseLobby';
import type { SnapshotMessage } from '../lobby/lobbySync';
import { loadLobbyArt } from '../lobby/assets/lobbyArt';
import { loadFonts } from '../shared/fonts';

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
}

export function PhoneLobby({ participant, view, connect, mode, enteringSince, playerRef, busy, onEnter }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const enteringRef = useRef(enteringSince);
  enteringRef.current = enteringSince;
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);

  // 연결·그리기 루프 (참가자가 바뀌지 않는 한 한 번만)
  useEffect(() => {
    let stopped = false;
    let raf = 0;
    const mirror = createLobbyMirror(participant.id);
    const link = connect({ onSnapshot: (s) => mirror.apply(s, Date.now()) });
    if (!playerRef.current || playerRef.current.pid !== participant.id) {
      const seat = viewRef.current?.participants.find((p) => p.id === participant.id)?.seat ?? 0;
      playerRef.current = createLobbyPlayer({ pid: participant.id, startX: spawnX(seat), send: (m) => link.send(m) });
    } else {
      // 다시 만든 연결로 보내도록 교체 (위치는 유지)
      const prev = playerRef.current;
      playerRef.current = createLobbyPlayer({ pid: participant.id, startX: prev.x(), send: (m) => link.send(m) });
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

    void Promise.all([loadFonts(), loadLobbyArt()]).then(([, art]) => {
      if (stopped || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const renderer = createLobbyRenderer(canvas, art, { tagFont: PHONE_TAG_FONT });
      const loop = () => {
        if (stopped) return;
        const now = Date.now();
        const v = viewRef.current;
        const roster = new Map((v?.participants ?? []).map((p) => [p.id, p]));
        const playing = modeRef.current === 'play';
        if (playing) player.tick();
        const selfX = player.x();
        const actors: LobbyActor[] = mirror.players(now)
          .filter((p) => roster.has(p.id) && !roster.get(p.id)!.boarded)
          .map((p) => ({ ...p, name: roster.get(p.id)!.name, avatar: roster.get(p.id)!.avatar }));
        const since = enteringRef.current;
        const entering: EnteringActor[] = [];
        if (playing) actors.push({ id: participant.id, name: participant.name, avatar: participant.avatar, x: selfX, dir: player.dir(), self: true });
        else if (since && now - since < ENTER_FX_MS) entering.push({ id: participant.id, name: participant.name, avatar: participant.avatar, fromX: selfX, startedAt: since });

        const near = playing && nearPortal(selfX);
        if (near !== readyRef.current) { readyRef.current = near; setReady(near); }
        const rect = canvas.getBoundingClientRect();
        const { viewW, viewH, top } = phoneView(rect.width, rect.height);
        const focusX = playing || since ? selfX : PORTAL_X;
        renderer.draw({ now, actors, entering, portalReady: near }, { left: phoneCameraLeft(focusX, viewW), top, viewW, viewH });
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }, (err: unknown) => console.error('[join] 로비 그림을 불러오지 못했습니다', err));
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
  }, [participant.id]);

  // 모드 전환: 입장하면 멈추고 로비에서 빠짐, 다시 로비로 오면 위치 알림
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    if (mode === 'play') player.announce();
    else player.stopAll();
  }, [mode, playerRef]);

  // 개발·데스크톱 확인용 키보드 조작 (← → 이동, Enter·Space 입장)
  useEffect(() => {
    if (mode !== 'play') return;
    const key = (e: KeyboardEvent, down: boolean) => {
      const player = playerRef.current;
      if (!player) return;
      const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (dir) { e.preventDefault(); if (down) player.press(dir); else player.release(dir); }
      if (down && (e.key === 'Enter' || e.key === ' ') && readyRef.current && !busy) onEnter?.(player.x());
    };
    const down = (e: KeyboardEvent) => { if (!e.repeat) key(e, true); };
    const up = (e: KeyboardEvent) => key(e, false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [mode, busy, onEnter, playerRef]);

  return (
    <div className="lobby-stage">
      <canvas ref={canvasRef} className="lobby-canvas" />
      {mode === 'play' && (
        <>
          <div className="lobby-pad" aria-label="이동">
            <HoldButton label="왼쪽으로" glyph="◀" onPress={() => playerRef.current?.press(-1)} onRelease={() => playerRef.current?.release(-1)} />
            <HoldButton label="오른쪽으로" glyph="▶" onPress={() => playerRef.current?.press(1)} onRelease={() => playerRef.current?.release(1)} />
          </div>
          <button
            type="button"
            className={`lobby-enter ${ready ? 'is-ready' : ''}`}
            disabled={!ready || busy}
            onClick={() => { const p = playerRef.current; if (p) onEnter?.(p.x()); }}
          >
            {busy ? '입장 중…' : '입장하기'}
          </button>
        </>
      )}
    </div>
  );
}

/**
 * 누르고 있는 동안만 이동하는 버튼.
 * 손가락을 떼거나(pointerup) 시스템이 터치를 취소하거나(pointercancel) 손가락이 버튼 밖으로 나가 포인터를 잃으면 즉시 멈춘다.
 */
function HoldButton({ label, glyph, onPress, onRelease }: { label: string; glyph: string; onPress(): void; onRelease(): void }) {
  const active = useRef(false);
  const end = () => { if (active.current) { active.current = false; onRelease(); } };
  return (
    <button
      type="button"
      className="lobby-move"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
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

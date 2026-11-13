/**
 * 처음 로비 「주황색 지붕 소망역」 검수 (#/lobby, 개발용 · 서버 무관). 배포 빌드에는 들어가지 않는다.
 *
 * - 프로젝터: 실제 로비 렌더러(ProjectorLobby) + 실제 로비 UI(LobbyHud) 그대로. 운영자 QR 보이기/숨기기를 흉내 낸다.
 * - 참가자: 승인 캐릭터 그림만 빌려 쓰고 이름은 가상(참가자 01 …). 실명은 화면·캡처에 쓰지 않는다.
 * - 「탑승」: 한 명씩 공개 상태의 boarded를 켜서 객차 문으로 들어가는 연출을 본다 (실제는 participant-join BOARD).
 * - 「직접 조작」: 참가자 01을 ←/→로 움직여 문 앞 범위를 확인한다.
 * - #/lobby?n=20&boarded=17: 가상 참가자 수(기본 10, 최대 20)와 처음부터 탑승한 사람 수 — 창가 20자리 확인. 「모두 탑승」으로 한 번에.
 * - #/lobby?scene=transit: 단계 사이 로비(예전 역 그림 + 소망호 v2 열차) 확인.
 * - #/lobby?phone=1: 휴대폰 가로 화면(PhoneLobby, 844 × 390) — 연결 없이 내 캐릭터만. 문 앞에서 「탑승하기」가 켜진다.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { lobbyTestCast } from '../data/lobbyTestCast';
import { officialParticipants } from '../data/officialRoster';
import type { PublicView } from '../game/publicView';
import { BOARDING_DOOR_X, clampX, nearPortal, spawnX, transitScene, WALK_SPEED } from '../lobby/geometry';
import type { LobbyPlayer } from '../lobby/lobbySync';
import { LobbyHud } from '../projector/LobbyHud';
import { type LobbyFeed, ProjectorLobby } from '../projector/ProjectorLobby';
import { PhoneLobby } from '../join/PhoneLobby';

const SIZES = [
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

/** 가상 참가자 n명 (기본 10, 최대 20; 그림만 공식 명단·테스트 출연자 것, 이름은 가상) */
function previewCast(n = Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('n') ?? 10)) {
  const cast = lobbyTestCast();
  const extra = officialParticipants().filter((p) => !cast.some((c) => c.id === p.id)).slice(0, Math.max(0, Math.min(20, n) - cast.length));
  return [...cast, ...extra].map((p, i) => ({ ...p, name: `참가자 ${String(i + 1).padStart(2, '0')}`, seat: i, x: spawnX(i) }));
}

export function LobbyPreview() {
  const phone = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('phone') === '1';
  return phone ? <PhonePreview /> : <ProjectorPreview />;
}

function ProjectorPreview() {
  const cast = useMemo(previewCast, []);
  const [size, setSize] = useState(0);
  const [qr, setQr] = useState(true);
  // #/lobby?n=20&boarded=17: 처음부터 탑승한 사람 수 (소망호 20자리 검수, 2026-11-13)
  const [boarded, setBoarded] = useState<string[]>(() => {
    const k = Number(new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('boarded') ?? 0);
    return cast.slice(0, Number.isInteger(k) && k > 0 ? k : 0).map((p) => p.id);
  });
  const [panel, setPanel] = useState(true);
  const manual = useRef({ x: cast[0]!.x, dir: 0 as -1 | 0 | 1, last: 0 });
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0);
    const down = (e: KeyboardEvent) => { const d = key(e); if (d) { e.preventDefault(); manual.current.dir = d; } };
    const up = (e: KeyboardEvent) => { if (key(e) === manual.current.dir) manual.current.dir = 0; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);
  const view = useMemo(() => ({
    phase: 'lobby',
    participants: cast.map((p) => ({ ...p, boarded: boarded.includes(p.id), enteredNext: false, points: 0, rank: null })),
  }) as unknown as PublicView, [cast, boarded]);
  const feed = useMemo<LobbyFeed>(() => ({
    players: (now) => cast.map((p, i) => {
      if (i !== 0) return { id: p.id, x: p.x, dir: 0 as const, scene: 'initial' };
      const m = manual.current;
      m.x = clampX(m.x + (m.dir * WALK_SPEED * Math.min(m.last ? now - m.last : 0, 100)) / 1000);
      m.last = now;
      return { id: p.id, x: m.x, dir: m.dir, scene: 'initial' };
    }),
  }), [cast]);
  const next = cast.find((p) => !boarded.includes(p.id));
  const s = SIZES[size]!;
  const transit = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('scene') === 'transit';
  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>처음 로비 · 주황색 지붕 소망역</strong>
          <span className="r1p-src">가상 이름</span>
          <span className="r1p-group">{SIZES.map((x, i) => <button key={x.label} className={i === size ? 'primary' : ''} onClick={() => setSize(i)}>{x.label}</button>)}</span>
          <button onClick={() => setQr((v) => !v)}>{qr ? 'QR 숨기기 (운영자)' : 'QR 보이기 (운영자)'}</button>
          <button disabled={!next} onClick={() => next && setBoarded((b) => [...b, next.id])}>탑승: {next?.name ?? '모두 탑승'}</button>
          <button onClick={() => setBoarded(cast.map((p) => p.id))}>모두 탑승 ({cast.length}명)</button>
          <button onClick={() => setBoarded([])}>탑승 초기화</button>
          <span data-testid="door-state">참가자 01 x {Math.round(manual.current.x)} · 문 {BOARDING_DOOR_X}</span>
          <button onClick={() => setPanel(false)}>도구 숨기기</button>
        </div>
      )}
      {!panel && <button className="r1p-show" onClick={() => setPanel(true)}>도구</button>}
      <div className="r1p-stage">
        <div className="projector-frame r1p-fixed" style={{ width: s.w, height: s.h }}>
          <div className="projector">
            {transit
              ? <ProjectorLobby view={view} feed={feed} scene={transitScene(2, 'SPEED QUIZ')} />
              : <><ProjectorLobby view={view} feed={feed} /><div className="overlay"><LobbyHud view={view} qrVisible={qr} /></div></>}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhonePreview() {
  const me = useMemo(() => previewCast()[3]!, []);
  const playerRef = useRef<LobbyPlayer | null>(null);
  const [entering, setEntering] = useState<number | null>(null);
  const [log, setLog] = useState('');
  const view = useMemo(() => ({ phase: 'lobby', participants: [{ ...me, boarded: entering !== null, enteredNext: false }] }) as unknown as PublicView, [me, entering]);
  const connect = useMemo(() => () => ({ send() {}, leave() {}, close() {} }), []);
  return (
    <div style={{ padding: 12, background: '#050b18', minHeight: '100vh', color: '#eee', fontSize: 13 }}>
      <div data-testid="phone-log">휴대폰 가로 (844 × 390) · 가상 이름 · {log}</div>
      <div className="join join-landscape" style={{ position: 'relative', width: 844, height: 390, overflow: 'hidden', marginTop: 8, minHeight: 0 }}>
        <PhoneLobby participant={{ id: me.id, name: me.name, avatar: me.avatar }} view={view} connect={connect} playerRef={playerRef}
          mode={entering === null ? 'play' : 'watch'} enteringSince={entering}
          onEnter={(x) => { setLog(`탑승 요청 x=${Math.round(x)} (문 ${BOARDING_DOOR_X}, 범위 안: ${nearPortal(x, undefined, BOARDING_DOOR_X)})`); setEntering(Date.now()); }} />
      </div>
    </div>
  );
}

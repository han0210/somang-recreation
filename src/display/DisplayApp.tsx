/**
 * 공개 화면 (/display). 읽기 전용: 명령을 보내지 않고 공개 상태(PublicView)만 받아 그린다.
 * 운영자 조작 요소는 없다. 전체화면 버튼은 이 화면 자체의 표시 설정일 뿐 게임 조작이 아니다.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ProjectorScreen } from '../projector/ProjectorScreen';
import { browserStorage, createBrowserPublicTransport, createPublicSource, type PublicStateSource, watchBrowserStorage } from '../sync/publicChannel';
import { createRealtimePublicTransport } from '../sync/realtimePublicTransport';
import { getSupabase } from '../sync/supabaseClient';
import { createSupabasePublicApi } from '../sync/supabasePublicApi';
import { rosterKey } from './rosterKey';
import { GameTitle } from '../shared/GameTitle';
import { createLobbyHub, type LobbyHub } from '../lobby/lobbySync';
import { connectLobbyHub } from '../lobby/supabaseLobby';

/**
 * 서버 모드: Supabase public_states (anon 읽기 전용) + Realtime
 * 로컬 모드: 같은 브라우저의 운영자 창 (BroadcastChannel)
 */
function createSource(): PublicStateSource {
  const client = getSupabase();
  if (client) return createPublicSource({ transport: createRealtimePublicTransport(createSupabasePublicApi(client)) });
  return createPublicSource({ transport: createBrowserPublicTransport(), storage: browserStorage(), watchStorage: watchBrowserStorage });
}

/**
 * 로비 허브: 공개 화면(/display/)만 휴대폰들의 이동 메시지를 받아 모으고 1초마다 스냅샷을 보낸다.
 * DB에 저장하지 않는다 (Realtime Broadcast). 서버 모드가 아니면(로컬 리허설) 허브 없이 배경만 보인다.
 */
function useLobbyHub(): LobbyHub | null {
  const [hub, setHub] = useState<LobbyHub | null>(null);
  useEffect(() => {
    const client = getSupabase();
    if (!client) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    const h = createLobbyHub();
    createSupabasePublicApi(client).resolveSessionId().then((sessionId) => {
      if (cancelled || !sessionId) return;
      stop = connectLobbyHub(client, sessionId, h);
      setHub(h);
    }, (err: unknown) => console.error('[display] 로비 연결 실패 (게임 진행에는 영향 없음)', err));
    return () => { cancelled = true; stop?.(); };
  }, []);
  return hub;
}

export function DisplayApp() {
  // 수신 객체는 effect 안에서 만들고 정리한다. (예전에는 useMemo로 한 번 만들고 정리 때 닫아서,
  // React StrictMode 재마운트 후 닫힌 객체를 계속 써 "운영자 화면 연결을 기다리는 중"에서 멈췄다)
  const [source, setSource] = useState<PublicStateSource | null>(null);
  useEffect(() => {
    const s = createSource();
    setSource(s);
    // 네트워크 복구·화면 복귀 시 최신 상태를 다시 요청 (재연결 복구)
    const refresh = () => { if (document.visibilityState === 'visible') s.refresh(); };
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
      s.close();
    };
  }, []);
  if (!source) return <TitleScreen status="공개 화면을 준비하는 중…" />;
  return <DisplayScreen source={source} />;
}

function DisplayScreen({ source }: { source: PublicStateSource }) {
  const lobby = useLobbyHub();
  // 운영자가 QR 패널을 숨기면 포털이 드러난다 (화면 연출 신호, 새로 열면 기본 표시)
  const [qrVisible, setQrVisible] = useState(true);
  useEffect(() => source.onSignal((s) => {
    if (s === 'qr-show') setQrVisible(true);
    if (s === 'qr-hide') setQrVisible(false);
  }), [source]);
  const received = useSyncExternalStore(source.subscribe, source.hasReceived);
  // 명단이 바뀌면(예: 운영자 연결 전 빈 화면 → 명단 도착) 장면을 새로 만든다
  const roster = useSyncExternalStore(source.subscribe, () => rosterKey(source.getView()));

  return (
    <>
      <ProjectorScreen key={roster} source={source} lobby={lobby} qrVisible={qrVisible} />
      {!received && <TitleScreen status="운영자 화면 연결을 기다리는 중…" />}
      <button className="fullscreen-btn" onClick={() => void document.documentElement.requestFullscreen?.()}>
        전체화면
      </button>
    </>
  );
}

/** 시작·연결 대기 화면: 공식 제목과 부제 (프로젝터 1920 × 1080 기준) */
function TitleScreen({ status }: { status: string }) {
  return (
    <div className="title-screen">
      <GameTitle variant="hero" />
      <p className="title-screen-status">{status}</p>
    </div>
  );
}

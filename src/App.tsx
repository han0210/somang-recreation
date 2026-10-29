/**
 * 해시 라우팅: #/host(진행자) · #/projector(프로젝터) · #/demo(한 화면 데모) · 기본(메뉴)
 * 라우터 라이브러리 없이 해시만 쓰는 이유: 정적 호스팅/로컬 파일 어디서든 새로고침해도 동작하도록.
 */
import { useEffect, useMemo, useState } from 'react';
import type { ThemeKey } from './art/themes';
import { GAME_CONTEXT } from './data';
import { ArtPreview } from './dev/ArtPreview';
import { ChibiPreview } from './dev/ChibiPreview';
import { DesignDemo } from './dev/DesignDemo';
import { DesignV2 } from './design2/DesignV2';
import { TrainDemo } from './design3/TrainDemo';
import { HostPanel } from './host/HostPanel';
import { ProjectorScreen } from './projector/ProjectorScreen';
import { createHostStore, createViewerStore } from './shared/gameStore';

function useHashRoute(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash.replace(/^#\/?/, '');
}

function HostPage() {
  const store = useMemo(() => createHostStore(GAME_CONTEXT), []);
  return <HostPanel store={store} ctx={GAME_CONTEXT} />;
}

function ProjectorPage() {
  const source = useMemo(() => createViewerStore(GAME_CONTEXT), []);
  return (
    <>
      <ProjectorScreen source={source} />
      <button className="fullscreen-btn" onClick={() => void document.documentElement.requestFullscreen?.()}>
        전체화면
      </button>
    </>
  );
}

function DemoPage() {
  const store = useMemo(() => createHostStore(GAME_CONTEXT), []);
  return (
    <div className="demo">
      <div className="demo-projector"><ProjectorScreen source={store} /></div>
      <div className="demo-host"><HostPanel store={store} ctx={GAME_CONTEXT} compact /></div>
    </div>
  );
}

function Menu() {
  return (
    <div className="menu">
      <h1>소망부 픽셀 어드벤처</h1>
      <a href="#/train">소망부 구원열차 시안</a>
      <a href="#/design2">STAGE 1 디자인 시안 v2</a>
      <a href="#/design">디자인 데모 (배경·효과 비교)</a>
      <a href="#/demo">한 화면 데모 (프로젝터 + 진행자)</a>
      <a href="#/host">진행자 화면 (노트북)</a>
      <a href="#/projector">프로젝터 화면 (TV)</a>
    </div>
  );
}

export function App() {
  const route = useHashRoute();
  if (route === 'host') return <HostPage />;
  if (route === 'projector') return <ProjectorPage />;
  if (route === 'demo') return <DemoPage />;
  if (route === 'design') return <DesignDemo />;
  if (route === 'chibi') return <ChibiPreview />;
  if (route === 'design2') return <DesignV2 />;
  if (route === 'train') return <TrainDemo />;
  if (route.startsWith('art')) return <ArtPreview themeKey={(route.split('?')[1] || 'forest') as ThemeKey} />;
  return <Menu />;
}

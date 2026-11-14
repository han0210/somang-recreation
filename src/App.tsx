/**
 * 개발용 메뉴·디자인 데모 페이지 (해시 라우팅).
 * 실제 행사 화면은 별도 페이지다: 운영자 /operator/ · 공개 화면 /display/ (O1).
 * 예전 주소 #/host, #/projector는 새 페이지로 이동시킨다.
 * 라우터 라이브러리 없이 해시만 쓰는 이유: 정적 호스팅/로컬 파일 어디서든 새로고침해도 동작하도록.
 */
import { GAME_TITLE } from './shared/branding';
import { useEffect, useMemo, useState } from 'react';
import type { ThemeKey } from './art/themes';
import { GAME_CONTEXT } from './data';
import { ArtPreview } from './dev/ArtPreview';
import { ChibiPreview } from './dev/ChibiPreview';
import { DesignDemo } from './dev/DesignDemo';
import { EndingPreview } from './dev/EndingPreview';
import { WalkPreview } from './dev/WalkPreview';
import { Room1Preview } from './dev/Room1Preview';
import { Stage1Preview } from './dev/Stage1Preview';
import { Stage2Preview } from './dev/Stage2Preview';
import { Room2Preview } from './dev/Room2Preview';
import { LobbyPreview } from './dev/LobbyPreview';
import { JoinUiPreview } from './dev/JoinUiPreview';
import { Room3Preview } from './dev/Room3Preview';
import { GearVaultPlaytest } from './dev/GearVaultPlaytest';
import { HeadPreview } from './dev/HeadPreview';
import { DesignV2 } from './design2/DesignV2';
import { TrainDemo } from './design3/TrainDemo';
import { HostPanel } from './host/HostPanel';
import { ProjectorScreen } from './projector/ProjectorScreen';
import { createHostStore } from './shared/gameStore';

function useHashRoute(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash.replace(/^#\/?/, '');
}

/** 예전 해시 주소를 새 페이지로 이동 */
function Redirect({ to }: { to: string }) {
  useEffect(() => window.location.replace(to), [to]);
  return null;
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
      <h1>{GAME_TITLE} · 개발 메뉴</h1>
      <a href="#/train">소망호(열차) 시안</a>
      <a href="#/design2">STAGE 1 디자인 시안 v2</a>
      <a href="#/design">디자인 데모 (배경·효과 비교)</a>
      <a href="#/demo">한 화면 데모 (프로젝터 + 진행자)</a>
      <a href="#/ending?mode=populated">크리스마스 엔딩 광장 검수</a>
      <a href="#/stage1">STAGE 1 프로젝터 미리보기 (서버 무관, 가상 글자·이름)</a>
      <a href="#/stage2">STAGE 2 프로젝터 미리보기 (서버 무관, 가상 이름·문제)</a>
      <a href="#/room1">STAGE 3 ROOM 1 디자인 미리보기 (서버 무관)</a>
      <a href="#/room2">STAGE 3 ROOM 2 디자인 미리보기 (서버 무관)</a>
      <a href="#/room3">STAGE 3 ROOM 3 미리보기 (서버 무관)</a>
      <a href="#/lobby">처음 로비 · 주황색 지붕 소망역 검수 (서버 무관, 가상 이름)</a>
      <a href="#/join-ui">참가자 휴대폰 화면 (승인 모바일 UI, 가상 서버·가상 이름)</a>
      <a href="#/gear-vault">ROOM 3 기어 금고 플레이테스트 (독립 퍼즐 프로토타입)</a>
      <a href="#/head">머리만 교체 테스트 (김하선: 기존 몸 + 승인 머리)</a>
      <a href="#/head?cast=1">걷기 시트 테스트 (이혜진 128 걷기 · 로비 테스트 출연자, ←/→ 직접 조작)</a>
      <a href="#/head?cast=all">걷기 시트 전체 미리보기 (승인·검토 중 캐릭터 18명, &amp;part=1·2로 반씩)</a>
      <a href="#/walk">걷기 시트 검수 (김하선 파일럿, 테스트 파생본)</a>
      <a href="./operator/">운영자 화면 /operator (노트북)</a>
      <a href="./display/">공개 화면 /display (프로젝터)</a>
    </div>
  );
}

export function App() {
  const route = useHashRoute();
  if (route === 'host') return <Redirect to="./operator/" />;
  if (route === 'projector') return <Redirect to="./display/" />;
  if (route === 'demo') return <DemoPage />;
  if (route === 'design') return <DesignDemo />;
  if (route.startsWith('ending')) return <EndingPreview />;
  if (route.startsWith('walk')) return <WalkPreview />;
  if (route.startsWith('stage1')) return <Stage1Preview />;
  if (route.startsWith('stage2')) return <Stage2Preview />;
  if (route.startsWith('room1')) return <Room1Preview />;
  if (route.startsWith('room2')) return <Room2Preview />;
  if (route.startsWith('room3')) return <Room3Preview />;
  if (route.startsWith('lobby')) return <LobbyPreview />;
  if (route.startsWith('join-ui')) return <JoinUiPreview />;
  if (route.startsWith('gear-vault')) return <GearVaultPlaytest />;
  if (route.startsWith('head')) return <HeadPreview />;
  if (route === 'chibi') return <ChibiPreview />;
  if (route === 'design2') return <DesignV2 />;
  if (route === 'train') return <TrainDemo />;
  if (route.startsWith('art')) return <ArtPreview themeKey={(route.split('?')[1] || 'forest') as ThemeKey} />;
  return <Menu />;
}

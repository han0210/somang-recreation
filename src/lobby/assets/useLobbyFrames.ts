/** 로비 UI 틀(승인 에셋 시트에서 잘라낸 것)을 data URL로 쓰는 React 훅. 불러오기 전에는 null */
import { useEffect, useState } from 'react';
import { type FrameUrls, frameUrls, loadLobbyArt } from './lobbyArt';

let cached: FrameUrls | null = null;

export function useLobbyFrames(): FrameUrls | null {
  const [urls, setUrls] = useState<FrameUrls | null>(cached);
  useEffect(() => {
    if (cached) return;
    let alive = true;
    loadLobbyArt().then((art) => {
      cached ??= frameUrls(art);
      if (alive) setUrls(cached);
    }, (err: unknown) => console.error('[lobby] UI 틀을 불러오지 못했습니다', err));
    return () => { alive = false; };
  }, []);
  return urls;
}

/** 휴대폰 화면 CSS 변수로 등록 (패널·버튼이 같은 승인 틀을 쓴다) */
export function installFrameVars(urls: FrameUrls): void {
  const root = document.documentElement.style;
  root.setProperty('--px-wood', `url(${urls.small})`);
  root.setProperty('--px-dark', `url(${urls.dark})`);
  root.setProperty('--px-parch', `url(${urls.parchment})`);
  root.setProperty('--px-title', `url(${urls.title})`);
}

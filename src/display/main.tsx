/**
 * /display 진입점: 프로젝터·외부 모니터용 공개 화면.
 * 이 진입점에서 닿는 코드는 문제·정답 데이터(src/data)와 운영자 코드를 가져오지 않는다
 * (src/display/importBoundary.test.ts, scripts/check-public-bundle.mjs로 검사).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DisplayApp } from './DisplayApp';
import { loadFonts } from '../shared/fonts';
import '../styles.css';

// 모든 화면 공통 픽셀 폰트(Galmuri) 등록 — 새 스테이지·미리보기도 따로 부르지 않아도 같은 폰트 (docs/UI_UX.md 「글꼴」)
void loadFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DisplayApp />
  </StrictMode>,
);

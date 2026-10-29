/**
 * /display 진입점: 프로젝터·외부 모니터용 공개 화면.
 * 이 진입점에서 닿는 코드는 문제·정답 데이터(src/data)와 운영자 코드를 가져오지 않는다
 * (src/display/importBoundary.test.ts, scripts/check-public-bundle.mjs로 검사).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DisplayApp } from './DisplayApp';
import '../styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DisplayApp />
  </StrictMode>,
);

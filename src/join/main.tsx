/** /join/ 진입점: 참가자 휴대폰용 탑승 페이지 (문제·정답 데이터와 운영자 코드를 가져오지 않는다) */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { JoinApp } from './JoinApp';
import { loadFonts } from '../shared/fonts';
import '../styles.css';

// 모든 화면 공통 픽셀 폰트(Galmuri) 등록 — 새 스테이지·미리보기도 따로 부르지 않아도 같은 폰트 (docs/UI_UX.md 「글꼴」)
void loadFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <JoinApp />
  </StrictMode>,
);

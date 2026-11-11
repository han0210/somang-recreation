/** /operator 진입점: 운영자 전용 화면 (비공개 문제 데이터 포함) */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OperatorApp } from './OperatorApp';
import { loadFonts } from '../shared/fonts';
import '../styles.css';

// 모든 화면 공통 픽셀 폰트(Galmuri) 등록 — 새 스테이지·미리보기도 따로 부르지 않아도 같은 폰트 (docs/UI_UX.md 「글꼴」)
void loadFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OperatorApp />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadFonts } from './shared/fonts';
import './styles.css';

// 모든 화면 공통 픽셀 폰트(Galmuri) 등록 — 새 스테이지·미리보기도 따로 부르지 않아도 같은 폰트 (docs/UI_UX.md 「글꼴」)
void loadFonts();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

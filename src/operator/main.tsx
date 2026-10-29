/** /operator 진입점: 운영자 전용 화면 (비공개 문제 데이터 포함) */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OperatorApp } from './OperatorApp';
import '../styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OperatorApp />
  </StrictMode>,
);

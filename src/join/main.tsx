/** /join/ 진입점: 참가자 휴대폰용 탑승 페이지 (문제·정답 데이터와 운영자 코드를 가져오지 않는다) */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { JoinApp } from './JoinApp';
import '../styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <JoinApp />
  </StrictMode>,
);

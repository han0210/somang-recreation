/**
 * 운영자 화면 (/operator) 모드 선택.
 * - 서버 모드: VITE_SUPABASE_URL·VITE_SUPABASE_ANON_KEY가 있으면 로그인 → Edge Function으로 명령 처리
 * - 로컬 모드: 개발 서버 또는 `--mode offline` 빌드에서만. 실제 배포 빌드에서는 아래 조건이 상수 false가 되어
 *   LocalOperatorApp(번들된 문제 데이터 포함)이 빌드 결과에서 제거된다 (npm run check:public-bundle로 확인).
 */
import { lazy, Suspense } from 'react';
import { isServerMode } from '../sync/supabaseClient';
import { ServerOperatorApp } from './ServerOperatorApp';

const LOCAL_MODE_AVAILABLE = import.meta.env.DEV || import.meta.env.MODE === 'offline';
const LocalOperatorApp = LOCAL_MODE_AVAILABLE ? lazy(() => import('./LocalOperatorApp')) : null;

export function OperatorApp() {
  if (isServerMode()) return <ServerOperatorApp />;
  if (LocalOperatorApp) {
    return (
      <Suspense fallback={<div className="operator-center">불러오는 중…</div>}>
        <LocalOperatorApp />
      </Suspense>
    );
  }
  return (
    <div className="operator-center">
      서버 설정이 없습니다. 배포 환경 변수 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY를 확인해 주세요.
    </div>
  );
}

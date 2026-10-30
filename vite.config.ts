/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import { isBrowserSafeKey } from './src/sync/supabaseKey';
import react from '@vitejs/plugin-react';

// base: './' — 정적 호스팅(하위 경로)에서도 동작하도록 상대 경로로 빌드
// 페이지 3개를 따로 빌드한다 (O1). /display 번들에는 운영자 코드·문제 데이터가 들어가지 않는다.
// - index.html: 개발용 메뉴·디자인 데모 / operator/index.html: 운영자 / display/index.html: 공개 화면
// (상대 경로는 프로젝트 루트 기준으로 해석된다)

/**
 * 빌드 안전장치: VITE_ 변수는 번들에 그대로 들어가므로 비밀 키가 들어 있으면 빌드를 멈춘다.
 * (sb_secret_… 또는 service_role JWT. publishable/anon 키만 허용)
 */
function assertNoSecretsInClientEnv(mode: string): void {
  const env = loadEnv(mode, '.', 'VITE_');
  for (const [name, value] of Object.entries(env)) {
    if (value.startsWith('sb_secret_') || (name === 'VITE_SUPABASE_ANON_KEY' && value && !isBrowserSafeKey(value))) {
      throw new Error(`${name}에 브라우저에 넣으면 안 되는 키가 있습니다. publishable(sb_publishable_…) 키를 사용하세요.`);
    }
  }
}

export default defineConfig(({ mode }) => {
  assertNoSecretsInClientEnv(mode);
  return {
    base: './',
    plugins: [react()],
    build: {
      rolldownOptions: {
        // 실제 배포(production) 빌드에는 개발용 메뉴·디자인 데모(index.html, 문제 데이터 포함)를 넣지 않는다.
        // `vite build --mode offline`은 비상용 로컬 모드 빌드로 전부 포함한다.
        input: {
          ...(mode === 'production' ? {} : { main: 'index.html' }),
          operator: 'operator/index.html',
          display: 'display/index.html',
          join: 'join/index.html',
        },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});

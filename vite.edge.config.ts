/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

/**
 * Supabase Edge Function용 서버 번들 (Deno에서 실행).
 * 게임 엔진(src/game)을 그대로 묶어 서버와 클라이언트가 같은 규칙을 쓰게 한다.
 * 결과물은 빌드 산출물이라 Git에 넣지 않는다 (.gitignore). 배포 전에 항상 다시 만든다.
 */
export default defineConfig({
  build: {
    outDir: 'supabase/functions/_shared',
    emptyOutDir: false,
    minify: false,
    target: 'es2022',
    lib: { entry: 'src/server/edgeEntry.ts', formats: ['es'], fileName: () => 'game-server.js' },
    rolldownOptions: { external: ['@supabase/supabase-js'] },
  },
});

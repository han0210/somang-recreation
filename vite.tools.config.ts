import { defineConfig } from 'vite';

/** 콘텐츠 도구(Node CLI)용 번들. 결과물은 Git에 넣지 않는다 (.gitignore: scripts/.gen/) */
export default defineConfig({
  build: {
    outDir: 'scripts/.gen',
    emptyOutDir: true,
    minify: false,
    target: 'node22',
    lib: { entry: 'src/server/contentTool.ts', formats: ['es'], fileName: () => 'content-tool.js' },
  },
});

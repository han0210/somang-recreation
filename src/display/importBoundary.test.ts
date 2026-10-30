/**
 * 공개 화면 번들 경계 테스트 (O1, TC-073 일부).
 * /display 진입점에서 값(import)으로 닿는 모든 소스 파일을 따라가며,
 * 문제·정답 데이터(src/data), 운영자 화면(src/host, src/operator), 전체 이벤트 로그 저장소(gameStore)가
 * 섞이지 않는지 확인한다. `import type`은 빌드 결과에 남지 않으므로 제외한다.
 */
import { describe, expect, it } from 'vitest';

/** 모든 소스 원문 (Vite 기능으로 읽음: 키는 '/src/...' 경로) */
const SOURCES = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const FORBIDDEN = ['/src/data/', '/src/host/', '/src/operator/', '/src/server/', '/src/shared/gameStore.ts'];

/** 정적 값 import·re-export·동적 import 경로를 추출 (type 전용 import는 제외) */
function importsOf(source: string): string[] {
  const specs: string[] = [];
  const statement = /^\s*(import|export)\s+(?!type\s)([^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;
  for (const m of source.matchAll(statement)) specs.push(m[3]!);
  for (const m of source.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.push(m[1]!);
  return specs;
}

/** '/src/a/b.ts' 기준 상대 경로를 정규화 */
function joinPath(fromFile: string, spec: string): string {
  const parts = fromFile.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

function resolveLocal(fromFile: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null; // 외부 패키지
  const base = joinPath(fromFile, spec);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
  return candidates.find((c) => c in SOURCES) ?? (/\.(css|png)$/.test(base) ? null : `MISSING:${base}`);
}

function reachableFrom(entry: string): string[] {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const source = SOURCES[file];
    if (source === undefined) continue; // MISSING: 아래 테스트에서 실패 처리
    for (const spec of importsOf(source)) {
      const target = resolveLocal(file, spec);
      if (target) queue.push(target);
    }
  }
  return [...seen];
}

describe('/display 번들 경계', () => {
  const files = reachableFrom('/src/display/main.tsx');

  it('공개 화면 구성 요소에 닿는다 (경계 검사가 실제로 동작하는지 확인)', () => {
    expect(files).toContain('/src/display/DisplayApp.tsx');
    expect(files).toContain('/src/projector/ProjectorScreen.tsx');
    expect(files).toContain('/src/sync/publicChannel.ts');
    expect(files.filter((f) => f.startsWith('MISSING:'))).toEqual([]); // 경로 해석 실패가 없어야 검사가 유효
  });

  it('문제·정답 데이터, 운영자 코드, 이벤트 로그 저장소를 가져오지 않는다', () => {
    const leaks = files.filter((f) => FORBIDDEN.some((p) => f.startsWith(p)));
    expect(leaks).toEqual([]);
  });

  it('/join (참가자 휴대폰)도 문제 데이터·운영자 코드·서버 코드를 가져오지 않는다', () => {
    const joinFiles = reachableFrom('/src/join/main.tsx');
    expect(joinFiles).toContain('/src/join/JoinApp.tsx');
    expect(joinFiles.filter((f) => f.startsWith('MISSING:'))).toEqual([]);
    expect(joinFiles.filter((f) => FORBIDDEN.some((p) => f.startsWith(p)))).toEqual([]);
  });

  it('검사기 자체 확인: /operator 진입점은 문제 데이터를 가져온다', () => {
    expect(reachableFrom('/src/operator/main.tsx').some((f) => f.startsWith('/src/data/'))).toBe(true);
  });
});

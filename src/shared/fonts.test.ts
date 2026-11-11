/**
 * 글꼴 규칙 검사: 모든 게임 화면은 Galmuri 픽셀 폰트 (2026-11-11 사용자 결정, docs/UI_UX.md 「글꼴」).
 * - 진입점 4곳이 시작할 때 폰트를 등록한다 → 새 스테이지·미리보기도 같은 폰트.
 * - 기본 글꼴(:root)은 Galmuri, 게임 화면 CSS에 다른 글꼴을 새로 쓰지 않는다 (운영자 조작 패널 예외).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT } from './fonts';

const ENTRIES = ['src/main.tsx', 'src/display/main.tsx', 'src/operator/main.tsx', 'src/join/main.tsx'];
/** 시스템 글꼴을 쓰는 운영자·개발 도구 화면 (게임 화면이 아님) */
const SYSTEM_FONT_ALLOWED = ['.host', '.design-panel'];

describe('Galmuri 픽셀 폰트 공통 적용', () => {
  it('진입점 4곳 모두 시작할 때 loadFonts()로 등록한다', () => {
    for (const f of ENTRIES) {
      const src = readFileSync(f, 'utf8');
      expect([f, src.includes("from './shared/fonts'") || src.includes("from '../shared/fonts'")]).toEqual([f, true]);
      expect([f, /\bvoid loadFonts\(\);/.test(src)]).toEqual([f, true]);
    }
  });
  it('기본 글꼴(:root)은 Galmuri11', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    expect(root).toContain(`--font-pixel: ${FONT.base}`);
    expect(root).toMatch(/font-family: var\(--font-pixel\)/);
  });
  it('게임 화면 CSS에는 Galmuri가 아닌 글꼴을 새로 지정하지 않는다 (운영자 조작 패널만 예외)', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const bad = css.split('\n').filter((line) => /font-family:/.test(line) && !/Galmuri|var\(--font-pixel/.test(line) && !SYSTEM_FONT_ALLOWED.some((s) => line.trimStart().startsWith(s)));
    expect(bad).toEqual([]);
  });
});

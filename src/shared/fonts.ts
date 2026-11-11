/**
 * Galmuri 픽셀 폰트(OFL) 등록.
 * Phaser는 캔버스에 글자를 그리기 때문에, 폰트가 로드되기 전에 텍스트를 만들면 기본 폰트로 그려진다.
 * → 게임 생성 전에 반드시 loadFonts()를 기다린다.
 *
 * 프로젝트 규칙 (2026-11-11): 모든 게임 화면(공개 화면·참가자 휴대폰·스테이지·방탈출·미리보기)의 글꼴은 Galmuri 픽셀 폰트.
 * - 진입점 4곳(src/main.tsx · display · operator · join)이 시작할 때 loadFonts()를 부른다 → 새 화면은 따로 부르지 않아도 된다.
 * - CSS는 :root의 var(--font-pixel)(= Galmuri11)을 상속한다. 다른 글꼴을 새로 지정하지 않는다 (운영자 조작 패널만 예외).
 * - 검사: src/shared/fonts.test.ts
 */
import g11 from 'galmuri/dist/Galmuri11.woff2?url';
import g11Bold from 'galmuri/dist/Galmuri11-Bold.woff2?url';
import g11Cond from 'galmuri/dist/Galmuri11-Condensed.woff2?url';
import g14 from 'galmuri/dist/Galmuri14.woff2?url';

export const FONT = {
  base: 'Galmuri11',
  condensed: 'Galmuri11Condensed',
  large: 'Galmuri14', // 15px 기준 큰 글씨 (TV에서 멀리서 읽을 이름표)
} as const;

let loading: Promise<void> | null = null;

export function loadFonts(): Promise<void> {
  loading ??= (async () => {
    const faces = [
      new FontFace(FONT.base, `url(${g11})`, { weight: '400' }),
      new FontFace(FONT.base, `url(${g11Bold})`, { weight: '700' }),
      new FontFace(FONT.condensed, `url(${g11Cond})`, { weight: '400' }),
      new FontFace(FONT.large, `url(${g14})`, { weight: '400' }),
    ];
    await Promise.all(faces.map(async (f) => document.fonts.add(await f.load())));
  })().catch((err) => {
    console.warn('[fonts] 폰트 로드 실패, 기본 폰트로 진행', err);
  });
  return loading;
}

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAME_SUBTITLE, GAME_TITLE, pageTitle } from './branding';

describe('공식 제목', () => {
  it('승인된 철자 그대로 (hope 소문자, 부제 원문)', () => {
    expect(GAME_TITLE).toBe('Patience of hope');
    expect(GAME_SUBTITLE).toBe('소망으로 이어지는 우리의 여정');
  });
  it('탭 제목', () => {
    expect(pageTitle()).toBe('Patience of hope — 소망으로 이어지는 우리의 여정');
    expect(pageTitle('운영자')).toBe('Patience of hope · 운영자');
  });
  it('HTML 페이지 제목이 공식 제목을 쓴다 (이전 제목 없음)', () => {
    for (const page of ['index.html', 'display/index.html', 'operator/index.html', 'join/index.html']) {
      const html = readFileSync(page, 'utf8');
      expect(html, page).toContain('<title>Patience of hope');
      expect(html, page).not.toMatch(/구원열차|픽셀 어드벤처|Salvation Train|Patience of Hope/);
    }
  });
});

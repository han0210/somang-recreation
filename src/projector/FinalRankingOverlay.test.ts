/**
 * 시상(최종 순위) 카드 캐릭터 (2026-11-16): 참가자 ID의 공개 상태 avatar에서 그 사람의 승인 그림을 고른다.
 * 순위·점수·동점 계산은 기존 그대로 (rankingLayout / prizeGroups) — 여기서는 그림 연결만 본다.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PublicView } from '../game/publicView';
import { FinalRankingOverlay } from './FinalRankingOverlay';

// 테스트 환경(node)에는 캔버스가 없다: 기존 픽셀 캐릭터(대체 그림)가 그려질 수 있게 아무것도 하지 않는 캔버스만 둔다
if (typeof document === 'undefined') {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? (t as Record<PropertyKey, unknown>)[k] : () => ({ data: new Uint8ClampedArray(1 << 16), width: 64, height: 64 })) });
  (globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,' }) };
}

type Row = PublicView['ranking'][number];
const cast = (id: string) => ({ idleSprite: `/assets/characters/cast/${id}-idle-128.png`, walkSprite: `/assets/characters/cast/${id}-walk-128x128x6.png` });
const row = (id: string, name: string, points: number, rank: number, avatar: Record<string, unknown> = {}): Row =>
  ({ id, name, points, rank, avatar: { skin: 1, hairColor: 1, hairStyle: 'short', shirt: 1, ...cast(id), ...avatar } }) as unknown as Row;

/** 카드(시상대)마다 [순위, 이름, 점수, 그림 주소 | 'walk:주소' | 'fallback'] */
function cards(ranking: Row[]) {
  const html = renderToStaticMarkup(createElement(FinalRankingOverlay, { ranking }));
  return [...html.matchAll(/<div class="frk-podium-item[^"]*"><div class="frk-rank">(\d+)위<\/div>(.*?)<div class="frk-name">(.*?)<\/div><div class="frk-points">(\d+)점<\/div><\/div>/g)]
    .map(([, rank, pic, name, points]) => {
      const img = pic!.match(/^<img class="frk-char" src="([^"]+)"/);
      const walk = pic!.match(/frk-char-walk"[^>]*background-image:url\(([^)]+)\)/);
      return [Number(rank), name, Number(points), img ? img[1] : walk ? `walk:${walk[1]}` : pic!.includes('frk-char-fallback') ? 'fallback' : '?'];
    });
}

describe('시상 카드 캐릭터 = 그 참가자의 승인 그림', () => {
  it('1·2위와 공동 3위 두 명이 각자 자기 그림, 이름·점수·순위 그대로', () => {
    const ranking = [row('b03', '김하선', 900, 1), row('s02', '박예은', 700, 2), row('b08', '김예훈', 500, 3), row('s10', '이혜진', 500, 3), row('b01', '유영훈', 300, 5)];
    const got = cards(ranking).sort((a, b) => (a[0] as number) - (b[0] as number) || String(a[1]).localeCompare(String(b[1])));
    expect(got).toEqual([
      [1, '김하선', 900, cast('b03').idleSprite],
      [2, '박예은', 700, cast('s02').idleSprite],
      [3, '김예훈', 500, cast('b08').idleSprite],
      [3, '이혜진', 500, cast('s10').idleSprite],
    ]);
  });
  it('동점이 많아도 카드를 합치거나 빼지 않는다 (공동 3위 세 명 → 카드 세 장, 각자 그림)', () => {
    const ranking = [row('a', '가', 9, 1), row('b', '나', 8, 2), row('c', '다', 7, 3), row('d', '라', 7, 3), row('e', '마', 7, 3)];
    const got = cards(ranking);
    expect(got).toHaveLength(5);
    expect(new Set(got.map((c) => c[3])).size).toBe(5);
    for (const c of got) expect(c[3]).toBe(cast(['a', 'b', 'c', 'd', 'e'][['가', '나', '다', '라', '마'].indexOf(c[1] as string)]!).idleSprite);
  });
  it('Idle 그림이 없으면 그 사람의 걷기 시트 첫 칸, 둘 다 없으면 그 사람의 기존 캐릭터 (다른 사람 그림 아님)', () => {
    const ranking = [row('w', '걷기만', 9, 1, { idleSprite: undefined }), row('n', '그림없음', 8, 2, { idleSprite: undefined, walkSprite: undefined })];
    const got = Object.fromEntries(cards(ranking).map((c) => [c[1], c[3]]));
    expect(got['걷기만']).toBe(`walk:${cast('w').walkSprite}`);
    expect(got['그림없음']).toBe('fallback');
  });
  it('허용되지 않은 주소(외부·다른 폴더)는 쓰지 않고 기존 캐릭터로', () => {
    const got = cards([row('x', '외부', 9, 1, { idleSprite: 'https://evil.example/a.png', walkSprite: '/etc/passwd' })]);
    expect(got[0]![3]).toBe('fallback');
  });
});

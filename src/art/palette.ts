/** 전체 게임 공용 팔레트. 얼굴 픽셀아트 제작 시에도 이 색을 기준으로 맞춘다. */
export const PAL = {
  outline: '#2a1f2d',
  eye: '#2a1f2d',
  mouth: '#b5485a',
  blush: '#f4a0a0',
  glasses: '#3b3b4f',
  white: '#ffffff',
  skin: ['#f9dcc0', '#efc09a', '#d39a70'],
  hair: ['#2b2129', '#4a3226', '#7a4f30', '#b07d45'],
  shirt: ['#e8554e', '#f2a53a', '#f4d35e', '#5cb85c', '#3fa7d6', '#5b6ee1', '#9b5de5', '#f06292', '#f4f1de', '#4a4a5a'],
} as const;

/** 색상 밝기 조절 (#rrggbb, amount -1~1) */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(amount >= 0 ? c + (255 - c) * amount : c * (1 + amount)),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

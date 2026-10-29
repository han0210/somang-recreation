/**
 * 개발용 아트 미리보기 (#/art?테마키). Phaser 없이 배경 레이어를 960x540에 합성해 2배로 보여 준다.
 * 레이어 구성·색감을 빠르게 확인하는 용도.
 */
import { useEffect, useRef } from 'react';
import { getTheme, type ThemeKey } from '../art/themes';

export function ArtPreview({ themeKey }: { themeKey: ThemeKey }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const theme = getTheme(themeKey);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 960, 540);
    ctx.drawImage(theme.sky, 0, 0);
    const draw = (layer: (typeof theme.layers)[number]) => {
      for (let x = -((layer.factor * 137) % layer.canvas.width); x < 960; x += layer.canvas.width) ctx.drawImage(layer.canvas, Math.round(x), layer.y);
    };
    theme.layers.filter((l) => !l.front).forEach(draw);
    if (theme.rays) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(theme.rays, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = 'rgba(246,196,69,0.25)';
    ctx.fillRect(50, 336, 860, 140); // 버스 자리 표시
    theme.layers.filter((l) => l.front).forEach(draw);
  }, [themeKey]);
  return <canvas ref={ref} width={960} height={540} style={{ width: 1920, height: 1080, imageRendering: 'pixelated', display: 'block' }} />;
}

/** 개발용: 치비 캐릭터 20명 × 표정 5종 미리보기 (#/chibi) */
import { useEffect, useRef } from 'react';
import { CHIBI_EXPRESSIONS, CHIBI_H, CHIBI_W, drawChibi } from '../art/chibi';
import { DEMO_CAST } from '../design2/demoCast';

export function ChibiPreview() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.fillStyle = '#7cc4ea';
    ctx.fillRect(0, 0, 960, 540);
    DEMO_CAST.forEach((c, i) => {
      CHIBI_EXPRESSIONS.forEach((exp, k) => {
        const x = (i % 5) * 190 + k * 36 + 8;
        const y = Math.floor(i / 5) * 50 + 8;
        ctx.drawImage(drawChibi(c.chibi, exp).toCanvas(), x, y);
      });
    });
    // 확대 초상화(3배) 예시
    const big = drawChibi(DEMO_CAST[0]!.chibi, 'happy').toCanvas(3);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(big, 8, 220);
    ctx.drawImage(drawChibi(DEMO_CAST[1]!.chibi, 'normal').toCanvas(3), 120, 220);
    ctx.drawImage(drawChibi(DEMO_CAST[2]!.chibi, 'cheer').toCanvas(3), 232, 220);
  }, []);
  return <canvas ref={ref} width={960} height={540} style={{ width: 1920, height: 1080, imageRendering: 'pixelated', display: 'block' }} data-size={`${CHIBI_W}x${CHIBI_H}`} />;
}

/**
 * 확인 화면의 캐릭터 미리보기 (대기 + 눈 깜빡임).
 * 그리는 순서는 로비와 같다: 승인 걷기 시트(walkSprite, 프레임 0·1) → 승인 한 장 그림(idleSprite) → 기존 걷기 캐릭터.
 * 승인 그림은 기기 픽셀 캔버스에 정수 배율·최근접으로 그려 선명하게 하고, 발바닥을 칸 아래에 맞춘다 (2026-11-12).
 * 그림을 불러오는 동안·실패하면 기존 캐릭터로 그린다.
 */
import { useEffect, useRef } from 'react';
import type { AvatarSpec } from '../game/types';
import { createWalkerSheet, WALKER_H, WALKER_W } from '../lobby/art/chibiWalker';
import { idleSpriteFor } from '../lobby/assets/idleSprites';
import { drawWalkFrame, walkSpriteFor } from '../lobby/assets/walkSprites';
import { previewPixelSize } from './characterPreviewScale';

export function CharacterPreview({ spec, scale }: { spec: AvatarSpec; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const sheet = createWalkerSheet(spec);
    let raf = 0;
    const draw = () => {
      const blink = Date.now() % 3600 < 140 ? 1 : 0;
      const walk = walkSpriteFor(spec.walkSprite);
      const idle = walk ? null : idleSpriteFor(spec.idleSprite);
      if (walk || idle) {
        // 기기 픽셀 캔버스 (CSS 크기는 그대로)
        const dpr = window.devicePixelRatio || 1;
        const w = Math.round(WALKER_W * scale * dpr), h = Math.round(WALKER_H * scale * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        if (walk) {
          const n = previewPixelSize(h, walk.footRow - walk.topRow + 1);
          drawWalkFrame(ctx, walk, blink, 1, { cx: Math.round(w / 2), baseline: h, n, alpha: 1 });
        } else if (idle) {
          const n = previewPixelSize(h, idle.footRow - idle.topRow + 1);
          ctx.drawImage(idle.image, 0, 0, idle.width, idle.height,
            Math.round(w / 2 - (idle.width * n) / 2), Math.round(h - (idle.footRow + 1) * n), idle.width * n, idle.height * n);
        }
      } else {
        if (canvas.width !== WALKER_W || canvas.height !== WALKER_H) { canvas.width = WALKER_W; canvas.height = WALKER_H; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(sheet, blink * WALKER_W, 0, WALKER_W, WALKER_H, 0, 0, WALKER_W, WALKER_H);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [spec, scale]);
  return (
    <canvas ref={ref} className="char-preview" width={WALKER_W} height={WALKER_H}
      style={{ width: `${WALKER_W * scale}px`, height: `${WALKER_H * scale}px` }} />
  );
}

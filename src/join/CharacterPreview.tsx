/** 확인 화면의 캐릭터 미리보기 (로비와 같은 걷기 캐릭터 시트, 대기 + 눈 깜빡임) */
import { useEffect, useRef } from 'react';
import type { AvatarSpec } from '../game/types';
import { createWalkerSheet, WALKER_H, WALKER_W } from '../lobby/art/chibiWalker';

export function CharacterPreview({ spec, scale }: { spec: AvatarSpec; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const sheet = createWalkerSheet(spec);
    let raf = 0;
    const draw = () => {
      const frame = Date.now() % 3600 < 140 ? 1 : 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(sheet, frame * WALKER_W, 0, WALKER_W, WALKER_H, 0, 0, WALKER_W, WALKER_H);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [spec]);
  return (
    <canvas ref={ref} className="char-preview" width={WALKER_W} height={WALKER_H}
      style={{ width: `${WALKER_W * scale}px`, height: `${WALKER_H * scale}px` }} />
  );
}

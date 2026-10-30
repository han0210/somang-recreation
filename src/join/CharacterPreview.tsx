/** 확인 화면의 전신 캐릭터 미리보기 (로비와 같은 프레임, 가볍게 숨쉬기·눈 깜빡임) */
import { useEffect, useRef } from 'react';
import { BODY_H, BODY_W, createLobbySheet } from '../art/lobbyCharacter';
import type { AvatarSpec } from '../game/types';

export function CharacterPreview({ spec, scale }: { spec: AvatarSpec; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const sheet = createLobbySheet(spec);
    let raf = 0;
    const draw = () => {
      const now = Date.now();
      const frame = now % 3600 < 140 ? 1 : 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(sheet, frame * BODY_W, 0, BODY_W, BODY_H, 0, 2, BODY_W, BODY_H);
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [spec]);
  return (
    <canvas ref={ref} className="char-preview" width={BODY_W} height={BODY_H + 2}
      style={{ width: `${BODY_W * scale}px`, height: `${(BODY_H + 2) * scale}px` }} />
  );
}

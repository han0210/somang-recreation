/**
 * 김하선 WALK 4프레임(2×2 시트) 단독 검수 화면 (#/walk).
 * 승인 원본은 읽기만 하고, 테스트 파생본만 좌우로 왕복 재생한다.
 * 반대 방향은 별도 이미지를 만들지 않고 같은 프레임을 Canvas에서 가로 반전한다.
 */
import { useEffect, useRef } from 'react';

export const KIM_HA_SEON_WALK_SHEET = '/assets/characters/test/kim-ha-seon-walk-v02-1024x1024.png';
export const WALK_CELL = 512;
export const WALK_FRAME_COUNT = 4;
export const WALK_FRAME_MS = 140;

/** 2×2 시트의 읽기 순서: 좌상 → 우상 → 좌하 → 우하. */
export function walkFrameSource(frame: number): { sx: number; sy: number } {
  const f = ((frame % WALK_FRAME_COUNT) + WALK_FRAME_COUNT) % WALK_FRAME_COUNT;
  return { sx: (f % 2) * WALK_CELL, sy: Math.floor(f / 2) * WALK_CELL };
}

/** 오른쪽 2초, 왼쪽 2초를 반복한다. 왼쪽은 같은 시트를 가로 반전한다. */
export function kimWalkState(elapsedMs: number): { x: number; facing: -1 | 1; frame: number } {
  const legMs = 2000;
  const cycleMs = legMs * 2;
  const t = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
  const facing: -1 | 1 = t < legMs ? 1 : -1;
  const p = t < legMs ? t / legMs : 1 - (t - legMs) / legMs;
  return { x: 220 + p * 520, facing, frame: Math.floor(elapsedMs / WALK_FRAME_MS) % WALK_FRAME_COUNT };
}

export function WalkPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const image = new Image();
    let raf = 0;
    let start = 0;

    image.onload = () => {
      const draw = (now: number) => {
        if (!start) start = now;
        const state = kimWalkState(now - start);
        const { sx, sy } = walkFrameSource(state.frame);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;

        const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
        bg.addColorStop(0, '#111827');
        bg.addColorStop(1, '#070a12');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, 474, canvas.width, 2);

        const size = 256; // 512px 셀의 정확한 1/2 축소, 보간 없음
        const top = 218;
        ctx.save();
        ctx.translate(Math.round(state.x), 0);
        ctx.scale(state.facing, 1);
        ctx.drawImage(image, sx, sy, WALK_CELL, WALK_CELL, -size / 2, top, size, size);
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('김하선 · WALK 4-frame test', canvas.width / 2, 38);
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(state.facing > 0 ? 'RIGHT · original frames' : 'LEFT · horizontal flip', canvas.width / 2, 66);
        canvas.dataset.frame = String(state.frame + 1);
        canvas.dataset.facing = state.facing > 0 ? 'right' : 'left';
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    };
    image.src = KIM_HA_SEON_WALK_SHEET;
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="projector-frame">
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        aria-label="김하선 걷기 애니메이션 단독 테스트"
        style={{ width: 'min(100vw, 960px)', height: 'auto', imageRendering: 'pixelated' }}
      />
    </div>
  );
}

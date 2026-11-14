/**
 * DOM 열차(소망호 v2 그림 <img>) 위 창가 탑승자 (2026-11-14) — 로비에서 탑승한 사람이 Stage 1·2·3 열차 창에도 보이게.
 *
 * 열차 그림과 같은 상자·같은 움직임 클래스로 겹쳐 놓는다 (예: Stage 2 도착 s2-arrive-train) → 열차와 함께 움직인다.
 * 안쪽: 탑승자 캔버스(창 모양으로 잘림, seatedPassengers.ts) → 창 유리 그림. 보이는 것만, 점수·진행과 무관.
 * 캐릭터 그림이 늦게 오면 다 올 때까지 잠깐씩 다시 그린다 (최대 약 10초).
 */
import { type CSSProperties, useEffect, useRef } from 'react';
import { SX2 } from '../art/somangExpressV2';
import { paintSeatedLayer, type SeatedPassenger } from '../lobby/seatedPassengers';

let clipImage: HTMLImageElement | null = null;
function windowClip(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!clipImage) { clipImage = new Image(); clipImage.src = SX2.windowClip; }
  return clipImage.complete && clipImage.naturalWidth > 0 ? clipImage : null;
}

export function TrainPassengers({ seated, className = '', style }: { seated: readonly SeatedPassenger[]; className?: string; style?: CSSProperties }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const key = seated.map((p) => `${p.id}:${p.avatar.walkSprite ?? ''}:${p.avatar.idleSprite ?? ''}`).join('|');
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || seated.length === 0) return undefined;
    let tries = 0;
    let timer = 0;
    const draw = () => {
      const w = canvas.clientWidth;
      // 화면에 그려진 열차 폭 × 기기 배율 → 원본(1680) 대비 배율
      const k = (Math.max(1, w) * (window.devicePixelRatio || 1)) / SX2.w;
      const clip = windowClip();
      const done = paintSeatedLayer(canvas, seated, k, clip) && !!clip;
      if (!done && tries++ < 40) timer = window.setTimeout(draw, 250);
    };
    draw();
    const onResize = () => { tries = 0; window.clearTimeout(timer); draw(); };
    window.addEventListener('resize', onResize);
    return () => { window.clearTimeout(timer); window.removeEventListener('resize', onResize); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (seated.length === 0) return null;
  return (
    <div className={`train-passengers ${className}`} style={style} aria-hidden>
      <canvas ref={canvasRef} className="train-passengers-layer" />
      <img className="train-passengers-glass" src={SX2.windowGlass} alt="" draggable={false} />
    </div>
  );
}

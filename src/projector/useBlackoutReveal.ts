/**
 * Stage 3 방 사이 가림막(닫힌 문)이 걷히는 순간을 따라가는 훅 (보이는 것만, 2026-11-14).
 *
 * Stage 3 방 전환은 「방 완료 → 문 닫힘 → 다음 방에서 문 열림」이다 (블랙아웃 없음). 사이 단계(이동·장애물)는 닫힌 문으로만 보이고,
 * 다음 방 화면이 나오는 순간 ms 동안 문이 열린다 (StageDoor opening).
 * @param black 지금 가림막(닫힌 문) 단계인지
 * @returns 걷히는 중이면 매번 다른 키(React key로 애니메이션을 처음부터), 아니면 null
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { HANDOFF_BLACKOUT } from './stageHandoff';

export function useBlackoutReveal(black: boolean, ms: number = HANDOFF_BLACKOUT.inMs): number | null {
  const prev = useRef(black);
  const [revealKey, setRevealKey] = useState<number | null>(null);
  // 화면이 그려지기 전에 막을 씌워 다음 방이 한 프레임 번쩍 보이지 않게 useLayoutEffect
  useLayoutEffect(() => {
    const wasBlack = prev.current;
    prev.current = black;
    if (black) { setRevealKey(null); return undefined; }
    if (!wasBlack) return undefined;
    setRevealKey(Date.now());
    const t = window.setTimeout(() => setRevealKey(null), ms + 50);
    return () => window.clearTimeout(t);
  }, [black, ms]);
  return revealKey;
}

/**
 * 엔딩 광장 단체 사진 단계 계산 (공개 화면·휴대폰·운영자 공용).
 * 서버가 기록한 시작 시각(startedAt)과 카운트다운 길이로 매번 계산한다 → 새로고침·재접속해도 같은 결과.
 * (기기 시계 차이만큼 오차가 있을 수 있음 — 기존 정보 표시용 타이머와 같은 방식)
 */
import { useEffect, useState } from 'react';

export type PhotoState = { startedAt: number; countdownMs: number } | null | undefined;
export type PhotoPhase = { kind: 'free' } | { kind: 'countdown'; secondsLeft: number } | { kind: 'frozen' };

export function photoPhase(photo: PhotoState, now: number): PhotoPhase {
  if (!photo) return { kind: 'free' };
  const left = photo.startedAt + photo.countdownMs - now;
  if (left > 0) return { kind: 'countdown', secondsLeft: Math.ceil(left / 1000) };
  return { kind: 'frozen' };
}

/** 카운트다운 중에는 0.2초마다 다시 계산 */
export function usePhotoPhase(photo: PhotoState): PhotoPhase {
  const [now, setNow] = useState(() => Date.now());
  const phase = photoPhase(photo, now);
  useEffect(() => {
    if (!photo) return undefined;
    const t = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(t);
  }, [photo?.startedAt, photo?.countdownMs]); // eslint-disable-line react-hooks/exhaustive-deps
  return phase;
}

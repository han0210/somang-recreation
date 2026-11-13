/**
 * 휴대폰 로비 그림 단계적 불러오기 (2026-11-13, QR 동시 접속 검토) — 순수 로직, 테스트 대상.
 *
 * 20명이 같은 와이파이에서 한꺼번에 접속하면 로비 그림 전체(약 16MB)를 받는 동안 화면이 비어 있었다.
 * - 처음 로비(주황색 지붕 소망역)는 주황 지붕 배경 + 소망호 v2 그림만 있으면 그릴 수 있다 → 그것만 오면 바로 그린다.
 * - 단계 사이 로비 그림·엔딩 광장 그림은 뒤에서 받는다 (그 장면이 오기 전까지 시간이 충분하다).
 * - 받기에 실패하면(네트워크 끊김) 화면을 빈 채로 두지 않고 점점 길게 쉬며 계속 다시 시도한다.
 */

/** 다시 시도 전 쉬는 시간 (마지막 값을 계속 쓴다) */
export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000] as const;

export type SceneKind = 'initial' | 'transit' | 'ending';

export interface ArtProgress {
  /** 글꼴 + 처음 로비 그림 */
  initial: boolean;
  /** 단계 사이 로비까지 포함한 전체 로비 그림 */
  full: boolean;
  /** 엔딩 광장 배경: 받는 중 / 받음 / 실패(겨울 대체 배경으로 그림) */
  ending: 'loading' | 'ready' | 'failed';
}

/**
 * 지금 받은 그림으로 이 장면을 그릴 수 있는가.
 * @returns false면 화면에 「불러오는 중」을 보여 주고 그리지 않는다
 */
export function canDrawScene(kind: SceneKind, have: ArtProgress): boolean {
  if (!have.initial) return false; // 글꼴·렌더러가 쓰는 기본 그림
  if (kind === 'initial') return true;
  if (kind === 'transit') return have.full;
  return have.ending !== 'loading'; // 엔딩: 받는 중에 대체 배경이 잠깐 보였다 바뀌지 않게
}

/**
 * 성공할 때까지 다시 시도 (횟수 제한 없음, 쉬는 시간은 RETRY_DELAYS_MS).
 * @param load 불러오기 (실패하면 reject)
 * @param opts.stopped 화면이 닫혔으면 true → 더 시도하지 않고 null
 * @param opts.onRetry 다시 시도할 때마다 몇 번째인지 알림 (「연결이 느려요」 표시용)
 */
export async function retryUntil<T>(load: () => Promise<T>, opts: { stopped(): boolean; onRetry?(attempt: number): void }): Promise<T | null> {
  for (let attempt = 0; ; attempt++) {
    if (opts.stopped()) return null;
    try {
      return await load();
    } catch (err) {
      console.warn('[lobby] 그림을 불러오지 못해 다시 시도합니다', err);
    }
    await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]));
    if (opts.stopped()) return null;
    opts.onRetry?.(attempt + 1);
  }
}

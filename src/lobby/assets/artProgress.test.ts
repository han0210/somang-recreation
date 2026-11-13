/**
 * 휴대폰 로비 그림 단계적 불러오기 (2026-11-13, QR 동시 접속 검토):
 * 처음 로비 그림(주황 지붕 배경 + 소망호)만 오면 바로 그리고, 나머지(단계 사이 로비·엔딩)는 뒤에서 받는다.
 * 받기에 실패하면 화면을 비워 두지 않고 계속 다시 시도한다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canDrawScene, retryUntil, RETRY_DELAYS_MS } from './artProgress';

describe('canDrawScene — 지금 받은 그림으로 이 장면을 그릴 수 있는가', () => {
  it('처음 로비: 처음 로비 그림만 있으면 된다 (나머지를 기다리지 않음)', () => {
    expect(canDrawScene('initial', { initial: true, full: false, ending: 'loading' })).toBe(true);
    expect(canDrawScene('initial', { initial: false, full: false, ending: 'ready' })).toBe(false);
  });
  it('단계 사이 로비: 전체 로비 그림이 있어야 한다', () => {
    expect(canDrawScene('transit', { initial: true, full: false, ending: 'ready' })).toBe(false);
    expect(canDrawScene('transit', { initial: true, full: true, ending: 'loading' })).toBe(true);
  });
  it('엔딩 광장: 엔딩 그림을 받았거나 실패(겨울 대체 배경)했을 때 그린다 — 받는 중에는 대체 배경을 잠깐 보여 주지 않음', () => {
    expect(canDrawScene('ending', { initial: true, full: false, ending: 'loading' })).toBe(false);
    expect(canDrawScene('ending', { initial: true, full: false, ending: 'ready' })).toBe(true);
    expect(canDrawScene('ending', { initial: true, full: false, ending: 'failed' })).toBe(true);
    expect(canDrawScene('ending', { initial: false, full: false, ending: 'ready' })).toBe(false); // 글꼴·기본 그림은 필요
  });
});

describe('retryUntil — 실패하면 점점 길게 쉬며 계속 다시 시도', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('두 번 실패 후 성공하면 그 값을 주고, 다시 시도할 때마다 알린다', async () => {
    let n = 0;
    const retries: number[] = [];
    const p = retryUntil(async () => { n++; if (n < 3) throw new Error('net'); return 'ok'; }, { stopped: () => false, onRetry: (a) => retries.push(a) });
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]!);
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[1]!);
    await expect(p).resolves.toBe('ok');
    expect(n).toBe(3);
    expect(retries).toEqual([1, 2]);
  });
  it('쉬는 간격은 늘어나다가 최대값에서 멈추고, 횟수 제한 없이 계속한다', async () => {
    let n = 0;
    const p = retryUntil(async () => { n++; if (n < 8) throw new Error('net'); return n; }, { stopped: () => false });
    for (let i = 0; i < 7; i++) await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[Math.min(i, RETRY_DELAYS_MS.length - 1)]!);
    await expect(p).resolves.toBe(8);
    expect([...RETRY_DELAYS_MS]).toEqual([...RETRY_DELAYS_MS].sort((a, b) => a - b));
    expect(Math.max(...RETRY_DELAYS_MS)).toBeLessThanOrEqual(8000);
  });
  it('화면이 닫히면(stopped) 더 시도하지 않고 null', async () => {
    let n = 0;
    let stop = false;
    const p = retryUntil(async () => { n++; throw new Error('net'); }, { stopped: () => stop });
    await vi.advanceTimersByTimeAsync(0);
    stop = true;
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]!);
    await expect(p).resolves.toBeNull();
    expect(n).toBe(1);
  });
});

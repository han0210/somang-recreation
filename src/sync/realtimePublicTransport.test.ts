/** 서버 모드 공개 화면 수신 테스트: 처음 읽기, 실시간 갱신, 재연결 복구, 쓰기 없음 */
import { describe, expect, it } from 'vitest';
import type { PublicView } from '../game/publicView';
import { createPublicSource, waitingView } from './publicChannel';
import { createRealtimePublicTransport, type PublicStateApi, type PublicStateRow } from './realtimePublicTransport';

const view = (phase: PublicView['phase'], n = 0): PublicView => ({ ...waitingView(), phase, questionIndex: n });
const row = (v: PublicView, t: string): PublicStateRow => ({ view: v, updated_at: t });

function fakeApi(initial: PublicStateRow | null, session: string | null = 's1') {
  let current = initial;
  let fetches = 0;
  const handlers: Parameters<PublicStateApi['subscribe']>[1][] = [];
  const api: PublicStateApi = {
    resolveSessionId: async () => session,
    fetchState: async () => { fetches++; return current; },
    subscribe(_id, h) { handlers.push(h); h.onStatus('live'); return () => {}; },
  };
  return {
    api,
    fetches: () => fetches,
    set: (r: PublicStateRow) => { current = r; },
    push: (r: PublicStateRow) => handlers.forEach((h) => h.onState(r)),
    skip: () => handlers.forEach((h) => h.onSkip()),
    qr: (visible: boolean) => handlers.forEach((h) => h.onQr?.(visible)),
    status: (s: 'live' | 'reconnecting') => handlers.forEach((h) => h.onStatus(s)),
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createRealtimePublicTransport', () => {
  it('처음에 서버의 공개 상태를 읽어 온다', async () => {
    const f = fakeApi(row(view('playing'), '2026-11-14T10:00:00Z'));
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    await tick();
    expect(source.hasReceived()).toBe(true);
    expect(source.getView().phase).toBe('playing');
  });
  it('실시간 변경을 반영하고, 더 오래된 변경은 무시한다', async () => {
    const f = fakeApi(row(view('lobby'), '2026-11-14T10:00:00Z'));
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    await tick();
    f.push(row(view('playing', 5), '2026-11-14T10:00:05Z'));
    f.push(row(view('lobby'), '2026-11-14T10:00:01Z'));
    expect(source.getView()).toMatchObject({ phase: 'playing', questionIndex: 5 });
  });
  it('재연결되면 다시 읽어 놓친 변경을 복구한다', async () => {
    const f = fakeApi(row(view('lobby'), '2026-11-14T10:00:00Z'));
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    await tick();
    f.status('reconnecting');
    f.set(row(view('finished'), '2026-11-14T10:30:00Z'));
    f.status('live');
    await tick();
    expect(source.getView().phase).toBe('finished');
  });
  it('이동 건너뛰기 방송을 전달한다', async () => {
    const f = fakeApi(row(view('playing'), '2026-11-14T10:00:00Z'));
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    let skips = 0;
    source.onSkipTravel(() => skips++);
    await tick();
    f.skip();
    expect(skips).toBe(1);
  });
  it('운영자의 QR 표시·숨김 방송을 신호로 전달한다', async () => {
    const f = fakeApi(row(view('lobby'), '2026-11-14T10:00:00Z'));
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    const got: string[] = [];
    source.onSignal((s) => got.push(s));
    await tick();
    f.qr(false);
    f.qr(true);
    expect(got).toEqual(['qr-hide', 'qr-show']);
  });
  it('세션이 없으면 대기 화면을 유지한다', async () => {
    const f = fakeApi(null, null);
    const source = createPublicSource({ transport: createRealtimePublicTransport(f.api) });
    await tick();
    expect(source.hasReceived()).toBe(false);
    expect(source.getView()).toEqual(waitingView());
  });
  it('공개 화면은 서버에 아무것도 쓰지 않는다 (API에 쓰기 기능 자체가 없음)', () => {
    const f = fakeApi(null);
    expect(Object.keys(f.api).sort()).toEqual(['fetchState', 'resolveSessionId', 'subscribe']);
  });
});

/**
 * 테스트 전용: supabase-js Realtime 채널의 핵심 동작을 흉내 낸 가짜 클라이언트.
 * 실제 라이브러리(2.118.0)에서 확인한 동작을 그대로 따른다 (2026-10-30, 실제 프로젝트에서 확인):
 * - 같은 이름의 채널이 이미 있으면 client.channel()은 그 채널을 그대로 돌려준다
 * - subscribe() 이후 그 채널에 .on()을 추가하면 예외가 난다
 * - removeChannel() 직후 같은 이름으로 만들면 새 채널이 생긴다
 */
export interface FakeChannel {
  topic: string;
  state: 'closed' | 'joined';
  handlers: { type: string; filter: unknown; cb: (payload: unknown) => void }[];
  statusCb?: (status: string) => void;
  sent: unknown[];
  on(type: string, filter: unknown, cb: (payload: unknown) => void): FakeChannel;
  subscribe(cb?: (status: string) => void): FakeChannel;
  send(msg: unknown): Promise<string>;
}

export function createFakeRealtimeClient() {
  const channels: FakeChannel[] = [];
  const created: string[] = [];
  const client = {
    channel(name: string): FakeChannel {
      const topic = `realtime:${name}`;
      const existing = channels.find((c) => c.topic === topic);
      if (existing) return existing;
      created.push(name);
      const ch: FakeChannel = {
        topic, state: 'closed', handlers: [], sent: [],
        on(type, filter, cb) {
          if (ch.state === 'joined') throw new Error(`cannot add \`${type}\` callbacks for ${topic} after \`subscribe()\`.`);
          ch.handlers.push({ type, filter, cb });
          return ch;
        },
        subscribe(cb) {
          if (ch.state === 'joined') throw new Error('tried to subscribe multiple times');
          ch.state = 'joined';
          ch.statusCb = cb;
          cb?.('SUBSCRIBED');
          return ch;
        },
        async send(msg) { ch.sent.push(msg); return 'ok'; },
      };
      channels.push(ch);
      return ch;
    },
    getChannels: () => [...channels],
    async removeChannel(ch: FakeChannel) {
      const i = channels.indexOf(ch);
      if (i >= 0) channels.splice(i, 1);
      ch.state = 'closed';
      return 'ok';
    },
  };
  return { client, channels, created };
}

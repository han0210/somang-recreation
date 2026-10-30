/** 테스트 전용: participant-join 저장소의 메모리 구현 (DB 유일 제약을 흉내) */
import { ctx } from '../../game/testFixtures';
import type { GameContext, GameEvent } from '../../game/types';
import type { AppendInput } from '../commandService';
import type { DeviceRow, JoinRepository } from '../participantJoin';

export function memoryJoinRepo(content: GameContext | null = ctx) {
  const events: GameEvent[] = [];
  const views: AppendInput['view'][] = [];
  const devices: DeviceRow[] = [];
  const repo: JoinRepository = {
    loadContent: async () => content,
    loadEvents: async () => [...events],
    async appendEvent({ event, view }) {
      if (events.some((e) => e.seq === event.seq || (event.commandId && e.commandId === event.commandId))) return 'conflict';
      events.push(event);
      views.push(view);
      return 'ok';
    },
    findDeviceByHash: async (_s, tokenHash) => devices.find((d) => d.tokenHash === tokenHash && !d.revokedAt) ?? null,
    activeDeviceFor: async (_s, participantId) => devices.find((d) => d.participantId === participantId && !d.revokedAt) ?? null,
    async insertDevice(row) {
      if (devices.some((d) => d.participantId === row.participantId && !d.revokedAt)) return 'conflict';
      devices.push({ ...row, revokedAt: null });
      return 'ok';
    },
  };
  return { repo, events, views, devices };
}

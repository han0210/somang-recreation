import { describe, expect, it } from 'vitest';
import { seatedIn } from './lobbyRenderer';
import { INITIAL_SCENE } from './geometry';
import { trainPassengers } from './seatedPassengers';

const p = (id: string, boarded: boolean) => ({ id, boarded, avatar: { hair: id } as never });

describe('열차 창가 탑승자 (Stage 1·2·3 열차)', () => {
  it('탑승한 사람만, 명단(좌석) 순서 그대로', () => {
    expect(trainPassengers([p('a', true), p('b', false), p('c', true)]).map((x) => x.id)).toEqual(['a', 'c']);
  });
  it('로비 창가 자리와 같은 순서 (로비에서 앉은 자리 그대로 다음 스테이지 열차에)', () => {
    const list = [p('a', true), p('b', true), p('c', false), p('d', true)];
    expect(trainPassengers(list).map((x) => x.id)).toEqual(seatedIn(INITIAL_SCENE, { participants: list }).map((x) => x.id));
  });
});

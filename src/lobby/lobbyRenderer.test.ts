import { describe, expect, it } from 'vitest';
import { WORLD_W } from './geometry';
import { phoneCameraLeft, phoneView } from './lobbyRenderer';

describe('휴대폰 카메라', () => {
  it('내 캐릭터를 가운데에 두되 월드 밖은 보이지 않는다', () => {
    expect(phoneCameraLeft(480, 400)).toBe(280);
    expect(phoneCameraLeft(10, 400)).toBe(0);
    expect(phoneCameraLeft(950, 400)).toBe(WORLD_W - 400);
  });
  it('가로 화면 비율에 맞춰 창 폭을 정한다 (작은 폰·큰 폰)', () => {
    expect(phoneView(844, 390)).toMatchObject({ viewH: 300, viewW: 649 }); // iPhone 13 가로
    expect(phoneView(568, 320).viewW).toBe(533); // iPhone SE 1세대 가로
    expect(phoneView(2000, 300).viewW).toBe(WORLD_W); // 아주 넓으면 월드 전체
  });
});

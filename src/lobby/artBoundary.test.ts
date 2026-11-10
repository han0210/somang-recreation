/**
 * 단계 사이 로비 배경 그림은 임시다 (2026-11-06 검토). 나중에 승인 스테이지 배경 또는 Codex 에셋으로 바꿔도
 * 이동·입구 판정·게임 상태가 바뀌지 않도록, 규칙·동기화·서버 코드는 그림 모듈을 불러오지 않아야 한다.
 * 그림에 묶인 곳은 그리기 코드(lobbyRenderer.ts, lobbyArt.ts)와 프로젝터·휴대폰 화면의 그림 불러오기뿐이다.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LOGIC = [
  'src/game/engine.ts', 'src/game/publicView.ts', 'src/game/types.ts', 'src/game/stageNames.ts',
  'src/server/participantJoin.ts', 'src/server/commandService.ts',
  'src/lobby/geometry.ts', 'src/lobby/lobbySync.ts', 'src/lobby/supabaseLobby.ts', 'src/join/joinController.ts',
];

describe('그림 교체 경계', () => {
  it('규칙·이동·입구 판정·서버 코드는 로비 그림·그리기 모듈에 의존하지 않는다', () => {
    for (const f of LOGIC) {
      const imports = readFileSync(f, 'utf8').split('\n').filter((l) => /^import /.test(l)).join('\n');
      expect(imports, f).not.toMatch(/lobbyArt|lobbyRenderer|\/assets\/|\.png/);
    }
  });
  it('입구 위치·이동 범위·입장 거리는 좌표 상수(geometry.ts) 하나에서만 정해진다', () => {
    const renderer = readFileSync('src/lobby/lobbyRenderer.ts', 'utf8');
    expect(renderer).toMatch(/scene\.portalX - PORTAL_X/); // 그림은 장면의 입구 좌표를 따라 옮겨 그릴 뿐
    const server = readFileSync('src/server/participantJoin.ts', 'utf8');
    expect(server).toMatch(/TRANSIT_PORTAL_X/);
  });
});

/**
 * 리허설용 승인 캐릭터 교체 (2026-11-12 4명 → 2026-11-14 공식 명단 20명 전원, b08은 임동호 → 김예훈).
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { isSafeWalkSpritePath } from '../lobby/assets/walkSprites';
import { REHEARSAL_CAST, REHEARSAL_CAST_SOURCES } from './approvedCast';
import type { GameContext, Participant } from '../game/types';
import { officialContent, officialParticipants, withOfficialAvatars } from './officialRoster';
import { walkPreviewCast } from './lobbyTestCast';

const NAMES = ['김하선', '이혜진', '유영훈', '박예은', '김의종', '노태열', '정병관', '안준혁', '정의찬', '백창대', '최현근', '반예선', '류수정', '양은하', '안우리', '박유빈', '윤소정', '이차영', '남원빈', '김예훈'];
const WITHOUT_SHEET: string[] = [];

describe('리허설 승인 캐릭터 (공식 명단 20명 전원, 2026-11-14)', () => {
  it('공식 명단 20명 모두 걷기 시트·대체 그림·원래 방향(왼쪽)을 가진다', () => {
    const ps = officialParticipants();
    const withWalk = ps.filter((p) => p.avatar.walkSprite).map((p) => p.name).sort();
    expect(withWalk).toEqual([...NAMES].sort());
    expect(ps.filter((p) => !p.avatar.walkSprite).map((p) => p.name).sort()).toEqual([...WITHOUT_SHEET].sort());
    for (const p of ps) {
      if (!NAMES.includes(p.name)) {
        expect('walkSprite' in p.avatar || 'idleSprite' in p.avatar || 'idleFacing' in p.avatar).toBe(false);
        continue;
      }
      expect(isSafeWalkSpritePath(p.avatar.walkSprite)).toBe(true);
      expect(isSafeIdleSpritePath(p.avatar.idleSprite)).toBe(true);
      expect(p.avatar.idleFacing).toBe('left');
      expect(p.avatar.walkSprite!.startsWith('/assets/characters/cast/')).toBe(true); // 운영 폴더 (test/ 아님)
      expect(p.avatar.idleSprite!.startsWith('/assets/characters/cast/')).toBe(true);
      // 기존 캐릭터 정보(대체용)는 그대로 남는다
      expect('skin' in p.avatar && 'hairStyle' in p.avatar).toBe(true);
    }
  });
  it('운영 복사본은 승인된 프로젝트 파생본과 같은 바이트', () => {
    expect(REHEARSAL_CAST.size).toBe(20);
    for (const [name, spec] of REHEARSAL_CAST) {
      const src = REHEARSAL_CAST_SOURCES.get(name)!;
      for (const [path, project] of [[spec.walkSprite, src.walk], [spec.idleSprite, src.idle]] as const) {
        expect(existsSync(`public${path}`)).toBe(true);
        if (existsSync(project)) expect(readFileSync(`public${path}`).equals(readFileSync(project))).toBe(true);
      }
    }
  });
  it('로컬 테스트 출연자(test/)와 같은 승인 그림을 쓴다 (2026-11-14)', () => {
    for (const [name, spec] of REHEARSAL_CAST) {
      const test = walkPreviewCast().find((p) => p.name === name);
      expect(test).toBeDefined();
      if (!test) continue;
      expect(readFileSync(`public${spec.walkSprite}`).equals(readFileSync(`public${test.avatar.walkSprite}`))).toBe(true);
      if (test.avatar.idleSprite) expect(readFileSync(`public${spec.idleSprite}`).equals(readFileSync(`public${test.avatar.idleSprite}`))).toBe(true);
    }
    expect(REHEARSAL_CAST.get('안우리')!.walkSprite).toBe('/assets/characters/cast/ahn-woo-ri-walk-v02-128x128x6.png'); // 검정 가디건 v02
    expect(REHEARSAL_CAST.get('남원빈')!.walkSprite).toBe('/assets/characters/cast/nam-won-bin-walk-v01-128x128x6.png');
    expect(REHEARSAL_CAST.get('김예훈')!.walkSprite).toBe('/assets/characters/cast/kim-ye-hoon-walk-v01-128x128x6.png');
  });
  it('이전 운영 그림은 지우거나 덮어쓰지 않는다 (2026-11-12 파일 보존)', () => {
    for (const f of ['yoo-young-hoon-walk-v01-128x128x6.png', 'yoo-young-hoon-idle-128.png', 'lee-hye-jin-walk-v03-128x128x6.png', 'lee-hye-jin-idle-128.png']) {
      expect(existsSync(`public/assets/characters/cast/${f}`)).toBe(true);
    }
  });
  it('공식 명단 검증은 그대로 통과 (이름·ID·순서·구분 변화 없음)', () => {
    expect(officialParticipants().map((p) => p.id)).toEqual(officialContent().participants.map((p) => p.id));
    expect(officialParticipants()).toHaveLength(20);
  });
});

describe('withOfficialAvatars: 기존 콘텐츠 파일의 참가자 캐릭터만 공식 명단 값으로 바꾼다', () => {
  const old = () => {
    const c: GameContext = JSON.parse(JSON.stringify(officialContent()));
    for (const p of c.participants) { delete p.avatar.walkSprite; delete p.avatar.idleSprite; delete p.avatar.idleFacing; }
    (c.questions[0] as unknown as Record<string, unknown>).answer = '비밀정답'; // 문제·정답은 건드리지 않아야 한다
    return c;
  };
  it('캐릭터만 바뀌고 문제·정답·다른 필드는 그대로, 바뀐 사람 이름을 돌려준다', () => {
    const before = old();
    const r = withOfficialAvatars(before);
    expect(r.errors).toEqual([]);
    expect(r.changed.sort()).toEqual([...NAMES].sort());
    expect(r.content.questions).toEqual(before.questions);
    expect(r.content.participants.map((p: Participant) => p.avatar)).toEqual(officialParticipants().map((p) => p.avatar));
    expect(before.participants.some((p) => 'walkSprite' in p.avatar)).toBe(false); // 입력은 바꾸지 않음
  });
  it('이미 같으면 바뀐 사람 없음', () => {
    expect(withOfficialAvatars(officialContent()).changed).toEqual([]);
  });
  it('명단이 공식 명단과 다르면 바꾸지 않고 오류', () => {
    const c = old();
    c.participants[0]!.id = 'x99';
    const r = withOfficialAvatars(c);
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.changed).toEqual([]);
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PORTAL_ENTER_RANGE, PORTAL_X } from '../lobby/geometry';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { isSafeWalkSpritePath } from '../lobby/assets/walkSprites';
import { lobbyTestCast, TEST_LOBBY_OFFSET, testIdleSpriteFor, testWalkSpriteFor, walkPreviewCast, WALK_PREVIEW_DISTANCE } from './lobbyTestCast';
import { MAX_X, MIN_X } from '../lobby/geometry';
import { officialParticipants } from './officialRoster';

describe('로비 테스트 출연자 (유영훈·반예선 + 슬라이드 파일럿 김하선 + 걷기 파일럿 이혜진)', () => {
  it('여섯 명, 공식 ID·이름 그대로 (2026-11-12 김의종·박예은 추가)', () => {
    const cast = lobbyTestCast();
    const roster = officialParticipants();
    expect(cast.map((p) => p.name)).toEqual(['유영훈', '반예선', '김하선', '이혜진', '김의종', '박예은']);
    for (const p of cast) expect(roster.find((r) => r.name.normalize('NFC') === p.name)?.id).toBe(p.id);
  });
  it('이혜진만 걷기 시트(128, 6프레임)를 쓰고, 못 불러오면 같은 사람의 128 그림 → 기존 캐릭터 순서', () => {
    const lee = lobbyTestCast().find((p) => p.name === '이혜진')!;
    // 2026-11-14: 핑크 트위드 승인본 → cast-b128-p64-avg-v2 후보(v03) → v04 시트 (v01~v03은 보존만)
    expect(lee.avatar.walkSprite).toBe('/assets/characters/test/lee-hye-jin-walk-v04-128x128x6.png');
    expect(isSafeWalkSpritePath(lee.avatar.walkSprite)).toBe(true);
    expect(lee.avatar.idleSprite).toBe('/assets/characters/test/lee-hye-jin-idle-b128avg-v04-128x128.png');
    expect(lee.avatar.idleFacing).toBe('left'); // 대체 그림(128 후보)은 원래 왼쪽을 봄. 걷기 시트는 오른쪽 기준으로 뒤집어 둠
    expect(existsSync(`public${lee.avatar.walkSprite}`)).toBe(true);
    expect(existsSync(`public${lee.avatar.idleSprite}`)).toBe(true);
    const cand = 'design-references/characters/pipeline/candidates/lee-hye-jin/v03/lee-hye-jin-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync(`public${lee.avatar.idleSprite}`).equals(readFileSync(cand))).toBe(true);
  });
  it('이혜진은 포털 입구·가운데 길을 비운 자리, 다른 출연자와 겹치지 않음', () => {
    const cast = lobbyTestCast();
    const lee = cast.find((p) => p.name === '이혜진')!;
    expect(Math.abs(lee.lobbyX - PORTAL_X)).toBeGreaterThan(PORTAL_ENTER_RANGE);
    for (const o of cast.filter((p) => p !== lee)) expect(Math.abs(lee.lobbyX - o.lobbyX)).toBeGreaterThan(40);
  });
  it('김의종은 걷기 시트(128, 6프레임, 2026-11-14 발 정렬 v02) + 대체 그림은 cast-b128-p64-avg-v2 후보와 같은 바이트, 포털·다른 출연자와 떨어진 자리', () => {
    const cast = lobbyTestCast();
    const a = cast.find((p) => p.name === '김의종')!;
    expect(a.avatar.walkSprite).toBe('/assets/characters/test/kim-ui-jong-walk-v02-128x128x6.png');
    expect(a.avatar.idleSprite).toBe('/assets/characters/test/kim-ui-jong-idle-b128avg-v02-128x128.png');
    expect(a.avatar.idleFacing).toBe('left');
    expect(existsSync(`public${a.avatar.walkSprite}`)).toBe(true);
    const cand = 'design-references/characters/pipeline/candidates/kim-ui-jong/v02/kim-ui-jong-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync(`public${a.avatar.idleSprite}`).equals(readFileSync(cand))).toBe(true);
    expect(a.lobbyX).toBe(PORTAL_X - TEST_LOBBY_OFFSET * 3);
    expect(Math.abs(a.lobbyX - PORTAL_X)).toBeGreaterThan(PORTAL_ENTER_RANGE);
    for (const o of cast.filter((p) => p !== a)) expect(Math.abs(a.lobbyX - o.lobbyX)).toBeGreaterThan(40);
  });
  it('박예은은 걷기 시트(128, 6프레임, 2026-11-12) + 대체 그림은 cast-b128-p64-avg-v2 후보와 같은 바이트, 포털·다른 출연자와 떨어진 자리', () => {
    const cast = lobbyTestCast();
    const a = cast.find((p) => p.name === '박예은')!;
    expect(a.avatar.walkSprite).toBe('/assets/characters/test/park-ye-eun-walk-v01-128x128x6.png');
    expect(a.avatar.idleSprite).toBe('/assets/characters/test/park-ye-eun-idle-b128avg-v01-128x128.png');
    expect(a.avatar.idleFacing).toBe('left');
    expect(existsSync(`public${a.avatar.walkSprite}`)).toBe(true);
    const cand = 'design-references/characters/pipeline/candidates/park-ye-eun/v01/park-ye-eun-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync(`public${a.avatar.idleSprite}`).equals(readFileSync(cand))).toBe(true);
    expect(a.lobbyX).toBe(PORTAL_X + TEST_LOBBY_OFFSET * 3);
    expect(Math.abs(a.lobbyX - PORTAL_X)).toBeGreaterThan(PORTAL_ENTER_RANGE);
    for (const o of cast.filter((p) => p !== a)) expect(Math.abs(a.lobbyX - o.lobbyX)).toBeGreaterThan(40);
  });
  it('김하선은 추천안 A(슬라이드): 128 기준 승인 그림 한 장 + 원래 방향(왼쪽), 걷기 시트는 붙이지 않음', () => {
    const [yoo, ban, kim] = lobbyTestCast();
    // 2026-11-12: 도트 강도 완화 — 새 캐스트 설정 cast-b128-p64-avg-v2(면적평균·64색) 후보
    expect(kim!.avatar.idleSprite).toBe('/assets/characters/test/kim-ha-seon-idle-b128avg-v02-128x128.png');
    expect(kim!.avatar.idleFacing).toBe('left');
    expect(existsSync(`public${kim!.avatar.idleSprite}`)).toBe(true);
    expect(kim!.avatar.walkSprite).toBeUndefined();
    // 반예선 2026-11-13: 걷기 시트 + 128 대체 그림 (원래 왼쪽)
    expect(ban!.avatar.walkSprite).toBe('/assets/characters/test/ban-ye-seon-walk-v01-128x128x6.png');
    expect(ban!.avatar.idleSprite).toBe('/assets/characters/test/ban-ye-seon-idle-b128avg-v01-128x128.png');
    expect(ban!.avatar.idleFacing).toBe('left');
    expect(yoo!.avatar.idleFacing).toBe('left'); // 2026-11-12: 승인 그림(정장) 128 후보는 원래 왼쪽을 봄
    // 걷기 시트는 비교 화면(#/head)용으로만 남아 있다
    expect(isSafeWalkSpritePath(testWalkSpriteFor('김하선'.normalize('NFD')))).toBe(true);
  });
  it('김하선 128 그림은 캐스트 공통 설정 v2 후보와 같은 바이트 (원본 승인 그림은 그대로)', () => {
    const cand = 'design-references/characters/pipeline/candidates/kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync('public/assets/characters/test/kim-ha-seon-idle-b128avg-v02-128x128.png').equals(readFileSync(cand))).toBe(true);
    expect(testWalkSpriteFor('김하선')).toBe('/assets/characters/test/kim-ha-seon-walk-v04-128x128x6.png');
  });
  it('김하선은 포털 입구·가운데 길을 비운 자리, 다른 출연자와 겹치지 않음', () => {
    const [yoo, ban, kim] = lobbyTestCast();
    expect(Math.abs(kim!.lobbyX - PORTAL_X)).toBeGreaterThan(PORTAL_ENTER_RANGE);
    for (const o of [yoo!, ban!]) expect(Math.abs(kim!.lobbyX - o.lobbyX)).toBeGreaterThan(40);
  });
  it('유영훈은 포털 왼쪽, 반예선은 오른쪽, 포털 입구·가운데 길은 비운다', () => {
    const [yoo, ban] = lobbyTestCast();
    expect(yoo!.lobbyX).toBeLessThan(PORTAL_X - PORTAL_ENTER_RANGE);
    expect(ban!.lobbyX).toBeGreaterThan(PORTAL_X + PORTAL_ENTER_RANGE);
  });
  it('유영훈은 걷기 시트(128, 6프레임, 2026-11-14 발 정렬 v02) + 대체 그림은 cast-b128-p64-avg-v2 후보와 같은 바이트', () => {
    const [yoo] = lobbyTestCast();
    expect(yoo!.avatar.walkSprite).toBe('/assets/characters/test/yoo-young-hoon-walk-v02-128x128x6.png');
    expect(yoo!.avatar.idleSprite).toBe('/assets/characters/test/yoo-young-hoon-idle-b128avg-v02-128x128.png');
    const cand = 'design-references/characters/pipeline/candidates/yoo-young-hoon/v02/yoo-young-hoon-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync(`public${yoo!.avatar.idleSprite}`).equals(readFileSync(cand))).toBe(true);
  });
  it('승인된 Idle PNG 복사본을 쓰고, 파일이 원본과 같은 바이트다', () => {
    const originals: Record<string, string> = {}; // 2026-11-13: 64×64 원본을 쓰는 출연자 없음
    for (const p of lobbyTestCast().filter((x) => x.avatar.idleSprite)) {
      const path = p.avatar.idleSprite!;
      expect(isSafeIdleSpritePath(path)).toBe(true);
      const copy = `public${path}`;
      expect(existsSync(copy)).toBe(true);
      const original = `design-references/characters/revisions/${originals[p.name]}`;
      if (originals[p.name] && existsSync(original)) expect(readFileSync(copy).equals(readFileSync(original))).toBe(true);
    }
  });
  it('이름은 NFC로 맞춘다 (NFD로 들어와도 같은 사람)', () => {
    const nfd = '유영훈'.normalize('NFD');
    expect(nfd).not.toBe('유영훈');
    expect(testIdleSpriteFor(nfd)).toBe(testIdleSpriteFor('유영훈'));
    expect(testIdleSpriteFor('김민준')).toBeNull();
  });
  it('테스트 출연자는 test/ 복사본만 쓴다 (공식 명단의 리허설 캐릭터 값이 섞이지 않음, 2026-11-12)', () => {
    for (const p of lobbyTestCast()) {
      for (const path of [p.avatar.walkSprite, p.avatar.idleSprite]) if (path) expect(path.startsWith('/assets/characters/test/')).toBe(true);
    }
    expect(lobbyTestCast().find((p) => p.name === '김하선')!.avatar.walkSprite).toBeUndefined(); // 슬라이드 파일럿 그대로
  });
});

describe('걷기 시트 전체 미리보기 (#/head?cast=all, 2026-11-13, 로컬 확인용)', () => {
  const ALL = ['김하선', '이혜진', '유영훈', '김의종', '박예은', '반예선', '노태열', '백창대', '안우리', '이차영', '정병관', '정의찬', '양은하', '윤소정', '박유빈', '류수정', '안준혁', '최현근', '남원빈', '김예훈'];
  it('걷기 시트가 있는 20명 전부 (2026-11-14 남원빈·김예훈 추가) (공식 ID·이름 그대로), 테스트 복사본(test/)만 쓰고 파일이 있다', () => {
    const cast = walkPreviewCast();
    expect(cast.map((p) => p.name).sort()).toEqual([...ALL].sort());
    for (const p of cast) {
      expect(p.avatar.walkSprite!.startsWith('/assets/characters/test/')).toBe(true);
      expect(existsSync(`public${p.avatar.walkSprite}`)).toBe(true);
      if (p.avatar.idleSprite) expect(existsSync(`public${p.avatar.idleSprite}`)).toBe(true);
    }
    expect(officialParticipants().filter((o) => cast.some((p) => p.id === o.id)).length).toBe(20);
  });
  it('안우리는 검정 가디건 승인본(approved/안우리-v01.png) 기준 걷기 시트 v02 + 대체 그림은 후보 v02와 같은 바이트 (2026-11-14, v01은 보존만)', () => {
    const a = walkPreviewCast().find((p) => p.name === '안우리')!;
    expect(a.avatar.walkSprite).toBe('/assets/characters/test/ahn-woo-ri-walk-v02-128x128x6.png');
    expect(a.avatar.idleSprite).toBe('/assets/characters/test/ahn-woo-ri-idle-b128avg-v02-128x128.png');
    expect(a.avatar.idleFacing).toBe('left');
    const cand = 'design-references/characters/pipeline/candidates/ahn-woo-ri/v02/ahn-woo-ri-B128-p64avg-logical-128.png';
    if (existsSync(cand)) expect(readFileSync(`public${a.avatar.idleSprite}`).equals(readFileSync(cand))).toBe(true);
    expect(existsSync('public/assets/characters/test/ahn-woo-ri-walk-v01-128x128x6.png')).toBe(true);
  });
  it('반으로 나눠 볼 수 있고 (10명씩), 출발 자리는 화면 안·서로 겹치지 않는 간격', () => {
    const one = walkPreviewCast(1), two = walkPreviewCast(2);
    expect(one).toHaveLength(10);
    expect(two).toHaveLength(10);
    expect(new Set([...one, ...two].map((p) => p.id)).size).toBe(20);
    // 2026-11-14 20명: 전체는 빽빽함(간격 30), 반씩은 간격 63(10명) → 자세히는 part=1·2로 본다
    for (const cast of [walkPreviewCast(), one, two]) {
      const xs = cast.map((p) => p.lobbyX).sort((a, b) => a - b);
      expect(xs[0]!).toBeGreaterThanOrEqual(MIN_X);
      expect(xs[xs.length - 1]! + WALK_PREVIEW_DISTANCE).toBeLessThanOrEqual(MAX_X);
      for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(cast.length > 10 ? 30 : 60);
    }
  });
});

/** 오프라인 리허설 명단 선택: 데모가 기본, 공식은 명시적으로만 */
import { describe, expect, it } from 'vitest';
import { DEMO_PARTICIPANTS } from './participants';
import { OFFICIAL_ROSTER } from './officialRoster';
import { contextForRoster, parseRosterMode, rosterStorageSuffix } from './rosterMode';

describe('명단 모드 선택', () => {
  it('기본값은 데모 (주소에 아무것도 없거나 알 수 없는 값)', () => {
    for (const search of ['', '?', '?roster=', '?roster=OFFICIAL2', '?roster=real', '?foo=official']) {
      expect(parseRosterMode(search)).toBe('demo');
    }
  });
  it('공식 명단은 ?roster=official 일 때만', () => {
    expect(parseRosterMode('?roster=official')).toBe('official');
    expect(parseRosterMode('?session=x&roster=official')).toBe('official');
    expect(parseRosterMode('?roster=demo')).toBe('demo');
  });
  it('모드별 데이터: 데모는 데모 20명, 공식은 공식 20명', () => {
    expect(contextForRoster('demo').participants.map((p) => p.name)).toEqual(DEMO_PARTICIPANTS.map((p) => p.name));
    expect(contextForRoster('official').participants.map((p) => p.name)).toEqual(OFFICIAL_ROSTER.map((p) => p.name));
  });
  it('모드별 저장 공간을 나눠 리허설 기록이 섞이지 않는다 (데모는 기존 저장 공간 유지)', () => {
    expect(rosterStorageSuffix('demo')).toBe('');
    expect(rosterStorageSuffix('official')).toBe(':official');
  });
});

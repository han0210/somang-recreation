import { describe, expect, it } from 'vitest';
import { joinUrlFor } from './joinUrl';

describe('joinUrlFor', () => {
  it('공개 화면 주소에서 같은 사이트의 /join/ 주소를 만든다', () => {
    expect(joinUrlFor('https://somang.example/display/')).toBe('https://somang.example/join/');
    expect(joinUrlFor('https://somang.example/display')).toBe('https://somang.example/join/');
  });
  it('공개 화면에 세션이 지정되어 있으면 그대로 넘긴다', () => {
    expect(joinUrlFor('https://somang.example/display/?session=e0692227-7ebc-4b41-a9be-ec8f4b61b463'))
      .toBe('https://somang.example/join/?session=e0692227-7ebc-4b41-a9be-ec8f4b61b463');
  });
  it('세션 외의 쿼리·해시는 넘기지 않는다', () => {
    expect(joinUrlFor('https://somang.example/display/?x=1#/a')).toBe('https://somang.example/join/');
  });
});

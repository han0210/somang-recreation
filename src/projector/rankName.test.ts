import { describe, expect, it } from 'vitest';
import { maskRankName } from './rankName';

describe('maskRankName', () => {
  it('가운데 글자를 가린다', () => {
    expect(maskRankName('김하선')).toBe('김○선');
    expect(maskRankName('남궁민수')).toBe('남○○수');
    expect(maskRankName('이현')).toBe('이○');
    expect(maskRankName('A')).toBe('A');
    expect(maskRankName(' 박예은 ')).toBe('박○은');
  });
});

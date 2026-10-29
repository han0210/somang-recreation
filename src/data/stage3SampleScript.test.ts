import { describe, expect, it } from 'vitest';
import { isScriptFinal, validateEscapeScript } from '../game/escape';
import { STAGE3_SAMPLE_SCRIPT } from './stage3SampleScript';

describe('[샘플] Stage 3 대본', () => {
  it('구조 오류와 디자인 목표 경고가 없다', () => {
    expect(validateEscapeScript(STAGE3_SAMPLE_SCRIPT)).toEqual({ errors: [], warnings: [] });
  });
  it('임시 자료가 남아 있어 최종 대본이 아니다', () => {
    expect(isScriptFinal(STAGE3_SAMPLE_SCRIPT)).toBe(false);
  });
});

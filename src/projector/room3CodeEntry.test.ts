import { describe, expect, it } from 'vitest';
import { codeEntryKey, keyFromKeyboard } from './room3CodeEntry';

describe('ROOM 3 네 자리 입력 (운영자)', () => {
  it('숫자는 네 자리까지만, ⌫는 하나 지움, 지움은 전부', () => {
    let d = '';
    for (const k of ['1', '2', '1', '3', '9']) d = codeEntryKey(d, k).digits;
    expect(d).toBe('1213');
    expect(codeEntryKey(d, 'back').digits).toBe('121');
    expect(codeEntryKey('', 'back').digits).toBe('');
    expect(codeEntryKey(d, 'clear').digits).toBe('');
  });
  it('확인: 네 자리일 때만 보내고 칸을 비운다. 모자라면 아무것도 보내지 않는다', () => {
    expect(codeEntryKey('1213', 'confirm')).toEqual({ digits: '', submit: '1213' });
    expect(codeEntryKey('121', 'confirm')).toEqual({ digits: '121', submit: null });
    expect(codeEntryKey('', 'confirm')).toEqual({ digits: '', submit: null });
  });
  it('키보드: 숫자·Backspace·Escape·Enter만, 나머지는 무시', () => {
    expect(['7', 'Backspace', 'Escape', 'Enter', 'a', 'Tab'].map((key) => keyFromKeyboard({ key }))).toEqual(['7', 'back', 'clear', 'confirm', null, null]);
  });
});

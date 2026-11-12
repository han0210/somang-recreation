/**
 * ROOM 3 네 자리 코드 입력 (운영자 화면 전용 상태). 입력 중인 숫자는 운영자 브라우저에만 있고 공개 상태·프로젝터로 가지 않는다.
 * - codeEntryKey: 키 하나의 효과 (순수 함수, 테스트 대상)
 * - useCodeEntry: 운영자 패널이 쓰는 훅. 보낼 때 칸을 비우고, 회로가 바뀌면(resetKey) 새로 시작한다.
 * 화면(칸·키패드 그림)은 FinalRoomBoard가 그린다 — 같은 그림을 프로젝터는 읽기 전용으로, 운영자는 이 훅을 붙여 쓴다.
 */
import { type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';

export type EntryKey = string; // '0'–'9' | 'back' | 'clear' | 'confirm'
export type EntryEffect = { digits: string; submit: string | null };

/** 키 하나 → 새 입력값, 그리고 확인이면 보낼 코드 (다 채우지 않았으면 보내지 않음) */
export function codeEntryKey(digits: string, key: EntryKey, length = 4): EntryEffect {
  if (/^[0-9]$/.test(key)) return { digits: digits.length < length ? digits + key : digits, submit: null };
  if (key === 'back') return { digits: digits.slice(0, -1), submit: null };
  if (key === 'clear') return { digits: '', submit: null };
  if (key === 'confirm') return digits.length === length ? { digits: '', submit: digits } : { digits, submit: null };
  return { digits, submit: null };
}

/** 키보드 → 입력 키 (숫자·Backspace·Escape·Enter, 숫자패드 포함). 그 밖은 null */
export function keyFromKeyboard(e: Pick<KeyboardEvent, 'key'>): EntryKey | null {
  if (/^[0-9]$/.test(e.key)) return e.key;
  if (e.key === 'Backspace') return 'back';
  if (e.key === 'Escape') return 'clear';
  if (e.key === 'Enter') return 'confirm';
  return null;
}

export interface CodeEntry {
  digits: string;
  length: number;
  /** 보내는 중이거나 입력할 수 없는 때 */
  disabled: boolean;
  press: (key: EntryKey) => void;
  onKeyDown: (e: KeyboardEvent) => void;
}

/**
 * @param onSubmit 네 자리를 다 채우고 확인했을 때 (서버로 보냄). 보내는 동안은 disabled로 잠근다.
 * @param resetKey 바뀌면 입력을 비운다 (회로 A → B)
 */
export function useCodeEntry({ onSubmit, disabled, resetKey, length = 4 }: { onSubmit: (code: string) => void | Promise<void>; disabled: boolean; resetKey: string; length?: number }): CodeEntry {
  const [digits, setDigits] = useState('');
  const ref = useRef(digits);
  ref.current = digits;
  useEffect(() => setDigits(''), [resetKey]);
  const press = useCallback((key: EntryKey) => {
    if (disabled) return;
    const r = codeEntryKey(ref.current, key, length);
    setDigits(r.digits);
    if (r.submit) void onSubmit(r.submit);
  }, [disabled, length, onSubmit]);
  const onKeyDown = useCallback((e: KeyboardEvent) => {
    const key = keyFromKeyboard(e);
    if (!key) return;
    e.preventDefault();
    press(key);
  }, [press]);
  return { digits, length, disabled, press, onKeyDown };
}

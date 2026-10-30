/**
 * 오프라인 리허설(로컬 모드)에서 쓸 명단 선택.
 * - 기본은 데모(가상 인물) — 개발 중 실수로 실명이 쓰이지 않게 하는 안전한 기본값.
 * - 공식 명단은 운영자 화면 주소에 `?roster=official`을 붙였을 때만 (명시적 선택).
 * - 모드마다 저장 공간을 나눠 데모 리허설 기록과 공식 리허설 기록이 섞이지 않게 한다.
 * 서버 모드에서는 이 선택을 쓰지 않는다 (명단은 Supabase의 활성 세션 콘텐츠가 기준).
 */
import type { GameContext } from '../game/types';
import { GAME_CONTEXT } from './index';
import { officialContent } from './officialRoster';

export type RosterMode = 'demo' | 'official';

export function parseRosterMode(search: string): RosterMode {
  return new URLSearchParams(search).get('roster') === 'official' ? 'official' : 'demo';
}

export function contextForRoster(mode: RosterMode): GameContext {
  return mode === 'official' ? officialContent() : GAME_CONTEXT;
}

/** 로컬 저장 키 뒤에 붙는 값. 데모는 기존 키를 그대로 써서 이전 리허설 기록을 유지한다 */
export function rosterStorageSuffix(mode: RosterMode): string {
  return mode === 'official' ? ':official' : '';
}

export const ROSTER_LABEL: Record<RosterMode, string> = { demo: '데모 명단(가상)', official: '공식 명단(20명)' };

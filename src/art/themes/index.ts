/**
 * 테마 레지스트리. 테마 캔버스 생성은 비용이 있으므로 키별로 한 번만 만든다.
 */
import type { StageId } from '../../game/types';
import { createCave } from './cave';
import { createCaveLibrary } from './caveLibrary';
import { createCastle } from './castle';
import { createForest } from './forest';
import { createLibrary } from './library';
import type { StageTheme, ThemeKey } from './types';

export type { StageTheme, ThemeKey } from './types';

const builders: Record<ThemeKey, () => StageTheme> = {
  forest: createForest,
  cave: createCave,
  library: createLibrary,
  'cave-library': createCaveLibrary,
  castle: createCastle,
};

export const THEME_LABELS: Record<ThemeKey, string> = {
  forest: 'STAGE 1 · 숲길',
  cave: 'STAGE 2 · A안 동굴',
  library: 'STAGE 2 · B안 도서관',
  'cave-library': 'STAGE 2 · C안 동굴 속 도서관',
  castle: 'STAGE 3 · 성',
};

/**
 * 스테이지 → 테마. STAGE 2는 미정이라 임시로 B안(도서관)을 쓴다. (GAME_DESIGN 4.2)
 */
export const DEFAULT_THEME_BY_STAGE: Record<StageId, ThemeKey> = { 1: 'forest', 2: 'library', 3: 'castle' };

const cache = new Map<ThemeKey, StageTheme>();

export function getTheme(key: ThemeKey): StageTheme {
  let theme = cache.get(key);
  if (!theme) {
    theme = builders[key]();
    cache.set(key, theme);
  }
  return theme;
}

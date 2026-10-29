/**
 * 스테이지1 이름 마스킹.
 * - 3글자 이름은 무작위로 2글자를 가린다(2글자→1, 4글자 이상→절반 내림).
 * - "무작위"는 문제 ID를 시드로 한 결정적 난수라서, 새로고침·다른 창에서도 같은 위치가 가려진다.
 * - 힌트 1단계: 가린 글자의 초성 공개 / 2단계부터: 가린 글자를 하나씩 공개.
 *   정답 전체가 노출되지 않도록 최대 힌트 수 = 가린 글자 수.
 */

const CHOSUNG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
export const MASK_CHAR = '○';

export function getChosung(char: string): string {
  const code = char.charCodeAt(0);
  if (code < HANGUL_START || code > HANGUL_END) return char;
  return CHOSUNG[Math.floor((code - HANGUL_START) / 588)] ?? char;
}

/** 문자열 → 32bit 해시 (FNV-1a). 시드 생성용 */
function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 시드 기반 난수 생성기 (mulberry32). 같은 시드 → 같은 수열 */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maskCount(length: number): number {
  if (length <= 0) return 0;
  if (length <= 2) return 1;
  if (length === 3) return 2;
  return Math.floor(length / 2);
}

/**
 * 가릴 글자 인덱스를 "공개 순서"대로 반환.
 * @param name 정답 이름
 * @param seed 보통 문제 ID
 */
export function createNameMask(name: string, seed: string): number[] {
  const chars = Array.from(name);
  const candidates = chars.map((c, i) => ({ c, i })).filter(({ c }) => c.trim() !== '').map(({ i }) => i);
  const rand = seededRandom(hashString(`${seed}:${name}`));
  // Fisher-Yates 셔플 후 앞에서 필요한 개수만 사용
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j]!, candidates[i]!];
  }
  return candidates.slice(0, maskCount(candidates.length));
}

export function maxNameHints(name: string, seed: string): number {
  return createNameMask(name, seed).length;
}

/**
 * 힌트 단계에 맞춰 마스킹된 이름 문자열을 만든다.
 * @param mask createNameMask 결과(공개 순서)
 * @param hintLevel 공개된 힌트 수
 */
export function renderMaskedName(name: string, mask: number[], hintLevel: number): string {
  const unmaskedCount = Math.max(0, hintLevel - 1); // 2단계부터 1글자씩 공개
  const revealed = new Set(mask.slice(0, unmaskedCount));
  const masked = new Set(mask);
  return Array.from(name)
    .map((char, i) => {
      if (!masked.has(i) || revealed.has(i)) return char;
      return hintLevel >= 1 ? getChosung(char) : MASK_CHAR;
    })
    .join('');
}

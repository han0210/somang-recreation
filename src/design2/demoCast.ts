/**
 * 디자인 시안 v2용 가상 참가자 20명 (치비 캐릭터 파츠).
 * 실제 행사에서는 동의받은 명단과 사진 기반 얼굴로 교체한다.
 */
import type { ChibiSpec } from '../art/chibi';
import { DEMO_PARTICIPANTS } from '../data/participants';

const SPECS: ChibiSpec[] = [
  { skin: 1, hair: 'twoblock', hairColor: 0, glasses: 'round', outfit: 'jacket', outfitColor: 0, accent: 0 },
  { skin: 0, hair: 'long', hairColor: 1, glasses: 'none', outfit: 'cardigan', outfitColor: 6, accent: 0 },
  { skin: 2, hair: 'cap', hairColor: 0, glasses: 'none', outfit: 'tee', outfitColor: 4, accent: 3 },
  { skin: 0, hair: 'bob', hairColor: 2, glasses: 'none', outfit: 'hoodie', outfitColor: 7, accent: 0 },
  { skin: 1, hair: 'short', hairColor: 0, glasses: 'square', outfit: 'tee', outfitColor: 8, accent: 0 },
  { skin: 1, hair: 'ponytail', hairColor: 3, glasses: 'none', outfit: 'jacket', outfitColor: 3, accent: 0 },
  { skin: 3, hair: 'curly', hairColor: 1, glasses: 'none', outfit: 'hoodie', outfitColor: 1, accent: 0 },
  { skin: 0, hair: 'long', hairColor: 0, glasses: 'round', outfit: 'tee', outfitColor: 5, accent: 0 },
  { skin: 2, hair: 'buzz', hairColor: 0, glasses: 'none', outfit: 'jacket', outfitColor: 9, accent: 0 },
  { skin: 1, hair: 'bob', hairColor: 4, glasses: 'square', outfit: 'cardigan', outfitColor: 2, accent: 0 },
  { skin: 0, hair: 'short', hairColor: 2, glasses: 'none', outfit: 'hoodie', outfitColor: 11, accent: 0 },
  { skin: 1, hair: 'cap', hairColor: 1, glasses: 'none', outfit: 'tee', outfitColor: 7, accent: 4 },
  { skin: 2, hair: 'twoblock', hairColor: 1, glasses: 'square', outfit: 'jacket', outfitColor: 10, accent: 0 },
  { skin: 0, hair: 'ponytail', hairColor: 0, glasses: 'round', outfit: 'cardigan', outfitColor: 3, accent: 1 },
  { skin: 1, hair: 'curly', hairColor: 3, glasses: 'none', outfit: 'tee', outfitColor: 2, accent: 0 },
  { skin: 0, hair: 'long', hairColor: 2, glasses: 'none', outfit: 'hoodie', outfitColor: 6, accent: 0 },
  { skin: 3, hair: 'short', hairColor: 0, glasses: 'round', outfit: 'jacket', outfitColor: 5, accent: 0 },
  { skin: 1, hair: 'bob', hairColor: 0, glasses: 'none', outfit: 'tee', outfitColor: 1, accent: 0 },
  { skin: 2, hair: 'twoblock', hairColor: 2, glasses: 'none', outfit: 'hoodie', outfitColor: 4, accent: 0 },
  { skin: 0, hair: 'ponytail', hairColor: 1, glasses: 'square', outfit: 'jacket', outfitColor: 6, accent: 0 },
];

export interface CastMember {
  id: string;
  name: string;
  seat: number;
  chibi: ChibiSpec;
}

export const DEMO_CAST: CastMember[] = DEMO_PARTICIPANTS.map((p, i) => ({ id: p.id, name: p.name, seat: i, chibi: SPECS[i]! }));

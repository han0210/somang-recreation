/**
 * 버스 v2 레이아웃 계산 (순수 함수, 테스트 대상).
 * - A안(decks=1): 1층 창문 N개 × 2명. 좌석 폭 36px
 * - B안(decks=2): 2층 버스, 층마다 창문 N개 × 2명. 좌석 폭 70px (이름+Lv를 한 줄에 표시 가능)
 * 인원이 적으면 창문 수가 줄어 버스가 짧아진다 (빈 창문이 줄지어 있으면 휑해 보이기 때문).
 * 모든 좌표는 버스 텍스처 기준(왼쪽 위 0,0), 논리 해상도 960x540 단위.
 */
export type Decks = 1 | 2;

export interface BusLayout {
  decks: Decks;
  seats: number;
  windowsPerDeck: number;
  slotW: number;
  windowW: number;
  gap: number;
  rearW: number;
  frontW: number;
  width: number;
  height: number;
  topPad: number; // 지붕 위 에어컨 등 돌출부 여유
  windowH: number;
  deckWindowY: number[];
  plateH: number;
  deckPlateY: number[];
  logoY: number;
  logoH: number;
  skirtY: number;
  bodyBottom: number;
  wheelY: number;
  wheelR: number;
  wheelXs: number[];
}

export function computeBusLayout(seats: number, decks: Decks): BusLayout {
  const slotW = decks === 1 ? 36 : 70;
  const windowW = slotW * 2 + 4;
  const gap = decks === 1 ? 6 : 8;
  const windowsPerDeck = Math.max(1, Math.ceil(seats / (2 * decks)));
  const rearW = 16;
  const frontW = 72;
  const width = rearW + windowsPerDeck * windowW + (windowsPerDeck - 1) * gap + 10 + frontW;
  const topPad = 8;
  const windowH = 54;
  const plateH = decks === 1 ? 16 : 18;
  const deckWindowY: number[] = [];
  const deckPlateY: number[] = [];
  let y = topPad + 14;
  for (let d = 0; d < decks; d++) {
    deckWindowY.push(y);
    deckPlateY.push(y + windowH + 3);
    y += windowH + 3 + plateH + 6;
  }
  const logoY = deckPlateY[decks - 1]! + plateH + 3;
  const logoH = 26;
  const skirtY = logoY + logoH + 2;
  const bodyBottom = skirtY + 14;
  const wheelR = 18;
  const wheelY = bodyBottom + 2;
  return {
    decks, seats, windowsPerDeck, slotW, windowW, gap, rearW, frontW, width,
    height: wheelY + wheelR + 2, topPad, windowH, deckWindowY, plateH, deckPlateY,
    logoY, logoH, skirtY, bodyBottom, wheelY, wheelR,
    wheelXs: [rearW + Math.round(windowW * 0.9), width - frontW - 30],
  };
}

export interface SlotPosition {
  deck: number;
  window: number;
  centerX: number;
  windowY: number;
  windowBottom: number;
  plateY: number;
}

/** 좌석 번호 → 위치. 위층부터, 왼쪽 창문부터 2명씩 채운다 */
export function slotPosition(l: BusLayout, seat: number): SlotPosition {
  const perDeck = l.windowsPerDeck * 2;
  const deck = Math.min(l.decks - 1, Math.floor(seat / perDeck));
  const k = seat - deck * perDeck;
  const win = Math.floor(k / 2);
  const left = l.rearW + win * (l.windowW + l.gap) + 2 + (k % 2) * l.slotW;
  const windowY = l.deckWindowY[deck]!;
  return {
    deck,
    window: win,
    centerX: left + l.slotW / 2,
    windowY,
    windowBottom: windowY + l.windowH,
    plateY: l.deckPlateY[deck]!,
  };
}

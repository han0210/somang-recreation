/**
 * 소망호(SOMANG EXPRESS, 이야기 속 열차) 레이아웃 계산 (순수 함수, 테스트 대상).
 * - 오른쪽이 진행 방향: [4호차][3호차][2호차][1호차][기관차]
 * - 객차당 5명, 좌석 폭 36px (버스 A안과 같은 밀도 → 같은 캐릭터 32x40 사용)
 * - 인원이 적으면 객차 수를 줄여 열차를 짧게 한다.
 * 좌표는 열차 텍스처 기준(왼쪽 위 0,0), 논리 해상도 960x540 단위.
 */
export const PER_CAR = 5;

export interface TrainLayout {
  seats: number;
  cars: number;
  slotW: number;
  carW: number;
  carMargin: number;
  couplerW: number;
  locoW: number;
  locoX: number;
  carX: number[]; // index 0 = 1호차(기관차 바로 뒤)
  width: number;
  height: number;
  carTop: number; // 객차 지붕 시작 y
  windowY: number;
  windowH: number;
  plateY: number;
  plateH: number;
  floorY: number; // 객차 하부 시작
  bogieY: number; // 객차 바퀴 중심 y
  bogieR: number;
  driveY: number; // 기관차 동륜 중심 y
  driveR: number;
  railY: number; // 바퀴가 닿는 레일 윗면
}

export function computeTrainLayout(seats: number): TrainLayout {
  const cars = Math.max(1, Math.ceil(seats / PER_CAR));
  const slotW = 36;
  const carMargin = 4;
  const carW = carMargin * 2 + slotW * PER_CAR;
  const couplerW = 6;
  const locoW = 150;
  const carX: number[] = [];
  for (let i = 0; i < cars; i++) carX.push((cars - 1 - i) * (carW + couplerW));
  const locoX = cars * (carW + couplerW);
  const carTop = 52;
  const windowY = carTop + 14;
  const windowH = 54;
  const plateY = windowY + windowH + 3;
  const plateH = 16;
  const floorY = plateY + plateH + 13;
  const bogieR = 8;
  const bogieY = floorY + 12;
  const driveR = 18;
  const railY = bogieY + bogieR;
  return {
    seats, cars, slotW, carW, carMargin, couplerW, locoW, locoX, carX,
    width: locoX + locoW, height: railY + 2, carTop, windowY, windowH, plateY, plateH, floorY,
    bogieY, bogieR, driveY: railY - driveR, driveR, railY,
  };
}

export interface TrainSlot {
  car: number;
  index: number; // 객차 안 순서 0~4
  centerX: number;
  slotLeft: number;
}

/** 좌석 번호 → 위치. 1호차(기관차 뒤)부터 5명씩, 객차 안에서는 왼쪽부터 */
export function trainSlot(l: TrainLayout, seat: number): TrainSlot {
  const car = Math.min(l.cars - 1, Math.floor(seat / PER_CAR));
  const index = seat - car * PER_CAR;
  const slotLeft = l.carX[car]! + l.carMargin + index * l.slotW;
  return { car, index, slotLeft, centerX: slotLeft + l.slotW / 2 };
}

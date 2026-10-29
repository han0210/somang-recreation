/** 스테이지 배경 테마 정의 (모두 2D 레이어) */

export type ThemeKey = 'forest' | 'cave' | 'library' | 'cave-library' | 'castle';

/** 가로로 반복되는 패럴랙스 레이어 */
export interface ThemeLayer {
  canvas: HTMLCanvasElement;
  y: number; // 화면(960x540) 기준 위쪽 y
  factor: number; // 도로(1.0) 대비 스크롤 속도. 작을수록 멀리 있음
  front?: boolean; // true면 버스 앞(전경)
}

/** Phaser 파티클 생성용 사양 (분위기 입자) */
export interface ParticleSpec {
  color: number;
  x: [number, number];
  y: [number, number];
  speedX: [number, number];
  speedY: [number, number];
  lifespan: number;
  frequency: number; // ms마다 1개
  alpha: number;
  size: 1 | 2;
  add: boolean; // 가산 합성(발광)
  drift: number; // 버스 이동 시 함께 흘러가는 정도 (레이어 factor와 같은 의미)
}

export interface StageTheme {
  key: ThemeKey;
  label: string;
  sky: HTMLCanvasElement; // 960x470 고정 배경
  layers: ThemeLayer[]; // 뒤 → 앞 순서
  rays: HTMLCanvasElement | null; // 화면 고정 빛줄기 (가산 합성)
  particles: ParticleSpec[];
  headlight: number; // 버스 전조등 밝기 0~1 (어두운 곳일수록 크게)
  ambient: number; // 버스·캐릭터에 곱할 환경광 색 (어두운 곳에서 자연스럽게)
}

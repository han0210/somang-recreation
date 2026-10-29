/**
 * 코드로 픽셀 아트를 그리기 위한 최소 버퍼.
 * - 모든 그래픽(아바타·버스·배경·보스)을 같은 도구로 그려 픽셀 크기와 스타일을 통일한다.
 * - 이미지 파일 없이 생성하므로 리소스 관리가 단순하고, 색/파츠 변경이 쉽다.
 */
export type Color = string | null;

export class PixelBuffer {
  readonly data: Color[];

  /**
   * @param wrapX true면 가로로 이어지는 타일용 버퍼. 오른쪽 끝을 넘어 그린 픽셀이 왼쪽에 다시 그려져
   *              패럴랙스 타일의 이음새가 보이지 않는다.
   */
  constructor(readonly width: number, readonly height: number, readonly wrapX = false) {
    this.data = new Array<Color>(width * height).fill(null);
  }

  private index(x: number, y: number): number {
    if (y < 0 || y >= this.height) return -1;
    let ix = Math.floor(x);
    if (this.wrapX) ix = ((ix % this.width) + this.width) % this.width;
    else if (ix < 0 || ix >= this.width) return -1;
    return Math.floor(y) * this.width + ix;
  }

  get(x: number, y: number): Color {
    const i = this.index(x, y);
    return i < 0 ? null : this.data[i] ?? null;
  }

  set(x: number, y: number, color: Color): void {
    const i = this.index(x, y);
    if (i >= 0) this.data[i] = color;
  }

  /** x0~x1, y0~y1 (양 끝 포함) 사각형 채우기 */
  rect(x0: number, y0: number, x1: number, y1: number, color: Color): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, color);
  }

  /** 가로줄 구간 채우기: [y, x0, x1] 목록 */
  spans(rows: ReadonlyArray<readonly [number, number, number]>, color: Color): void {
    for (const [y, x0, x1] of rows) this.rect(x0, y, x1, y, color);
  }

  /** 채워진 원 (픽셀 중심 기준) */
  circle(cx: number, cy: number, r: number, color: Color): void {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r + r * 0.6) this.set(cx + x, cy + y, color);
    }
  }

  /** 다른 버퍼를 (dx, dy)에 덮어 그리기 (투명 픽셀 제외) */
  blit(src: PixelBuffer, dx: number, dy: number): void {
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
      const c = src.get(x, y);
      if (c) this.set(dx + x, dy + y, c);
    }
  }

  /** 채워진 픽셀 바깥쪽 4방향 이웃에 외곽선 추가 (스티커 같은 레트로 느낌) */
  outline(color: string, maxY = this.height - 1): void {
    const targets: [number, number][] = [];
    for (let y = 0; y <= maxY; y++) for (let x = 0; x < this.width; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) targets.push([x, y]);
    }
    targets.forEach(([x, y]) => this.set(x, y, color));
  }

  /**
   * HTML 캔버스로 변환 (scale배 확대, 최근접 보간).
   * 픽셀마다 fillRect를 부르면 큰 배경(960x470)에서 느리므로 ImageData로 한 번에 쓴다.
   */
  toCanvas(scale = 1): HTMLCanvasElement {
    const base = document.createElement('canvas');
    base.width = this.width;
    base.height = this.height;
    const ctx = base.getContext('2d')!;
    const image = ctx.createImageData(this.width, this.height);
    for (let i = 0; i < this.data.length; i++) {
      const c = this.data[i];
      if (!c) continue;
      const [r, g, b, a] = parseColor(c);
      image.data.set([r, g, b, a], i * 4);
    }
    ctx.putImageData(image, 0, 0);
    if (scale === 1) return base;
    const scaled = document.createElement('canvas');
    scaled.width = this.width * scale;
    scaled.height = this.height * scale;
    const sctx = scaled.getContext('2d')!;
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(base, 0, 0, scaled.width, scaled.height);
    return scaled;
  }

  toDataURL(scale = 1): string {
    return this.toCanvas(scale).toDataURL('image/png');
  }
}

const colorCache = new Map<string, [number, number, number, number]>();

/** '#rrggbb' 또는 '#rrggbbaa' → [r, g, b, a] */
export function parseColor(hex: string): [number, number, number, number] {
  let rgba = colorCache.get(hex);
  if (!rgba) {
    const n = hex.slice(1);
    rgba = [
      parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16),
      n.length >= 8 ? parseInt(n.slice(6, 8), 16) : 255,
    ];
    colorCache.set(hex, rgba);
  }
  return rgba;
}

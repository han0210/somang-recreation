/**
 * ROOM 2 「사계절의 봉인」 전용 원본 픽셀아트 (SVG 사각형으로 그림, 외부 이미지 없음).
 * - 계절 문양 4종 (눈송이·꽃·해·단풍잎), 열쇠, 퍼즐 상자, 회전 메달
 * - 모든 도형은 정수 격자 위의 사각형이고 shape-rendering="crispEdges"로 픽셀 느낌을 유지한다.
 */
import type { ReactElement } from 'react';
import type { Season } from '../game/seasonsRoom';

type Grid = string[]; // 한 글자 = 한 픽셀, '.' = 비움
type Palette = Record<string, string>;

/** 문자 격자 → SVG 사각형 */
function Pixels({ grid, palette, x = 0, y = 0, size = 1 }: { grid: Grid; palette: Palette; x?: number; y?: number; size?: number }) {
  const rects: ReactElement[] = [];
  grid.forEach((row, r) => [...row].forEach((ch, c) => {
    const fill = palette[ch];
    if (fill) rects.push(<rect key={`${r}-${c}`} x={x + c * size} y={y + r * size} width={size} height={size} fill={fill} />);
  }));
  return <g shapeRendering="crispEdges">{rects}</g>;
}

const ICONS: Record<Season, { grid: Grid; palette: Palette }> = {
  winter: {
    grid: [
      '.....a.....',
      '..a..a..a..',
      '...a.a.a...',
      '.a..aba..a.',
      '..aabbbaa..',
      'aaabbcbbaaa',
      '..aabbbaa..',
      '.a..aba..a.',
      '...a.a.a...',
      '..a..a..a..',
      '.....a.....',
    ],
    palette: { a: '#dff4ff', b: '#9fd3f5', c: '#ffffff' },
  },
  spring: {
    grid: [
      '....aa.....',
      '...abba....',
      '.aa.aa.aa..',
      'abba..abba.',
      '.aa.cc.aa..',
      '...acca....',
      '..abba.....',
      '...aa.g....',
      '......g.gg.',
      '.....gggg..',
      '......g....',
    ],
    palette: { a: '#f7a8c4', b: '#ffd6e6', c: '#ffd34d', g: '#5fae4a' },
  },
  summer: {
    grid: [
      '.....a.....',
      '.a...a...a.',
      '..a.....a..',
      '....bbb....',
      '...bcccb...',
      'aa.bcccb.aa',
      '...bcccb...',
      '....bbb....',
      '..a.....a..',
      '.a...a...a.',
      '.....a.....',
    ],
    palette: { a: '#ffb43a', b: '#ff8a1f', c: '#ffe066' },
  },
  autumn: {
    grid: [
      '.....r.....',
      '....rrr....',
      '.r..ror..r.',
      '.rr.rrr.rr.',
      '..rrrorrr..',
      'rrrrrorrrrr',
      '.rrrrorrrr.',
      '..rrrorrr..',
      '...rr.rr...',
      '.....b.....',
      '.....b.....',
    ],
    palette: { r: '#d9552b', o: '#f08a3a', b: '#7a4a24' },
  },
};

/** 계절 문양 (11 × 11 격자) */
export function SeasonIcon({ season, size = 44, title }: { season: Season; size?: number; title?: string }) {
  const icon = ICONS[season];
  return (
    <svg className="sr-icon" viewBox="0 0 11 11" width={size} height={size} role="img" aria-label={title}>
      <Pixels grid={icon.grid} palette={icon.palette} />
    </svg>
  );
}

export function KeyIcon({ size = 48 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 8" width={size * 2} height={size} aria-label="열쇠">
      <Pixels
        grid={[
          '.aaa............',
          'abbba...........',
          'ab.baaaaaaaaaaa.',
          'ab.bbbbbbbbbbbba',
          'abbbaaaaaaaba.ba',
          '.aaa.......a..a.',
          '...........a....',
          '................',
        ]}
        palette={{ a: '#8a5a12', b: '#ffd75a' }}
      />
    </svg>
  );
}

export function BoxIcon({ open, size = 80 }: { open: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 16 12" width={size * 1.33} height={size} aria-label={open ? '열린 상자' : '잠긴 상자'}>
      <Pixels
        grid={open ? [
          'aaaaaaaaaaaaaaaa',
          'abbbbbbbbbbbbbba',
          'aaaaaaaaaaaaaaaa',
          '................',
          'a..............a',
          'accccccccccccca.',
          'adddddddddddddda',
          'adddddddddddddda',
          'agggggggggggggga',
          'adddddddddddddda',
          'adddddddddddddda',
          'aaaaaaaaaaaaaaaa',
        ] : [
          '................',
          '.aaaaaaaaaaaaaa.',
          'abbbbbbbbbbbbbba',
          'abbbbbbbbbbbbbba',
          'aggggggeegggggga',
          'adddddaeeaddddda',
          'adddddaekaddddda',
          'adddddaeeaddddda',
          'agggggggggggggga',
          'adddddddddddddda',
          'adddddddddddddda',
          'aaaaaaaaaaaaaaaa',
        ]}
        palette={{ a: '#2a1708', b: '#8a5a2e', c: '#ffe9a8', d: '#6b4220', g: '#c9962e', e: '#d9a441', k: '#1a0d04' }}
      />
    </svg>
  );
}

/**
 * 회전 메달 (64 × 64). angle = 목표 기준 시계 방향 각도 (0이면 문양이 바로 섬).
 * - 위쪽 홈(▲ 표시)과 계절 문양은 0°일 때 위를 향한다
 * - 가운데 아래를 지나는 굽은 물길 홈은 0°일 때 좌우 끝이 판의 홈과 이어진다 (180°이면 위로 굽어 어긋남)
 */
export function Medallion({ season, rotation, solved }: { season: Season; rotation: number; solved: boolean }) {
  return (
    <svg className={`sr-medal${solved ? ' solved' : ''}`} viewBox="0 0 64 64" aria-label={`${season} 메달`}>
      <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: '32px 32px' }} className="sr-medal-rot">
        <circle cx="32" cy="32" r="31" fill="#2a1708" />
        <circle cx="32" cy="32" r="29" fill="#b07a32" />
        <circle cx="32" cy="32" r="25" fill="#7a4f22" />
        <circle cx="32" cy="32" r="25" fill="none" stroke="#d9a441" strokeWidth="1" strokeDasharray="2 2" />
        {/* 위쪽 표시 */}
        <polygon points="32,3 28,9 36,9" fill="#ffe9a8" />
        {/* 물길 홈: 좌우 끝(y=40)을 잇고 가운데 아래로 굽음 */}
        <path d="M1 40 L14 40 Q32 56 50 40 L63 40" stroke="#1a0d04" strokeWidth="5" fill="none" />
        <path d="M1 40 L14 40 Q32 56 50 40 L63 40" stroke={solved ? '#7fd3ff' : '#3b2a18'} strokeWidth="2" fill="none" />
        <g transform="translate(21.5 12) scale(1.9)"><SeasonIconGroup season={season} /></g>
      </g>
    </svg>
  );
}

function SeasonIconGroup({ season }: { season: Season }) {
  const icon = ICONS[season];
  return <Pixels grid={icon.grid} palette={icon.palette} />;
}

/** 숫자 자물쇠 상태 표시 (12 × 14 격자). 열리면 고리가 위로 빠진다 */
export function PadlockIcon({ open, size = 40 }: { open: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 12 14" width={size * 12 / 14} height={size} aria-label={open ? '열린 자물쇠' : '잠긴 자물쇠'}>
      <Pixels
        grid={open ? [
          '..aaaa......', '.a....a.....', 'a......a....', 'a......a....', 'a...........', 'a...........',
          'bbbbbbbbbbbb', 'bccccccccccb', 'bcccckkccccb', 'bcccckkccccb', 'bccccckccccb', 'bccccckccccb', 'bccccccccccb', 'bbbbbbbbbbbb',
        ] : [
          '...aaaaaa...', '..a......a..', '.a........a.', '.a........a.', '.a........a.', '.a........a.',
          'bbbbbbbbbbbb', 'bccccccccccb', 'bcccckkccccb', 'bcccckkccccb', 'bccccckccccb', 'bccccckccccb', 'bccccccccccb', 'bbbbbbbbbbbb',
        ]}
        palette={{ a: '#c9c1a8', b: '#5a3a14', c: '#d9a441', k: '#2a1708' }}
      />
    </svg>
  );
}

/** 메달 홈이 판의 홈과 만나는 높이 (메달 크기 대비, 중심 기준) */
export const MEDAL_GROOVE_Y = (40 - 32) / 64;

/**
 * 공식 제목 표시 (텍스트 기반 임시 타이틀, 기술 테스트용 — 승인된 로고 title_logo.png로 교체 예정).
 * 금빛 픽셀 글씨 + 은은한 빛, 부제는 작고 차분하게 바로 아래에.
 * 전용 타이틀 로고 그림은 디자인 승인 전이므로 만들지 않았다 (승인되면 이 컴포넌트 안만 바꾸면 된다).
 * @param variant hero: 큰 타이틀 화면 / panel: 패널 안 / inline: 좁은 화면(부제 생략 가능)
 */
import { GAME_SUBTITLE, GAME_TITLE } from './branding';

export function GameTitle({ variant = 'panel', subtitle = true, as: Tag = 'h1' }: {
  variant?: 'hero' | 'panel' | 'inline';
  subtitle?: boolean;
  as?: 'h1' | 'h2' | 'div';
}) {
  return (
    <Tag className={`game-title game-title-${variant}`}>
      <span className="game-title-main" lang="en">{GAME_TITLE}</span>
      {subtitle && <span className="game-title-sub">{GAME_SUBTITLE}</span>}
    </Tag>
  );
}

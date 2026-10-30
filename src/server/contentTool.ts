/**
 * 콘텐츠 도구 번들 진입점 (scripts/content.mjs가 사용). `npm run content:*`가 빌드한다.
 * DEMO_CONTENT는 가상 데모 데이터(리허설·템플릿용)이며 실제 정답이 아니다.
 */
export { buildSeedSql, validateGameContent } from './contentSeed';
export { GAME_CONTEXT as DEMO_CONTENT } from '../data';
export { officialContent, validateOfficialRoster } from '../data/officialRoster';

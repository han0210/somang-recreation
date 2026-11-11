/**
 * 빌드 결과 검사 (O1, TC-073 일부): /display 페이지가 불러오는 JS·CSS 파일에
 * 비공개 문제 데이터(정답·힌트·문제 문장·Stage 3 대본)가 들어 있지 않은지 확인한다.
 *
 * 사용:
 *   npm run build && npm run check:public-bundle   → 배포(production) 빌드: dist의 "모든 파일"에 비공개 데이터가 없어야 통과
 *   npm run build:offline && npm run check:offline-bundle → 비상용 로컬 빌드: /display 번들만 검사 (운영자 번들엔 정답 있음)
 * ⚠ 이 검사는 번들(정적 파일)만 본다. 네트워크 응답·서버 권한은 RLS 테스트(npm run test:db)와 Edge Function이 담당한다.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist');
const scanAll = process.argv.includes('--all');
const { DEMO_QUESTIONS } = await import('../src/data/questions.ts');
const { STAGE3_SAMPLE_SCRIPT } = await import('../src/data/stage3SampleScript.ts');

// 비공개 문자열 목록 (너무 짧은 값은 우연히 겹칠 수 있어 2자 이상만)
const secrets = new Set();
const add = (s) => typeof s === 'string' && s.trim().length >= 2 && secrets.add(s.trim());
for (const q of DEMO_QUESTIONS) [q.answer, q.prompt, ...(q.hints ?? [])].forEach(add);
for (const p of STAGE3_SAMPLE_SCRIPT.puzzles) [...p.acceptedAnswers, ...p.hints, ...p.solutionPath, p.prompt].forEach(add);
for (const e of STAGE3_SAMPLE_SCRIPT.evidence) add(e.content);
// Stage 1 실제 십자말(검증된 정의): 정답·문제 문장·연관 회원 이름은 비공개 콘텐츠로만 서버에 등록한다 → 번들에 있으면 유출
const STAGE1_DEFS = ['design-references/stage1/crossword/puzzle-definition.json', 'design-references/stage1/crossword/puzzle-definition-habakkuk.json', 'design-references/stage1/crossword/puzzle-definition-v5-compact.json'];
const STAGE1_DEF = STAGE1_DEFS[0];
for (const path of STAGE1_DEFS.filter((p) => existsSync(p))) {
  const def = JSON.parse(readFileSync(path, 'utf8'));
  for (const p of def.placements ?? []) {
    [p.answer, p.clue].forEach(add);
    if (p.associatedMember) add(p.associatedMember.replace(/\s*(형제님|자매님)$/u, ''));
  }
}
// 콘텐츠 도구에서만 바꿔 넣는 Stage 1 수정 문구 (선택한 문제 하나만 서버 공개 상태로 나간다 → 정적 번들에 있으면 유출)
const { STAGE1_CLUE_REVISIONS } = await import('../src/game/stage1ClueRevisions.ts');
for (const r of STAGE1_CLUE_REVISIONS) add(r.revised);
// Stage 2 최종 문제 은행 (private/, 정답·문제 문장·운영자 판정 안내): 서버 콘텐츠로만 등록 → 번들에 있으면 유출.
// 보기(choices)는 문제를 낼 때 화면에 나오는 값이고 짧은 일반 낱말과 우연히 겹칠 수 있어 넣지 않는다 (객관식 정답도 보기 중 하나).
const STAGE2_BANK = 'private/stage2-questions.json';
if (existsSync(STAGE2_BANK)) {
  const raw = JSON.parse(readFileSync(STAGE2_BANK, 'utf8'));
  for (const q of Array.isArray(raw) ? raw : raw.questions ?? []) {
    add(q.prompt);
    if (q.format === 'short') add(q.answer);
    const g = q.operatorGuide ?? {};
    [...(g.acceptedAnswers ?? []), ...(g.rules ?? []), g.note].forEach(add);
  }
} else console.warn(`참고: ${STAGE2_BANK}가 없어 Stage 2 최종 문제 유출 검사는 건너뜁니다.`);
if (!existsSync(STAGE1_DEF)) console.warn(`참고: ${STAGE1_DEF}가 없어 Stage 1 실제 십자말 유출 검사는 건너뜁니다.`);

/** HTML에서 시작해 상대 경로로 연결된 모든 JS·CSS 파일 수집 */
function collect(htmlPath) {
  const files = new Set();
  const queue = [];
  const html = readFileSync(htmlPath, 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) queue.push(resolve(dirname(htmlPath), m[1]));
  while (queue.length) {
    const file = queue.pop();
    if (files.has(file) || !existsSync(file)) continue;
    files.add(file);
    if (!file.endsWith('.js')) continue;
    for (const m of readFileSync(file, 'utf8').matchAll(/["'`](\.{1,2}\/[^"'`]+?\.(?:js|css))["'`]/g)) {
      queue.push(resolve(dirname(file), m[1]));
    }
  }
  return [...files];
}

/**
 * 숫자로만 된 값(예: 암호 0940)은 라이브러리의 긴 숫자 상수 안에 우연히 들어 있을 수 있어
 * 앞뒤가 숫자·소수점이 아닐 때만 일치로 본다. 실제 유출이라면 "0940"처럼 독립된 문자열로 나타난다.
 */
function contains(text, secret) {
  if (/^[0-9]+$/.test(secret)) return new RegExp(`(?<![0-9.])${secret}(?![0-9])`).test(text);
  return text.includes(secret);
}

function findLeaks(files) {
  const leaks = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const s of secrets) if (contains(text, s)) leaks.push({ file: file.replace(`${dist}/`, ''), secret: s });
  }
  return leaks;
}

/** dist 아래 모든 파일 (HTML·JS·CSS·기타) */
function allFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? allFiles(path) : [path];
  });
}

if (scanAll) {
  if (!existsSync(dist)) {
    console.error(`빌드 결과가 없습니다: ${dist} (먼저 npm run build)`);
    process.exit(2);
  }
  const files = allFiles(dist);
  const leaks = findLeaks(files.filter((f) => !/\.(woff2?|png|jpe?g|gif|ico)$/.test(f)));
  console.log(`비공개 문자열 ${secrets.size}개 × 배포 파일 ${files.length}개 검사`);
  if (existsSync(join(dist, 'index.html'))) {
    console.error('배포 빌드에 개발용 메뉴(index.html)가 포함되어 있습니다.');
    process.exit(1);
  }
  if (leaks.length > 0) {
    console.error('배포 빌드에서 비공개 데이터 발견:');
    for (const l of leaks) console.error(`  ${l.file}: ${l.secret}`);
    process.exit(1);
  }
  console.log('통과: 배포 빌드의 어떤 파일에도 비공개 문제 데이터가 없음');
  process.exit(0);
}

const displayHtml = join(dist, 'display', 'index.html');
const operatorHtml = join(dist, 'operator', 'index.html');
if (!existsSync(displayHtml) || !existsSync(operatorHtml)) {
  console.error(`빌드 결과가 없습니다: ${dist} (먼저 npm run build)`);
  process.exit(2);
}

const displayFiles = collect(displayHtml);
const displayLeaks = findLeaks(displayFiles);
// 검사기 자체 확인: 운영자 번들에서는 정답이 발견되어야 한다 (못 찾으면 검사가 고장난 것)
const operatorLeaks = findLeaks(collect(operatorHtml));

console.log(`비공개 문자열 ${secrets.size}개 검사`);
console.log(`/display 파일 ${displayFiles.length}개: ${displayFiles.map((f) => f.replace(`${dist}/`, '')).join(', ')}`);
if (operatorLeaks.length === 0) {
  console.error('검사기 오류: 운영자 번들에서도 비공개 문자열을 찾지 못했습니다.');
  process.exit(2);
}
console.log(`(대조) /operator 번들에서 비공개 문자열 ${new Set(operatorLeaks.map((l) => l.secret)).size}종 발견 — 운영자 번들에는 정답이 있음`);
if (displayLeaks.length > 0) {
  console.error('/display 번들에서 비공개 데이터 발견:');
  for (const l of displayLeaks) console.error(`  ${l.file}: ${l.secret}`);
  process.exit(1);
}
console.log('통과: /display 번들에 비공개 문제 데이터 없음');

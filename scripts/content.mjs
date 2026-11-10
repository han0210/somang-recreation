/**
 * 게임 콘텐츠 도구 (정답이 들어 있는 파일은 모두 Git에서 제외되는 private/ 폴더에만 만든다)
 *
 *   npm run content:template                       → private/content.json (데모 데이터로 만든 편집용 템플릿)
 *   npm run content:sql -- private/content.json "제목" → 검증 후 private/seed-<시각>.sql 생성
 *   npm run content:sql -- --demo "리허설"             → 데모 데이터로 리허설용 SQL 생성
 *
 * 공식 명단(Patience of hope, 20명):
 *   npm run content:template -- --official          → private/content-official.json (공식 명단 + 현재 문제)
 *   npm run content:sql -- private/content-official.json "Patience of hope" --official
 *                                                   → 명단이 공식 명단과 정확히 같을 때만 SQL 생성
 *
 * Stage 1 십자말(검증된 퍼즐 정의를 그대로 넣기):
 *   npm run content:template -- --official --stage1
 *                                                   → 승인된 21개 판(puzzle-definition-habakkuk.json, 하박국 포함)을 다시 검증한 뒤
 *                                                     Stage 1을 십자말로 바꾼 템플릿 (좌표는 바꾸지 않음)
 *   --stage1 <경로>로 다른 정의를 주면, 승인된 판의 지표(21개·교차 15·묶음 6·19×11)와 다를 때 거부한다
 *   (이전 20개 판으로 조용히 되돌아가지 않도록). 의도적으로 다른 판을 쓸 때만 --allow-other-stage1을 붙인다.
 *
 * Stage 2 기억의 도서관(승인된 최종 문제 은행 넣기):
 *   npm run content:template -- --official --stage1 --stage2
 *                                                   → private/stage2-questions.json(객관식·주관식, 운영자 판정 안내 포함)을 검사한 뒤
 *                                                     Stage 2 문제를 그 순서 그대로 바꾼 템플릿 (--stage2 <경로>로 다른 파일 지정)
 *
 * 생성된 SQL은 Supabase 대시보드 → SQL Editor에서 실행한다. 비밀 키나 DB 비밀번호가 필요 없다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { buildSeedSql, checkActiveStage1, checkStage2Bank, STAGE2_ACTIVE_BANK, withStage2Bank, checkPuzzleDefinition, DEMO_CONTENT, STAGE1_ACTIVE_DEFINITION, STAGE1_EXPECTED, officialContent, validateGameContent, validateOfficialRoster, withStage1Crossword } from './.gen/content-tool.js';

const PRIVATE_DIR = resolve('private');
const args = process.argv.slice(2);
const official = args.includes('--official');
const allowOtherStage1 = args.includes('--allow-other-stage1');
const stage1At = args.indexOf('--stage1');
// --stage1 뒤에 경로가 없으면(다음 인자가 없거나 --옵션) 승인된 21개 판을 쓴다
const stage1HasPath = stage1At >= 0 && args[stage1At + 1] !== undefined && !args[stage1At + 1].startsWith('--');
const stage1Path = stage1At < 0 ? null : stage1HasPath ? args[stage1At + 1] : STAGE1_ACTIVE_DEFINITION;
const stage2At = args.indexOf('--stage2');
const stage2HasPath = stage2At >= 0 && args[stage2At + 1] !== undefined && !args[stage2At + 1].startsWith('--');
const stage2Path = stage2At < 0 ? null : stage2HasPath ? args[stage2At + 1] : STAGE2_ACTIVE_BANK;
const [command, source, titleArg] = args.filter((a, i) => a !== '--official' && a !== '--allow-other-stage1'
  && !(stage1At >= 0 && (i === stage1At || (stage1HasPath && i === stage1At + 1)))
  && !(stage2At >= 0 && (i === stage2At || (stage2HasPath && i === stage2At + 1))));

function ensurePrivateDir() {
  mkdirSync(PRIVATE_DIR, { recursive: true });
}

if (command === 'template') {
  ensurePrivateDir();
  const out = join(PRIVATE_DIR, `${official ? 'content-official' : 'content'}${stage1Path ? '-stage1' : ''}${stage2Path ? '-stage2' : ''}.json`);
  if (existsSync(out)) {
    console.error(`이미 있습니다: ${out} (덮어쓰지 않습니다)`);
    process.exit(1);
  }
  let content = official ? officialContent() : DEMO_CONTENT;
  if (stage1Path) {
    const def = JSON.parse(readFileSync(resolve(stage1Path), 'utf8'));
    const defErrors = checkPuzzleDefinition(def);
    if (!allowOtherStage1) defErrors.push(...checkActiveStage1(def)); // 이전 20개 판 등으로 조용히 되돌아가지 않게
    if (defErrors.length) {
      for (const e of defErrors) console.error(`오류: ${e}`);
      console.error('Stage 1 퍼즐 정의가 검증을 통과하지 못해 템플릿을 만들지 않았습니다 (대체 판을 만들지 않음).');
      process.exit(1);
    }
    console.log(`Stage 1 정의: ${stage1Path} (${def.placements.length}개)`);
    const r = withStage1Crossword(content, def);
    for (const w of r.warnings) console.warn(`경고: ${w}`);
    content = r.content;
  }
  if (stage2Path) {
    if (!existsSync(resolve(stage2Path))) {
      console.error(`Stage 2 문제 은행이 없습니다: ${stage2Path} (대체 문제를 만들지 않습니다)`);
      process.exit(1);
    }
    const raw = JSON.parse(readFileSync(resolve(stage2Path), 'utf8'));
    const bank = Array.isArray(raw) ? raw : raw.questions;
    const bankErrors = checkStage2Bank(bank);
    if (bankErrors.length) {
      for (const e of bankErrors) console.error(`오류: ${e}`);
      console.error('Stage 2 문제 은행이 검사를 통과하지 못해 템플릿을 만들지 않았습니다.');
      process.exit(1);
    }
    content = withStage2Bank(content, bank);
    const shortCount = bank.filter((q) => q.format === 'short').length;
    console.log(`Stage 2 문제 은행: ${stage2Path} (${bank.length}개: 객관식 ${bank.length - shortCount} · 주관식 ${shortCount})`);
  }
  writeFileSync(out, `${JSON.stringify(content, null, 2)}\n`);
  console.log(official
    ? `템플릿 생성: ${out}\n공식 명단 20명이 들어 있습니다. 참가자 부분은 고치지 마세요. 문제·정답은 아직 데모이므로 실제 내용으로 바꾸세요.`
    : `템플릿 생성: ${out}\n데모(가상) 데이터입니다. 실제 명단·문제·정답으로 바꾼 뒤 content:sql을 실행하세요.`);
} else if (command === 'sql') {
  if (!source) {
    console.error('사용법: npm run content:sql -- <content.json | --demo> "세션 제목"');
    process.exit(1);
  }
  const content = source === '--demo' ? DEMO_CONTENT : JSON.parse(readFileSync(resolve(source), 'utf8'));
  const report = validateGameContent(content);
  if (official) {
    const roster = validateOfficialRoster(content);
    report.errors.push(...roster.errors);
    report.warnings.push(...roster.warnings);
    // 공식 세션의 Stage 1 십자말은 승인된 21개 판이어야 한다 (이전 20개 판으로 만든 템플릿을 거부)
    const crosswordCount = content.questions.filter((q) => q.stageId === 1 && q.kind === 'crossword').length;
    if (crosswordCount > 0 && crosswordCount !== STAGE1_EXPECTED.answers && !allowOtherStage1) {
      report.errors.push(`Stage 1 십자말 낱말이 ${crosswordCount}개입니다. 승인된 판은 ${STAGE1_EXPECTED.answers}개(하박국 포함)입니다. 템플릿을 --stage1로 다시 만들어 주세요.`);
    }
  }
  for (const w of report.warnings) console.warn(`경고: ${w}`);
  if (report.errors.length) {
    for (const e of report.errors) console.error(`오류: ${e}`);
    process.exit(1);
  }
  const title = titleArg ?? (source === '--demo' ? '리허설(데모 데이터)' : 'Patience of hope');
  const sessionId = randomUUID();
  ensurePrivateDir();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
  const out = join(PRIVATE_DIR, `seed-${stamp}.sql`);
  writeFileSync(out, buildSeedSql(content, { sessionId, title }));
  if (official) console.log('공식 명단 확인 완료: 20명 (형제 10, 자매 10)');
  console.log(`생성: ${out}\n세션 ID: ${sessionId}\n이 파일에는 정답이 들어 있습니다. 공유·커밋하지 말고 SQL Editor에서 한 번만 실행하세요.`);
} else {
  console.error('명령: template | sql');
  process.exit(1);
}

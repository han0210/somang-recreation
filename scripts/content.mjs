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
 *                                                   → 승인된 21개 판(puzzle-definition-v5-compact.json = 하박국 포함 21개를 12×9로 압축)을 다시 검증한 뒤
 *                                                     Stage 1을 십자말로 바꾼 템플릿 (좌표는 바꾸지 않음)
 *   --stage1 <경로>로 다른 정의를 주면, 승인된 판의 지표(21개·교차 15·묶음 6·12×9)와 다를 때 거부한다
 *   (이전 20개 판으로 조용히 되돌아가지 않도록). 의도적으로 다른 판을 쓸 때만 --allow-other-stage1을 붙인다.
 *
 * Stage 2 기억의 도서관(승인된 최종 문제 은행 넣기):
 *   npm run content:template -- --official --stage1 --stage2
 *                                                   → private/stage2-questions.json(객관식·주관식, 운영자 판정 안내 포함)을 검사한 뒤
 *                                                     Stage 2 문제를 그 순서 그대로 바꾼 템플릿 (--stage2 <경로>로 다른 파일 지정)
 *
 * Stage 3 사라진 종착역(방탈출 ROOM 1~3 + 엔딩 광장, 2026-11-10):
 *   npm run content:template -- --official --stage1 --stage2 --stage3
 *                                                   → private/stage3-story.json + stage3-room1·2·3.json으로 대본을 조립·검사한 뒤
 *                                                     Stage 3를 방탈출로 바꾼 템플릿 (Stage 3 데모 퀴즈 문제는 빠짐)
 *
 * 승인 캐릭터 반영(2026-11-12): 이미 만든 공식 콘텐츠 파일의 참가자 캐릭터만 지금 공식 명단 값(approvedCast.ts)으로 바꾼 새 파일
 *   npm run content:cast -- private/content-official-stage1-stage2-stage3.json
 *                                                   → private/<원래 이름>-cast-<시각>.json (문제·정답은 그대로, 원본 파일은 바꾸지 않음)
 *   그다음 그 새 파일로 content:sql ... --official 을 실행한다.
 *
 * 생성된 SQL은 Supabase 대시보드 → SQL Editor에서 실행한다. 비밀 키나 DB 비밀번호가 필요 없다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, join, resolve } from 'node:path';
import { buildSeedSql, checkActiveStage1, checkStage2Bank, STAGE2_ACTIVE_BANK, withStage2Bank, checkPuzzleDefinition, DEMO_CONTENT, STAGE1_ACTIVE_DEFINITION, STAGE1_EXPECTED, officialContent, validateGameContent, validateOfficialRoster, withOfficialAvatars, withStage1Crossword, buildStage3Script, withStage3Escape } from './.gen/content-tool.js';

const PRIVATE_DIR = resolve('private');
const args = process.argv.slice(2);
const official = args.includes('--official');
const allowOtherStage1 = args.includes('--allow-other-stage1');
const stage3 = args.includes('--stage3');
const stage1At = args.indexOf('--stage1');
// --stage1 뒤에 경로가 없으면(다음 인자가 없거나 --옵션) 승인된 21개 판을 쓴다
const stage1HasPath = stage1At >= 0 && args[stage1At + 1] !== undefined && !args[stage1At + 1].startsWith('--');
const stage1Path = stage1At < 0 ? null : stage1HasPath ? args[stage1At + 1] : STAGE1_ACTIVE_DEFINITION;
const stage2At = args.indexOf('--stage2');
const stage2HasPath = stage2At >= 0 && args[stage2At + 1] !== undefined && !args[stage2At + 1].startsWith('--');
const stage2Path = stage2At < 0 ? null : stage2HasPath ? args[stage2At + 1] : STAGE2_ACTIVE_BANK;
const [command, source, titleArg] = args.filter((a, i) => a !== '--official' && a !== '--allow-other-stage1' && a !== '--stage3'
  && !(stage1At >= 0 && (i === stage1At || (stage1HasPath && i === stage1At + 1)))
  && !(stage2At >= 0 && (i === stage2At || (stage2HasPath && i === stage2At + 1))));

function ensurePrivateDir() {
  mkdirSync(PRIVATE_DIR, { recursive: true });
}

if (command === 'template') {
  ensurePrivateDir();
  const out = join(PRIVATE_DIR, `${official ? 'content-official' : 'content'}${stage1Path ? '-stage1' : ''}${stage2Path ? '-stage2' : ''}${stage3 ? '-stage3' : ''}.json`);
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
  if (stage3) {
    const files = ['stage3-story', 'stage3-room1', 'stage3-room2', 'stage3-room3'].map((n) => join(PRIVATE_DIR, `${n}.json`));
    const missing = files.filter((f) => !existsSync(f));
    if (missing.length) {
      console.error(`Stage 3 설정 파일이 없습니다 (대체 대본을 만들지 않습니다): ${missing.join(', ')}`);
      process.exit(1);
    }
    const [story, room1, room2, room3] = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
    try {
      content = withStage3Escape(content, buildStage3Script(story, { room1, room2, room3 }), story.subtitle);
    } catch (e) {
      console.error(String(e instanceof Error ? e.message : e));
      process.exit(1);
    }
    console.log(`Stage 3 대본: ${story.title} (${story.steps.length}단계 · ROOM ${room1.id}·${room2.id}·${room3.id})`);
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
} else if (command === 'cast') {
  if (!source || source.startsWith('--')) {
    console.error('사용법: npm run content:cast -- <공식 콘텐츠.json>');
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(resolve(source), 'utf8'));
  const r = withOfficialAvatars(content);
  if (r.errors.length) {
    for (const e of r.errors) console.error(`오류: ${e}`);
    console.error('공식 명단과 달라 캐릭터를 바꾸지 않았습니다.');
    process.exit(1);
  }
  ensurePrivateDir();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
  const out = join(PRIVATE_DIR, `${basename(source, '.json')}-cast-${stamp}.json`);
  if (existsSync(out)) {
    console.error(`이미 있습니다: ${out} (덮어쓰지 않습니다)`);
    process.exit(1);
  }
  writeFileSync(out, JSON.stringify(r.content, null, 2) + '\n');
  console.log(r.changed.length ? `캐릭터가 바뀐 사람: ${r.changed.join(', ')}` : '바뀐 캐릭터가 없습니다 (이미 같음).');
  console.log(`생성: ${out}\n문제·정답은 원본 그대로입니다 (이 파일도 공유·커밋하지 마세요).\n다음: npm run content:sql -- ${out} "Patience of hope" --official`);
} else {
  console.error('명령: template | sql | cast');
  process.exit(1);
}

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
 * 생성된 SQL은 Supabase 대시보드 → SQL Editor에서 실행한다. 비밀 키나 DB 비밀번호가 필요 없다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { buildSeedSql, DEMO_CONTENT, officialContent, validateGameContent, validateOfficialRoster } from './.gen/content-tool.js';

const PRIVATE_DIR = resolve('private');
const args = process.argv.slice(2);
const official = args.includes('--official');
const [command, source, titleArg] = args.filter((a) => a !== '--official');

function ensurePrivateDir() {
  mkdirSync(PRIVATE_DIR, { recursive: true });
}

if (command === 'template') {
  ensurePrivateDir();
  const out = join(PRIVATE_DIR, official ? 'content-official.json' : 'content.json');
  if (existsSync(out)) {
    console.error(`이미 있습니다: ${out} (덮어쓰지 않습니다)`);
    process.exit(1);
  }
  writeFileSync(out, `${JSON.stringify(official ? officialContent() : DEMO_CONTENT, null, 2)}\n`);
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

/** CLI 공용: 파이프라인 폴더 위치, 인자 파싱, 경로 안전 검사 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SCRIPTS_DIR = path.dirname(fileURLToPath(import.meta.url));
/** 테스트용으로만 PIPELINE_DIR 환경변수로 바꿀 수 있다 (실제 작업은 기본 경로) */
export const PIPELINE_DIR = path.resolve(process.env.PIPELINE_DIR ?? path.resolve(SCRIPTS_DIR, '../../pipeline'));
export const VALIDATOR = path.resolve(SCRIPTS_DIR, '../validate-character-png.mjs');
/** 게임 런타임 경로 규칙(idleSprites.ts SAFE_PATH)과 같은 문자만 허용 */
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function parseArgs(argv) {
  const opts = {}, rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) opts[k] = true; else { opts[k] = v; i++; } }
    else rest.push(a);
  }
  return { opts, rest };
}

export function requireId(id) {
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw new Error(`캐릭터 ID는 영문 소문자·숫자·하이픈만: ${id}`);
  return id;
}

export function isInside(child, parent) {
  const rel = path.relative(parent, path.resolve(child));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/** dir 안의 v01, v02… 다음 번호 */
export function nextVersion(dir, prefix = 'v', suffix = '') {
  const used = fs.existsSync(dir) ? fs.readdirSync(dir).map((n) => new RegExp(`${prefix}(\\d+)${suffix.replace('.', '\\.')}$`).exec(n)).filter(Boolean).map((m) => +m[1]) : [];
  return String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0');
}

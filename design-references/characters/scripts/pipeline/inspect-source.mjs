#!/usr/bin/env node
/** 읽기 전용 검사: node inspect-source.mjs <image.png> [...] → JSON (파일을 쓰지 않음) */
import { readPng, inspectImage, sha256File } from './lib.mjs';
const files = process.argv.slice(2);
if (!files.length) { console.error('사용법: node inspect-source.mjs <image.png> [...]'); process.exit(2); }
console.log(JSON.stringify(files.map((f) => ({ file: f, sha256: sha256File(f), ...inspectImage(readPng(f)) })), null, 2));

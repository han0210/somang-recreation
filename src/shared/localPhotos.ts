/**
 * Stage 3 사진의 "로컬 전달" (외부 업로드 없음).
 *
 * 왜: 실제 참가자 단체사진을 외부 호스팅(Supabase Storage 등)에 올리려면 사용자 승인이 필요하고,
 *     공개 상태(public_states)는 anon 키로 누구나 읽을 수 있어 주소가 그대로 퍼질 수 있다.
 *     Stage 3 사진은 운영자 노트북 + 프로젝터(같은 노트북의 두 번째 화면)에서만 보이면 된다.
 *
 * 방식:
 * - 설정의 사진 주소를 `local:<키>` 로 적는다 (예: `local:p1`). 공개 상태에는 이 짧은 키만 나간다 (계절·파일명 없음).
 * - 운영자가 운영자 화면에서 공개용 사본(p1.jpg …)을 골라 불러오면, 브라우저가 다시 그려(EXIF 제거·최대 1600px)
 *   이 컴퓨터 브라우저의 IndexedDB에만 저장한다. 서버로 보내지 않는다.
 * - 같은 브라우저의 공개 화면 창(/display)은 같은 출처라 IndexedDB를 읽어 표시한다. BroadcastChannel로 새로 불러온 것을 알린다.
 * - `https://…` 또는 `/…` 주소는 그대로 쓴다 (나중에 승인된 호스팅으로 바꿀 때 설정 값만 바꾸면 된다).
 *
 * 한계: 다른 기기에서 연 공개 화면에는 로컬 사진이 없다 → 「사진 준비 중」 대체 표시.
 */
import { useEffect, useState } from 'react';

const DB_NAME = 'somang-stage3-photos';
const STORE = 'photos';
const CHANNEL = 'somang-stage3-photos';
export const LOCAL_PREFIX = 'local:';
/** 로컬 사진 키: 영문·숫자·-·_ 만 (파일명에서 확장자를 뺀 것) */
const KEY_RE = /^[a-z0-9][a-z0-9_-]{0,40}$/i;
export const MAX_EDGE = 1600;

export type PhotoRefKind = { kind: 'local'; key: string } | { kind: 'url'; url: string } | { kind: 'invalid' };

/** 설정의 사진 주소 분류 (순수 함수) */
export function classifyPhotoRef(ref: string | null | undefined): PhotoRefKind {
  if (!ref) return { kind: 'invalid' };
  if (ref.startsWith(LOCAL_PREFIX)) {
    const key = ref.slice(LOCAL_PREFIX.length);
    return KEY_RE.test(key) ? { kind: 'local', key } : { kind: 'invalid' };
  }
  if (/^https:\/\//.test(ref) || (ref.startsWith('/') && !ref.startsWith('//'))) return { kind: 'url', url: ref };
  return { kind: 'invalid' };
}

/** 파일명 → 로컬 키 ('p1.jpg' → 'p1'). 허용되지 않는 이름이면 null */
export function keyFromFileName(name: string): string | null {
  const base = name.replace(/\.[^.]+$/, '');
  return KEY_RE.test(base) ? base.toLowerCase() : null;
}

// ───────────────────────── IndexedDB ─────────────────────────

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('이 브라우저는 IndexedDB를 지원하지 않습니다.')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const loadLocalPhoto = (key: string) => withStore<Blob | undefined>('readonly', (s) => s.get(key) as IDBRequest<Blob | undefined>).catch(() => undefined);
export const listLocalPhotoKeys = () => withStore<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String)).catch(() => [] as string[]);

function notify() {
  try { const c = new BroadcastChannel(CHANNEL); c.postMessage('changed'); c.close(); } catch { /* 미지원 브라우저: 새로고침하면 반영 */ }
}

/** 이미지를 다시 그려 EXIF(촬영일·기기·위치 등)를 없애고 긴 변을 maxEdge 이하로 줄인 JPEG */
export async function sanitizeImage(file: Blob, maxEdge = MAX_EDGE): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지 변환 실패'))), 'image/jpeg', 0.88));
}

/**
 * 운영자가 고른 파일을 필요한 키에 맞춰 저장한다. 필요한 키가 아닌 파일명은 건너뛴다
 * (예: 원본 winter.jpeg를 고르면 거부 — 공개 화면에 계절이 드러나는 파일명을 쓰지 않음).
 */
export async function importLocalPhotos(files: File[], allowedKeys: string[]): Promise<{ saved: string[]; skipped: string[] }> {
  const saved: string[] = [];
  const skipped: string[] = [];
  for (const f of files) {
    const key = keyFromFileName(f.name);
    if (!key || !allowedKeys.includes(key)) { skipped.push(f.name); continue; }
    const blob = await sanitizeImage(f);
    await withStore('readwrite', (s) => s.put(blob, key));
    saved.push(key);
  }
  if (saved.length > 0) notify();
  return { saved, skipped };
}

/** 이 컴퓨터에 저장된 Stage 3 사진 모두 지우기 (행사 후 정리용) */
export async function clearLocalPhotos(): Promise<void> {
  await withStore('readwrite', (s) => s.clear());
  notify();
}

/** 저장 상태가 바뀌면 호출 (같은 브라우저의 다른 창 포함) */
export function onLocalPhotosChanged(fn: () => void): () => void {
  try {
    const c = new BroadcastChannel(CHANNEL);
    c.onmessage = () => fn();
    return () => c.close();
  } catch {
    return () => undefined;
  }
}

/**
 * 사진 주소 → <img src>에 쓸 값. local: 이면 IndexedDB의 사진을 blob URL로, 없으면 null(대체 표시).
 * 같은 브라우저의 다른 창에서 불러오면 자동으로 다시 읽는다.
 */
export function usePhotoSrc(ref: string | null): string | null {
  const parsed = classifyPhotoRef(ref);
  const localKey = parsed.kind === 'local' ? parsed.key : null;
  const [src, setSrc] = useState<string | null>(parsed.kind === 'url' ? parsed.url : null);
  const [version, setVersion] = useState(0);
  useEffect(() => (localKey ? onLocalPhotosChanged(() => setVersion((v) => v + 1)) : undefined), [localKey]);
  useEffect(() => {
    if (parsed.kind === 'url') { setSrc(parsed.url); return undefined; }
    if (!localKey) { setSrc(null); return undefined; }
    let url: string | null = null;
    let cancelled = false;
    void loadLocalPhoto(localKey).then((blob) => {
      if (cancelled) return;
      url = blob ? URL.createObjectURL(blob) : null;
      setSrc(url);
    });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [ref, localKey, version]); // eslint-disable-line react-hooks/exhaustive-deps
  return src;
}

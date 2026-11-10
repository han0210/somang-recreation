/** 사진 로컬 전달: 주소 분류·파일명 키 (순수 함수). IndexedDB 저장·표시는 브라우저 점검으로 확인 */
import { describe, expect, it } from 'vitest';
import { classifyPhotoRef, keyFromFileName } from './localPhotos';

describe('사진 주소 분류', () => {
  it('local:키 / https / 사이트 경로만 허용', () => {
    expect(classifyPhotoRef('local:p1')).toEqual({ kind: 'local', key: 'p1' });
    expect(classifyPhotoRef('https://example.com/a.jpg')).toEqual({ kind: 'url', url: 'https://example.com/a.jpg' });
    expect(classifyPhotoRef('/assets/a.png')).toEqual({ kind: 'url', url: '/assets/a.png' });
    for (const bad of [null, '', 'http://x/a.jpg', '//evil/a.jpg', 'javascript:alert(1)', 'local:', 'local:../x', 'file:///a.jpg']) {
      expect(classifyPhotoRef(bad).kind).toBe('invalid');
    }
  });
  it('파일명 → 키 (확장자 제거, 소문자), 이상한 이름은 거부', () => {
    expect(keyFromFileName('p1.jpg')).toBe('p1');
    expect(keyFromFileName('P2.JPEG')).toBe('p2');
    expect(keyFromFileName('../x.jpg')).toBeNull();
    expect(keyFromFileName('사진.jpg')).toBeNull();
  });
});

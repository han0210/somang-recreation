/** QR 생성 확인: 승인된 qrcode 라이브러리가 탑승 주소로 SVG를 만든다 */
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { joinUrlFor } from './joinUrl';

describe('탑승 QR', () => {
  it('공개 화면 주소에서 만든 /join/ 주소로 SVG QR 코드를 생성한다', async () => {
    const url = joinUrlFor('https://somang.example/display/?session=e0692227-7ebc-4b41-a9be-ec8f4b61b463');
    const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 1 });
    expect(svg).toMatch(/^<svg[^>]*viewBox="0 0 \d+ \d+"/);
    expect(svg).toContain('<path');
    expect(svg).not.toContain(url); // 주소가 텍스트로 들어가지 않음
    const segments = QRCode.create(url, { errorCorrectionLevel: 'M' });
    expect(segments.version).toBeLessThanOrEqual(6); // 프로젝터에서 읽기 쉬운 크기
  });
});

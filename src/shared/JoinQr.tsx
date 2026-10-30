/**
 * 공개 화면 로비의 탑승 QR 코드. 같은 사이트의 /join/ 주소를 브라우저에서 SVG로 직접 그린다
 * (qrcode 라이브러리, 외부 서비스 호출 없음). 기존 QR 자리(.qr-placeholder) 크기를 그대로 쓴다.
 */
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { joinUrlFor } from './joinUrl';

export function JoinQr() {
  const url = useMemo(() => joinUrlFor(window.location.href), []);
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#000000', light: '#ffffff' } })
      .then((s) => { if (alive) setSvg(s); }, () => { if (alive) setSvg(null); });
    return () => { alive = false; };
  }, [url]);

  return (
    <div className="qr-placeholder qr-code" role="img" aria-label={`탑승 QR 코드: ${url}`}>
      {/* qrcode가 만든 SVG (주소는 QR 모듈로만 들어가며 텍스트로 삽입되지 않음) */}
      {svg ? <span dangerouslySetInnerHTML={{ __html: svg }} /> : 'QR'}
    </div>
  );
}

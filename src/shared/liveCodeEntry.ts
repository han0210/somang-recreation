/**
 * ROOM 3 코드 입력 실시간 표시 (2026-11-14 사용자 결정) — 운영자가 누르는 숫자를 같은 노트북·같은 브라우저의 공개 화면에 보여 준다.
 *
 * 왜 서버를 거치지 않나: 입력 중 숫자는 게임 상태가 아니다 (인증 판정은 지금처럼 「확인」 때 서버가 한다).
 * Stage 3 사진(localPhotos)과 같은 방식으로 BroadcastChannel만 쓴다 → 서버 배포 불필요, 다른 기기의 공개 화면에는 보이지 않는다.
 * 보내는 것은 운영자가 친 숫자뿐이다 (정답·검증 정보 없음).
 */
import { useEffect, useState } from 'react';

const CHANNEL = 'somang-room3-entry';

export interface LiveEntry { circuit: string; digits: string }

/** 운영자 화면: 지금 입력 중인 숫자 알리기 (지원하지 않는 브라우저는 조용히 넘어감) */
export function publishLiveEntry(entry: LiveEntry): void {
  try { const c = new BroadcastChannel(CHANNEL); c.postMessage(entry); c.close(); } catch { /* 미지원 */ }
}

/** 공개 화면: 이 회로에 지금 입력 중인 숫자 (없으면 ''). 회로가 바뀌면 비운다 */
export function useLiveEntry(circuit: string | null): string {
  const [entry, setEntry] = useState<LiveEntry | null>(null);
  useEffect(() => {
    setEntry(null);
    if (!circuit) return undefined;
    try {
      const c = new BroadcastChannel(CHANNEL);
      c.onmessage = (e: MessageEvent<LiveEntry>) => {
        const d = e.data;
        if (d && typeof d.circuit === 'string' && typeof d.digits === 'string' && /^[0-9]{0,8}$/.test(d.digits)) setEntry(d);
      };
      return () => c.close();
    } catch {
      return undefined;
    }
  }, [circuit]);
  return entry && entry.circuit === circuit ? entry.digits : '';
}

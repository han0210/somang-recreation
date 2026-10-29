import type { PublicView } from '../game/publicView';

/**
 * 공개 화면 장면을 다시 만들어야 하는지 판단하는 명단 키.
 * BusScene은 처음 받은 명단으로 승객 스프라이트를 만들기 때문에, 운영자 연결 전(빈 명단)에 열린
 * 공개 화면은 명단이 도착하면 장면을 새로 만들어야 한다. 진행 상태가 바뀌어도 키는 그대로다.
 */
export function rosterKey(view: PublicView): string {
  return view.participants.map((p) => `${p.id}@${p.seat}`).join(',');
}

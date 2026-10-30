/**
 * 공개 화면 주소 → 참가자 탑승 페이지 주소 (QR 코드 내용).
 * 같은 사이트의 /join/ 페이지이며, 공개 화면에 ?session=이 있으면 그 세션만 넘긴다.
 */
export function joinUrlFor(displayHref: string): string {
  const here = new URL(displayHref);
  const url = new URL('../join/', here.pathname.endsWith('/') ? here : new URL(`${here.pathname}/`, here));
  const session = here.searchParams.get('session');
  if (session) url.searchParams.set('session', session);
  return url.toString();
}

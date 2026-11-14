# 최현근 (choi-hyun-geun) 걷기 애니메이션

## v01 (2026-11-14) · 테스트 파생본 (승인 아트 아님)

- 원본: `approved/최현근.png` (ROSTER person-004 v03 승인본 = `drafts/person-004-navy-suit-sky-blue-shirt-no-tie-brown-loafers-v03.png`, SHA-256 `5b4cd647…`) — 바꾸지 않음
- 검토 중인 피부톤 v04 초안(`drafts/person-004-choi-hyun-geun-skin-tone-baek-chang-dae-v04.png`)은 승인 전이라 쓰지 않음
- 등록 원본: `pipeline/sources/choi-hyun-geun/choi-hyun-geun-source-v01.png` (같은 바이트)
- 128 후보: `pipeline/candidates/choi-hyun-geun/v01/choi-hyun-geun-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2, 64색, SHA-256 `f923b60f…`)
- 걷기 시트: `choi-hyun-geun-walk-v01-128x128x6.png` (SHA-256 `3393b7ee…`) — `choi-hyun-geun-walk-v01-generator.py` (공통 생성기; 다리 시작 102 · 나누는 x 64 · 보폭 ±4 · 든 발 아래 8줄)
- 런타임 테스트 복사본(같은 바이트): `public/assets/characters/test/choi-hyun-geun-walk-v01-128x128x6.png`, 대체 그림 `…/choi-hyun-geun-idle-b128avg-v01-128x128.png` (= 후보, 원래 왼쪽 → idleFacing 'left')
- 검사: 발 줄 6프레임 모두 125, 머리 위 10/11(흔들림 1px), 64색 모두 후보 팔레트 안, 알파 0/255, 2–5 서로 다름, 0≠1, 0프레임 = 후보 거울 복사.
- 내부 탈락 1차: `evidence/TEST-REJECTED-internal-walk-v01-attempt1-lower-iris-left.png` (깜빡임 때 한쪽 눈 아랫줄 어두운 픽셀 남음)
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

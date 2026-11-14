# nam-won-bin (남원빈) 걷기 시트

## v01 (2026-11-14)

- 승인 원본: `../../approved/남원빈.png` (SHA-256 `1ea865d0…`) — ROSTER에는 남원빈 이름이 없고, `drafts/person-025-gray-coat-black-dress-black-flats-v01.png` (person-025 v01, 2026-11-13 APPROVED)와 같은 바이트. 수정하지 않음.
- 등록 원본: `../../pipeline/sources/nam-won-bin/nam-won-bin-source-v01.png` (같은 바이트, 읽기 전용)
- 128 후보: `../../pipeline/candidates/nam-won-bin/v01/nam-won-bin-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2 (경고: 정수배 격자 없음·그라데이션 70.8% — 기존 캐스트 후보와 같은 유형)
- 걷기 시트: `nam-won-bin-walk-v01-128x128x6.png` (768×128, 오른쪽 기준, SHA-256 `6417d8b0…`) — `nam-won-bin-walk-v01-generator.py` (공통 `scripts/pipeline/walk_sheet.py`; 다리 시작 줄 120 = 긴 원피스 단 아래, 나누는 x 65, 보폭 ±2, 든 발 5줄)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/nam-won-bin-walk-v01-128x128x6.png`, 대체 그림 `…/nam-won-bin-idle-b128avg-v01-128x128.png` (원래 왼쪽)
- 프레임: 0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦) — 앞으로 걷기
- 검사: 발 줄 6프레임 모두 125, 높이 116, 흔들림 1px, 64색·후보 팔레트 밖 색 0, 알파 0/255, 가장자리 투명, 2–5 서로 다름, 0≠1, 앞으로 걷기 검사 통과.
- 원피스가 발목까지 내려와 보이는 다리 구간이 6줄뿐이라 걸음 움직임은 플랫 슈즈에서만 보인다.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음. 리허설 서버 캐스트(`src/data/approvedCast.ts`)에 적용.

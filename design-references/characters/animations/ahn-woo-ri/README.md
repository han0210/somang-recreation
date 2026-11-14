# ahn-woo-ri (안우리) 걷기 시트 — 테스트 파생본 (사용자 승인 전)

## v01 (2026-11-13)

- 승인 원본: `../../approved/안우리.png` (SHA-256 `3f469594…`, ROSTER: person-014 v03) — 수정하지 않음.
- 등록 원본: `../../pipeline/sources/ahn-woo-ri/ahn-woo-ri-source-v01.png` (같은 바이트)
- 128 후보: `../../pipeline/candidates/ahn-woo-ri/v01/ahn-woo-ri-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2
- 걷기 시트: `ahn-woo-ri-walk-v01-128x128x6.png` (768×128, 오른쪽 기준) — `ahn-woo-ri-walk-v01-generator.py` (공통 규칙 `scripts/pipeline/walk_sheet.py`, 이 사람 값은 생성 스크립트에 기록)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/ahn-woo-ri-walk-v01-128x128x6.png`, 대체 그림 `…/ahn-woo-ri-idle-b128avg-v01-128x128.png` (원래 왼쪽)
- 프레임: 0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦) — 앞으로 걷기(문워크 아님)
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 색은 모두 후보 팔레트 안(64색 이하), 2–5 서로 다름, 0≠1, 앞으로 걷기 자동 검사 통과.
- 시각 테스트: 9명 묶음 로비 화면 (`../ban-ye-seon/evidence/TEST-nine-*`, 테스트 파생본).
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

## v02 (2026-11-14) — 검정 오픈 가디건 승인본 기준

- 승인 원본: `../../approved/안우리-v01.png` (SHA-256 `bb292b21…`, ROSTER: person-014 v07 — ROSTER 표기 경로는 `approved/안우리-검정가디건-v01.png`이지만 실제 파일 이름은 `안우리-v01.png`, 해시 일치) — 수정하지 않음.
- 등록 원본: `../../pipeline/sources/ahn-woo-ri/ahn-woo-ri-source-v02.png` (같은 바이트, 읽기 전용)
- 128 후보: `../../pipeline/candidates/ahn-woo-ri/v02/ahn-woo-ri-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2 (경고: 정수배 격자 없음·그라데이션 70.8% — 기존 캐스트 후보와 같은 유형)
- 걷기 시트: `ahn-woo-ri-walk-v02-128x128x6.png` (768×128, 오른쪽 기준, SHA-256 `cb6095a3…`) — `ahn-woo-ri-walk-v02-generator.py` (공통 `scripts/pipeline/walk_sheet.py`; 다리 시작 줄 115 = 주름 치마 단 아래, 나누는 x 64, 보폭 ±2, 든 발 6줄)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/ahn-woo-ri-walk-v02-128x128x6.png`, 대체 그림 `…/ahn-woo-ri-idle-b128avg-v02-128x128.png` (원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 높이 116, 흔들림 1px, 64색·후보 팔레트 밖 색 0, 알파 0/255, 가장자리 투명, 2–5 서로 다름, 0≠1, 앞으로 걷기 검사 통과.
- v01(회색 가디건·청바지)은 승인본으로 보존만.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음. 리허설 서버 캐스트(`src/data/approvedCast.ts`)에 적용.

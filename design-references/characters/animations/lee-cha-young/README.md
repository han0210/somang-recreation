# lee-cha-young (이차영) 걷기 시트 — 테스트 파생본 (사용자 승인 전)

## v01 (2026-11-13)

- 승인 원본: `../../approved/이차영.png` (SHA-256 `b2c1c649…`, ROSTER: person-017 v02) — 수정하지 않음.
- 등록 원본: `../../pipeline/sources/lee-cha-young/lee-cha-young-source-v01.png` (같은 바이트)
- 128 후보: `../../pipeline/candidates/lee-cha-young/v01/lee-cha-young-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2
- 걷기 시트: `lee-cha-young-walk-v01-128x128x6.png` (768×128, 오른쪽 기준) — `lee-cha-young-walk-v01-generator.py` (공통 규칙 `scripts/pipeline/walk_sheet.py`, 이 사람 값은 생성 스크립트에 기록)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/lee-cha-young-walk-v01-128x128x6.png`, 대체 그림 `…/lee-cha-young-idle-b128avg-v01-128x128.png` (원래 왼쪽)
- 프레임: 0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦) — 앞으로 걷기(문워크 아님)
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 색은 모두 후보 팔레트 안(64색 이하), 2–5 서로 다름, 0≠1, 앞으로 걷기 자동 검사 통과.
- 시각 테스트: 9명 묶음 로비 화면 (`../ban-ye-seon/evidence/TEST-nine-*`, 테스트 파생본).
- 상태: 보존만 (v02로 대체, APPROVED 아님).

## v02 (2026-11-13) — 발끝 방향 수정본 기준 · 테스트 파생본 (사용자 승인 전)

- 승인 원본: `../../approved/이차영-v03.png` (SHA-256 `44ad04e5…`, ROSTER 2026-11-13 person-017 발끝 방향 v03 승인) — 수정하지 않음. 이전 `approved/이차영.png`는 보존.
- 등록 원본: `../../pipeline/sources/lee-cha-young/lee-cha-young-source-v02.png` (같은 바이트)
- 128 후보: `../../pipeline/candidates/lee-cha-young/v02/lee-cha-young-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2)
  — 64색 팔레트를 다시 고르므로 발 말고도 일부 색이 v01 후보와 미세하게 다르다 (같은 설정·같은 원본 규칙, 그림 모양은 같음).
- 걷기 시트: `lee-cha-young-walk-v02-128x128x6.png` — `lee-cha-young-walk-v02-generator.py` (v01과 같은 값: 다리 시작 101, 나누는 x 65, 보폭 ±4, 눈 위치 같음)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/lee-cha-young-walk-v02-128x128x6.png`, 대체 그림 `…/lee-cha-young-idle-b128avg-v02-128x128.png`
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 64색 모두 후보 팔레트 안, 2–5 서로 다름, 0≠1, 앞으로 걷기 자동 검사 통과.
- 결과: 두 신발 앞코가 진행 방향(오른쪽 기준 시트에서 오른쪽)을 향해 게다리처럼 보이지 않음. v01은 보존만.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

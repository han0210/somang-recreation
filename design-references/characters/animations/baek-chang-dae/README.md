# baek-chang-dae (백창대) 걷기 시트 — 테스트 파생본 (사용자 승인 전)

## v01 (2026-11-13)

- 승인 원본: `../../approved/백창대.png` (SHA-256 `42f07eaa…`, ROSTER: person-007 v05) — 수정하지 않음.
- 등록 원본: `../../pipeline/sources/baek-chang-dae/baek-chang-dae-source-v01.png` (같은 바이트)
- 128 후보: `../../pipeline/candidates/baek-chang-dae/v01/baek-chang-dae-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2
- 걷기 시트: `baek-chang-dae-walk-v01-128x128x6.png` (768×128, 오른쪽 기준) — `baek-chang-dae-walk-v01-generator.py` (공통 규칙 `scripts/pipeline/walk_sheet.py`, 이 사람 값은 생성 스크립트에 기록)
- 테스트 복사본(같은 바이트): `public/assets/characters/test/baek-chang-dae-walk-v01-128x128x6.png`, 대체 그림 `…/baek-chang-dae-idle-b128avg-v01-128x128.png` (원래 왼쪽)
- 프레임: 0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦) — 앞으로 걷기(문워크 아님)
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 색은 모두 후보 팔레트 안(64색 이하), 2–5 서로 다름, 0≠1, 앞으로 걷기 자동 검사 통과.
- 시각 테스트: 9명 묶음 로비 화면 (`../ban-ye-seon/evidence/TEST-nine-*`, 테스트 파생본).
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

---

## v02 (2026-11-14) — 발 정렬 승인본 기준 · 테스트 파생본 (승인 아트 아님) · 현재 런타임 사용본

- 원본: `approved/백창대-v01.png` (ROSTER 발 정렬 승인, SHA-256 `0e9a243c…`) — 바꾸지 않음. 두 신발이 진행 방향으로 나란해 게다리 걸음이 없어짐.
- 등록 원본: `pipeline/sources/baek-chang-dae/baek-chang-dae-source-v02.png` (같은 바이트)
- 128 후보: `pipeline/candidates/baek-chang-dae/v02/baek-chang-dae-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2, SHA-256 `2be6ef7f…`)
- 걷기 시트: `baek-chang-dae-walk-v02-128x128x6.png` (SHA-256 `ec47f9f1…`) — `baek-chang-dae-walk-v02-generator.py` (공통 생성기, 다리 시작 101 · 나누는 x 64 · 보폭 ±4 · 눈 위치 v01과 같음)
- 런타임 복사본(같은 바이트): `public/assets/characters/test/baek-chang-dae-walk-v02-128x128x6.png`, 대체 그림 `…/baek-chang-dae-idle-b128avg-v02-128x128.png` (= 후보, 원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 머리 위 10/11(흔들림 1px), 색 모두 후보 팔레트 안, 알파 0/255, 2–5 서로 다름, 0≠1, 0프레임 = 후보 거울 복사.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — v02 시트와 128 후보(v02). v01(2026-11-14 승인)은 보존만. 원본 승인 그림은 바꾸지 않음.

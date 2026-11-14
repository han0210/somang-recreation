# kim-ui-jong (김의종) 걷기 시트 — 승인 (2026-11-12)

## v01 (2026-11-12)

- 승인 원본: `../../approved/김의종.png` (SHA-256 `86e63a2a…` = ROSTER person-006 v04, 아이보리 반팔 헨리·라이트 그레이베이지 와이드 바지·회백 운동화) — 수정하지 않음.
- 등록 원본: `../../pipeline/sources/kim-ui-jong/kim-ui-jong-source-v01.png` (같은 바이트, register-source.mjs)
- 128 후보 (새로 만듦): `../../pipeline/candidates/kim-ui-jong/v01/kim-ui-jong-B128-p64avg-logical-128.png` — 캐스트 공통 승인 설정 cast-b128-p64-avg-v2
- 걷기 시트: `kim-ui-jong-walk-v01-128x128x6.png` (768×128, 128×128 × 6, 투명, 오른쪽 기준) — `kim-ui-jong-walk-v01-generator.py`
- 런타임 테스트 복사본(같은 바이트): `public/assets/characters/test/kim-ui-jong-walk-v01-128x128x6.png`,
  대체 그림 `public/assets/characters/test/kim-ui-jong-idle-b128avg-v01-128x128.png` (= 128 후보, 원래 왼쪽 → idleFacing 'left')
- 프레임: 0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦)
- 만든 방법: 후보를 가로 거울 복사로 오른쪽 기준으로 맞춘 뒤, 와이드 바지 다리(101줄 아래)만 엉덩이 0 → 발끝 ±4px로 비스듬히 옮김. 지나가는 자세에서 뒤에 있던 다리의 아래 10줄을 2줄 듦 (문워크 아님). 디딤 프레임은 다리 위 전체를 1px 내림.
  깜빡임은 윗눈꺼풀 아래 눈 칸만 피부색으로 덮어 감은 눈 선(두 눈 높이가 달라 눈마다 따로). 얼굴·머리·옷·비율은 다시 그리지 않음, 새 색 없음.
- 검사: 6프레임 발 줄 모두 125, 흔들림 1px, 64색 모두 후보 팔레트 안, 2–5 서로 다름, 0≠1, 앞으로 걷기 자동 검사 통과.
- 시각 테스트: `#/head?cast=1` (6명 중 5명이 2초 → · 멈춤 · 2초 ← · 멈춤). 증거는 `evidence/` (TEST- 접두사).
- **상태: APPROVED (2026-11-12 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

---

## v02 (2026-11-14) — 발 정렬 승인본 기준 · 테스트 파생본 (승인 아트 아님) · 현재 런타임 사용본

- 원본: `approved/김의종-v01.png` (ROSTER 발 정렬 승인, SHA-256 `a40f6d4b…`) — 바꾸지 않음. 두 신발이 화면 왼쪽(진행 방향)을 보고 나란해 게다리 걸음이 없어짐.
- 등록 원본: `pipeline/sources/kim-ui-jong/kim-ui-jong-source-v02.png` (같은 바이트)
- 128 후보: `pipeline/candidates/kim-ui-jong/v02/kim-ui-jong-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2, 64색, SHA-256 `9767435a…`)
- 걷기 시트: `kim-ui-jong-walk-v02-128x128x6.png` (SHA-256 `68873bf7…`) — `kim-ui-jong-walk-v02-generator.py` (공통 생성기 `scripts/pipeline/walk_sheet.py`)
- 깜빡임은 두 눈 칸만 볼 피부색으로 덮고 감은 눈 선(새 색 없음).
- 런타임 복사본(같은 바이트): `public/assets/characters/test/kim-ui-jong-walk-v02-128x128x6.png`, 대체 그림 `…/kim-ui-jong-idle-b128avg-v02-128x128.png` (= 후보, 원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 머리 위 10/11(흔들림 1px), 64색 모두 후보 팔레트 안, 알파 0/255, 2–5 서로 다름, 0프레임 = 후보 거울 복사.
- 리허설 서버(`src/data/approvedCast.ts`, `public/assets/characters/cast/`)는 아직 v01 그대로.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — v02 시트와 128 후보(v02). v01(2026-11-12 승인)은 보존만. 원본 승인 그림은 바꾸지 않음.

# lee-hye-jin (이혜진, person-012) 걷기 시트 — 테스트 파생본 (승인 아트 아님)

- 승인 원본: `../../approved/이혜진-v13.png` (ROSTER person-012 최종 승인본, 2026-11-09 v13, SHA-256 eb2af248…5d13). 수정하지 않음.
  (v08 `approved/이혜진.png`도 승인본이지만 ROSTER의 Final Asset이 v13이므로 v13 사용)
- 등록 원본: `../../pipeline/sources/lee-hye-jin/lee-hye-jin-source-v01.png` (같은 바이트 복사, register-source.mjs)
- 128 후보 (2026-11-10 새로 만듦): `../../pipeline/candidates/lee-hye-jin/v01/lee-hye-jin-B128-p40-logical-128.png`
  — 동결 프리셋 cast-b128-p40-v1 (128×128, 38색, 발 줄 125, 높이 116), process-candidate.mjs
- 걷기 시트: `lee-hye-jin-walk-v01-128x128x6.png` (768×128, 128×128 × 6, 투명, 오른쪽 기준) — `lee-hye-jin-walk-v01-generator.py`
- 런타임 테스트 복사본(같은 바이트): `public/assets/characters/test/lee-hye-jin-walk-v01-128x128x6.png`,
  대체 그림 `public/assets/characters/test/lee-hye-jin-idle-b128-v01-128x128.png` (= 128 후보와 같은 바이트)
- 프레임: 0 대기 · 1 깜빡임 · 2 왼발 디딤 · 3 지나가는 자세(오른발 듦) · 4 오른발 디딤 · 5 지나가는 자세(왼발 듦)
- 만든 방법: 긴 원피스라 다리가 보이지 않아 원피스 아래 신발(118–125줄)만 좌우 ±2px 옮기고 지나가는 자세에서 한 발을 2줄 듦.
  디딤 프레임은 발 위 전체를 1px 내림. 깜빡임은 눈 41–43줄만 같은 피부색으로 덮음(40줄 윗눈꺼풀 유지).
  얼굴·머리·옷·비율은 다시 그리지 않음, 새 색 없음, 늘이기·기울이기·회전 없음.
- 검사: 6프레임 발 줄 모두 125, 위아래 흔들림 1px, 가장자리 1px 투명, 2–5 서로 다름, 0과 1 구별.
- 시각 테스트: 개발 서버 `#/head?cast=1` (로비 테스트 출연자, 이혜진 2초 오른쪽 → 멈춤 → 2초 왼쪽 → 멈춤). 증거는 `evidence/` (TEST- 접두사).
- 상태: 사용자 검토 전 (REVIEW 아님 · APPROVED 아님).

---

## v02 (2026-11-12) — 새로 저장된 승인본 기준 다시 만듦 · 테스트 파생본 (승인 아트 아님)

- 승인 원본: `../../approved/이혜진.png` (2026-11-11 저장, 1174×1339 RGBA, SHA-256 `5e942cca…2a22f`) — 수정하지 않음.
  이 바이트는 ROSTER에 APPROVED로 기록된 person-022 v02(`drafts/person-022-ivory-coat-black-long-dress-v02.png`)와 같다.
  ROSTER의 person-012 행(`approved/이혜진-v13.png`)은 아직 갱신되지 않았고, 그 파일은 현재 approved/에 없다.
- 128 후보 (새로 만들지 않고 재사용): `../../pipeline/candidates/person-022/v02/person-022-B128-p40-logical-128.png`
  — 같은 원본(`pipeline/sources/person-022/person-022-source-v02.png`)을 동결 프리셋 cast-b128-p40-v1로 처리 (40색, 발 줄 125, 높이 116)
- 걷기 시트: `lee-hye-jin-walk-v02-128x128x6.png` (SHA-256 `4026349c…0086`) — `lee-hye-jin-walk-v02-generator.py`
- 런타임 테스트 복사본(같은 바이트): `public/assets/characters/test/lee-hye-jin-walk-v02-128x128x6.png`,
  대체 그림 `public/assets/characters/test/lee-hye-jin-idle-b128-v02-128x128.png` (= 128 후보와 같은 바이트, 원래 왼쪽을 봄 → idleFacing 'left')
- 후보는 왼쪽을 봄 → 6프레임 모두 가로로만 거울 복사해 오른쪽 기준 시트로 저장. 왼쪽 이동은 실행 중 같은 프레임 반전 = 원래 그림 방향.
- 처리: 긴 코트·원피스 아래 발목·신발(120–125줄)만 ±2px 이동, 지나가는 자세에서 한 발 2줄 듦, 디딤 프레임 상체 1px 내림.
  깜빡임은 두 눈의 눈동자·흰자 42픽셀만 바꿈(피부 #fccfb1, 눈꺼풀 줄 흰자 2px는 #fccfb1 대신 눈꺼풀 색 #110e0e). 새 색 없음.
- 검사: 6프레임 발 줄 모두 125, 머리 위 줄 10/11 (흔들림 1px), 가장자리 투명, 2–5 서로 다름, 0≠1, 색 40개 모두 후보 팔레트 안.
- 내부 탈락 시도(보존, 사용 안 함): `evidence/TEST-REJECTED-internal-walk-v02-attempt1-*.png`(깜빡임 때 흰자 남음),
  `evidence/TEST-REJECTED-internal-walk-v02-attempt2-*.png`(눈꺼풀 선이 끊김).
- 시각 테스트 증거: `evidence/TEST-lee-walk-v02-*` (TEST- 접두사, 승인 아트 아님).
- 상태: 사용자 검토 전 (REVIEW 아님 · APPROVED 아님). v01은 보존만 하고 런타임에서 쓰지 않음.

---

## v03 (2026-11-12) — 문워크 수정 + 도트 강도 완화 · 테스트 파생본 (승인 아트 아님) · 현재 런타임 사용본

- 사용자 피드백: ① 발 모션이 뒤로 걷는 것(문워크)처럼 보임 ② 게임 화면에서 도트 강도가 너무 강함.
- ① 원인: v01·v02는 지나가는 자세에서 "방금 앞에 디딘 발"을 들어, 든 발이 뒤로 미끄러졌다. v03은 "뒤에 있던 발"을 든다
  (2 B앞 디딤 → 3 A 듦 → 4 A앞 디딤 → 5 B 듦). 자동 테스트(walkSprites.test.ts 'forwardStep')가 v02에서는 실패, v03에서는 통과.
- ② 새 캐스트 설정 `pipeline/presets/cast-b128-p64-avg-v2.json` (사용자 선택 C: 면적평균 샘플링·64색, 128×128·발 줄 125·높이 116 유지).
  v1 설정은 그대로 보존. 비교안: `evidence/TEST-lee-quality-compare-A-to-E.png`.
- 등록 원본: `pipeline/sources/lee-hye-jin/lee-hye-jin-source-v02.png` (= approved/이혜진.png 같은 바이트, 5e942cca…)
- 128 후보: `pipeline/candidates/lee-hye-jin/v02/lee-hye-jin-B128-p64avg-logical-128.png` (64색, SHA-256 23841dd9…)
- 걷기 시트: `lee-hye-jin-walk-v03-128x128x6.png` (SHA-256 695e208d…) — `lee-hye-jin-walk-v03-generator.py`
- 런타임 복사본(같은 바이트): `public/assets/characters/test/lee-hye-jin-walk-v03-128x128x6.png`,
  대체 그림 `public/assets/characters/test/lee-hye-jin-idle-b128avg-v03-128x128.png` (= 후보와 같은 바이트, 원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 64색 모두 후보 팔레트 안, 2–5 서로 다름, 0≠1.
- 내부 탈락: `evidence/TEST-REJECTED-internal-walk-v03-attempt1-eye-white-left.png` (깜빡임 때 흰자 1px 남음)
- **상태: APPROVED (2026-11-12 사용자 명시 승인)** — 이 시트와 128 후보, 설정 cast-b128-p64-avg-v2. 이전 버전은 보존만(미승인). 원본 승인 그림은 바꾸지 않음.

---

## v04 (2026-11-14) — 핑크 트위드 승인본 기준 · 테스트 파생본 (승인 아트 아님) · 현재 런타임 사용본

- 원본: `approved/이혜진-핑크트위드-v01.png` (ROSTER 2026-11-13 승인, 1060×1484 캔버스 예외, SHA-256 `d6457bde…`) — 바꾸지 않음
- 등록 원본: `pipeline/sources/lee-hye-jin/lee-hye-jin-source-v03.png` (같은 바이트)
- 128 후보: `pipeline/candidates/lee-hye-jin/v03/lee-hye-jin-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2, 64색, SHA-256 `03608b07…`)
- 걷기 시트: `lee-hye-jin-walk-v04-128x128x6.png` (SHA-256 `084eadbe…`) — `lee-hye-jin-walk-v04-generator.py`
  (공통 생성기 `scripts/pipeline/walk_sheet.py`: 치마 단 아래 다리(107줄~)만 비스듬히 ±3px, 뒤에 있던 발을 7줄(구두) 듦 = 앞으로 걷기)
- 런타임 복사본(같은 바이트): `public/assets/characters/test/lee-hye-jin-walk-v04-128x128x6.png`,
  대체 그림 `public/assets/characters/test/lee-hye-jin-idle-b128avg-v04-128x128.png` (= 후보, 원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 머리 위 10/11(흔들림 1px), 64색 모두 후보 팔레트 안, 알파 0/255, 2–5 서로 다름, 0≠1, 0프레임 = 후보 거울 복사.
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — v04 시트와 128 후보(v03). v03(아이보리 코트, 승인)은 보존만. 원본 승인 그림은 바꾸지 않음.

# 류수정 (ryu-su-jeong) 걷기 애니메이션

## v01 (2026-11-14) · 테스트 파생본 (승인 아트 아님)

- 원본: `approved/류수정.png` (ROSTER person-027 APPROVED (VISUAL) / TECHNICAL HOLD, SHA-256 `5e4eaed5…`) — 바꾸지 않음
- 등록 원본: `pipeline/sources/ryu-su-jeong/ryu-su-jeong-source-v01.png` (같은 바이트)
- 128 후보: `pipeline/candidates/ryu-su-jeong/v01/ryu-su-jeong-B128-p64avg-logical-128.png` (cast-b128-p64-avg-v2, 64색, SHA-256 `72875f2b…`)
- 걷기 시트: `ryu-su-jeong-walk-v01-128x128x6.png` (SHA-256 `355377f2…`) — `ryu-su-jeong-walk-v01-generator.py` (공통 생성기 `scripts/pipeline/walk_sheet.py`; 다리 시작 109 · 나누는 x 65(붙은 부츠 줄 119부터 67, 공통 생성기에 선택 값 split_rows 추가 — 다른 시트 19개는 다시 만들어도 같은 바이트) · 보폭 ±3 · 든 발 아래 7줄)
- 런타임 테스트 복사본(같은 바이트): `public/assets/characters/test/ryu-su-jeong-walk-v01-128x128x6.png`, 대체 그림 `…/ryu-su-jeong-idle-b128avg-v01-128x128.png` (= 후보, 원래 왼쪽 → idleFacing 'left')
- 검사: 발 줄 6프레임 모두 125, 머리 위 10/11(흔들림 1px), 64색 모두 후보 팔레트 안, 알파 0/255, 2–5 서로 다름, 0≠1, 0프레임 = 후보 거울 복사.
- 알파: 승인본은 반투명 픽셀 485,542개로 기술 보류 상태. 2026-11-14 사용자가 다른 출연자와 같은 128 처리(면적평균 후 알파 0/255 정리)를 허가함. 승인본 바이트는 그대로이고, 정리된 알파는 128 후보·걷기 시트에만 있음.
- 앞쪽 부츠(오른쪽 기준 B)는 승인 그림에서 바닥이 124줄(원근)이라 그대로 둠. 그래서 A를 드는 프레임 3은 가장 아래 줄이 124 (1px 뜸). 테스트는 이 시트만 plantedSlack 1.
- 내부 탈락 1차: `evidence/TEST-REJECTED-internal-walk-v01-attempt1-*` (A 부츠 밑창 1픽셀이 B로 나뉘어 프레임 3에 떠 있던 점).
- **상태: APPROVED (2026-11-14 사용자 명시 승인)** — 이 시트와 128 후보. 원본 승인 그림은 바꾸지 않음.

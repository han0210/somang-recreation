# kim-ha-seon 걷기 시트 — 테스트 파생본 (승인 아트 아님)

- 승인 원본: `../../approved/김하선.png` (ROSTER person-003, APPROVED 2026-11-06, SHA-256 48a5854c…6c49 = drafts v01과 동일). 수정하지 않음.
- 파생본: `kim-ha-seon-walk-v01-64x64x6.png` (384×64, 64×64 × 6, 투명, 오른쪽 기준) — SHA-256 993c34be…bf1a6
- 런타임 테스트 복사본: `public/assets/characters/test/kim-ha-seon-walk-v01-64x64x6.png` (같은 바이트)
- 만든 방법: `kim-ha-seon-walk-v01-generator.py` — 원본 → 64×64 BOX 축소(발 줄 62, 높이 57) → 프레임별로 다리·발 픽셀만 이동,
  눈 2줄만 감은 눈으로, 상체 1px 내림(디딤 프레임) → 6프레임 모두 가로 반전(원본은 왼쪽을 봄 → 시트는 오른쪽 기준).
  얼굴·머리·옷·몸 비율은 다시 그리지 않음. 전체 늘이기·기울이기·회전 없음.
- 프레임: 0 대기 · 1 깜빡임 · 2 왼발 디딤 · 3 지나가는 자세(뒷발 1px 들기) · 4 오른발 디딤 · 5 지나가는 자세
- 상태: 사용자 검토 전 (REVIEW 아님 · APPROVED 아님). `evidence/`의 GIF·이미지도 테스트 증거일 뿐이다.

## 2026-11-10 WALK revision (review candidate)

- WALK: `kim-ha-seon-walk-v03-1024x1024.png` — 1024×1024, four 512×512 cells in the requested 2×2 order. The 128×128 logical sprite is the normalized derivative sourced from the approved `../../approved/김하선.png`; the approved file itself is unchanged.
- Face, hair, shirt, and sleeves stay pixel-identical to BASE. Only the forearms/hands and lower trouser legs/shoes move. The trousers and shoe hems keep their original widths. Facing remains to the viewer's left; frame order alternates contact, passing, contact, passing.
- Passing frames draw the legs closer and lift alternate feet. The head and hair do not bob, following the character-specific note. Every cell keeps the same shoe baseline.
- Transparent PNG; no grid, labels, ground line, or shadow. Status: review candidate, not approved.
- Generator: `kim-ha-seon-walk-v03-generator.cjs`.

Older six-frame sheets above are preserved as runtime tests and are not the current 4-frame output.

---

## v04 (2026-11-12) — 도트 강도 완화(cast-b128-p64-avg-v2) · 테스트 파생본 (승인 아트 아님) · 현재 런타임 사용본

- 사용자 요청 "김하선도 적용": 이혜진 v03과 같은 새 캐스트 설정 `pipeline/presets/cast-b128-p64-avg-v2.json` (면적평균·64색) 적용.
- 원본: `pipeline/sources/kim-ha-seon/kim-ha-seon-source-v01.png` (= approved/김하선.png 같은 바이트, 48a5854c…) — 승인본은 그대로.
- 128 후보 (새로 만듦): `pipeline/candidates/kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png` (64색, SHA-256 4c777214…)
- 걷기 시트: `kim-ha-seon-walk-v04-128x128x6.png` (SHA-256 2d2adaed…) — `kim-ha-seon-walk-v04-generator.py`
  (다리 움직임은 v02와 같음 — 원래부터 문워크 아님, 자동 검사 통과. 깜빡임만 64색 후보에 맞게 눈 칸 덮기 방식으로 바꿈)
- 런타임 복사본(같은 바이트): `public/assets/characters/test/kim-ha-seon-walk-v04-128x128x6.png`,
  슬라이드(로비)용 그림 `public/assets/characters/test/kim-ha-seon-idle-b128avg-v02-128x128.png` (= 후보와 같은 바이트, 원래 왼쪽)
- 검사: 발 줄 6프레임 모두 125, 흔들림 1px, 64색 모두 후보 팔레트 안, 2–5 서로 다름, 0≠1, 0 = 후보 가로 반전.
- 내부 탈락: `evidence/TEST-REJECTED-internal-walk-v04-attempt1-eye-whites-left.png` (두 눈 높이가 달라 흰자가 남음)
- v01·v02·v03과 v1(40색) 128 그림은 보존만, 런타임에서 쓰지 않음.
- **상태: APPROVED (2026-11-12 사용자 명시 승인)** — 이 시트와 128 후보, 설정 cast-b128-p64-avg-v2. 이전 버전은 보존만(미승인). 원본 승인 그림은 바꾸지 않음.

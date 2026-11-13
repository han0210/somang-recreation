# GPT 발끝·발목 정렬 국소 수정 프롬프트 v2 (2026-11-13)

## 목적

승인 그림 중 두 발끝이 좌우 바깥(팔자)으로 벌어진 캐릭터는 걷기 시트에서 다리를 좌우로 옮길 때 **게다리처럼** 보인다.
캐릭터가 바라보는 방향(보는 사람 기준 왼쪽, 3/4)으로 두 발끝이 향하도록 **발·신발(필요하면 발목과 맞닿은 최소 밑단까지)만** 고친 수정본을 받는다.
얼굴·머리·옷·몸 비율·도트 강도·캔버스·발 기준선은 그대로 둔다.

이차영 person-017 v03에서 승인된 방법을 재사용한다. 단순히 앞코만 돌리지 않고, 각 신발을 해당 발목 중심축 아래에 배치하고 좌우 신발의 해부 방향을 올바르게 유지한다. 수정 영역 밖 픽셀은 반드시 원본과 동일해야 한다.

대상: 안우리(person-014), 정의찬(person-010), 김의종(person-006), 이차영(person-017), 노태열(person-002), 백창대(person-007)

## 규칙 (CHARACTER_MASTER·WORKFLOW 기준)

- 수정본은 승인본이 아니다. 받은 그림은 `drafts/`에 새 버전으로 저장하고, 사용자가 명시 승인한 뒤에만 `approved/`에 반영한다.
- 기존 승인본(`approved/<이름>.png`)은 덮어쓰지 않는다. 승인 시 새 파일 이름 또는 사용자가 지정한 방식으로 저장하고 ROSTER에 기록한다.
- 승인 뒤 Claude가 같은 파이프라인(cast-b128-p64-avg-v2 → 걷기 시트 새 버전)으로 다시 만든다.
- 표준 화면 왼쪽 3/4 자세에서는 **화면 왼쪽 신발이 인물의 해부학적 오른발**, **화면 오른쪽 신발이 해부학적 왼발**이다.
- 양 신발의 안쪽 면은 중앙 간격을 향하고 바깥쪽 면은 외곽을 향해야 한다. 한쪽 신발을 복제하거나 좌우를 뒤바꾸지 않는다.
- 신발 갑피는 대응하는 발목·바짓단 중심축 바로 아래에 놓는다. 앞코 방향만 바꿔 발목이 꺾여 보이게 해서는 안 된다.
- 두 밑창은 원본과 같은 한 줄의 기준선을 공유한다.
- 발 수정은 국소 마스크/크롭으로 처리하고, 전체 이미지가 다시 그려졌다면 승인된 신발·밑단 영역만 원본 위에 합성한다.
- 첫 결과가 QA에 실패해도 자동으로 두 번째 이미지를 생성하지 않는다. 결함을 보고하고 사용자의 다음 수정 지시를 기다린다.

## 사용 방법

1. 캐릭터마다 **새 대화**에서 진행한다 (다른 사람 그림이 섞이지 않게).
2. 첨부: 1장째 `TARGET` = 그 사람의 승인본 `approved/<이름>.png` 원본 그대로, 2장째 `STYLE` = `references/master-sprite.png`.
3. 아래 프롬프트 전문을 붙이고, 맨 아래 `[CHARACTER]` 블록만 표에서 골라 바꾼다.
4. 결과가 발 말고 다른 곳까지 바뀌었으면 그 결과 전체를 사용하지 않는다. 승인된 신발·최소 밑단 영역만 TARGET에 합성한다.
5. 전체 후보, 확대 발 비교, 픽셀 차이 이미지를 만들고 변경 경계·변경 픽셀 수·기준선·영역 밖 변경 `0`을 기록한다.
6. 저장: `drafts/person-0XX-feet-direction-v01.png` (원본 파일 그대로, 다시 저장·압축하지 않음).

| 이름 | ID | 캔버스 | 신발 · 하의 |
|---|---|---|---|
| 안우리 | person-014 | 1174×1339 | gray running shoes · medium-blue wide cropped 9/10 denim |
| 정의찬 | person-010 | 1174×1339 | gray-white running shoes · black jeans |
| 김의종 | person-006 | 1174×1339 | gray-white running sneakers · light gray-beige wide trousers |
| 이차영 | person-017 | 1174×1339 | black-white Jordan Low-style sneakers · dark navy-black wide trousers |
| 노태열 | person-002 | 1254×1254 | camel loafers · black slim-fit slacks |
| 백창대 | person-007 | 1174×1339 | gray running shoes · medium-blue jeans |

## 프롬프트 전문 (그대로 복사)

```text
# PATIENCE OF HOPE — FEET DIRECTION REVISION (targeted edit)

You are editing ONE approved pixel-art character sprite from the game "Patience of Hope".
This is a small, targeted correction. It is NOT a redraw.

## References (attached separately)
- TARGET: the approved character sprite to edit. This exact image is the base. Keep its canvas, framing, and every pixel outside the edit area.
- STYLE: the approved style master. Use it ONLY to match pixel size, outline, and shading. Do not copy anything from it.
If TARGET or STYLE is missing, ask instead of guessing.

## The problem
In TARGET the two feet point outward to opposite sides (left toe to the left, right toe to the right, like a "V" / duck stance).
When the game moves the legs left and right for a walking animation, this makes the character look like it is walking sideways like a crab.

## The change (the ONLY change allowed)
Redraw only the two shoes (and, only if needed, the lowest few pixels of the ankles / trouser hems directly touching the shoes) so that:
- BOTH toes point in the SAME direction the character is already facing: toward the viewer's LEFT, in the same mild three-quarter view as the body and face (toes angled left and slightly toward the viewer).
- Both feet look parallel to each other, like a person standing naturally and ready to walk forward to the viewer's left. No outward splay, no pigeon toes.
- The front foot (the one nearer the viewer's left) may be a few pixels ahead of the other foot, as in a natural relaxed stance. Do not spread the legs wider than in TARGET.
- Both soles stay flat on the SAME baseline row as in TARGET. The lowest pixel of the feet must stay at exactly the same height as in TARGET.
- Shoe size, shoe design, colors, laces, and sole color stay as in TARGET (see [CHARACTER] below), just turned to the new direction.

## Ankle axis and correct left/right shoe construction
- First identify the vertical centerline of each visible or implied leg. Center each shoe upper directly beneath its corresponding ankle / trouser-leg centerline. Do not attach a shoe to the outer side of the leg merely to expose its silhouette.
- For this standard viewer-left three-quarter pose: the shoe on the VIEWER'S LEFT is the character's anatomical RIGHT shoe; the shoe on the VIEWER'S RIGHT is the anatomical LEFT shoe.
- Preserve a real left/right pair. The medial sides face the center gap and the lateral sides face the outer edges. Laces, panels, heel contours, and sole curves must not make the shoes appear swapped, duplicated, or mirrored outward.
- Both toe boxes point toward screen left, but retain a subtle near/far perspective difference. Neither ankle may look twisted or sharply bent sideways.
- Both soles must share the exact original baseline row.

## Must stay EXACTLY the same as TARGET
- Canvas size, transparent background, character position, and scale.
- Face, eyes, eyebrows, nose, mouth, expression, ears, hair, skin tone.
- Head, neck, torso, arms, hands, clothing, folds, and colors.
- Leg length, leg width, trouser silhouette above the ankles, and overall body proportion.
- Pixel size, outline thickness, shading style, and palette. Use only colors already present in TARGET.
Do not "improve", clean up, re-render, sharpen, or restyle anything else.

## Pixel-art rules
- True pixel art on the same square pixel grid as TARGET (same art-pixel size). Hard-edged stepped outlines, hard-edged shading, light from the upper left as in TARGET.
- Forbidden: blur, anti-aliasing halos, gradients, soft shadows, glow, ground shadow, motion lines, text, labels, borders, background.

## Output
- One PNG, same canvas size as TARGET, fully transparent background, exactly one full-body character, nothing cropped.
- This is a local edit. If your generation changes the full character, keep only the authorized shoe / immediately connected hem rectangle and composite it onto TARGET.
- Also provide an enlarged before/after comparison of both feet and a pixel-difference QA result.
- Report the exact modified pixel bounds, changed-pixel count, baseline row, and confirm that changed pixels outside the authorized bounds equal 0.
- Before answering, compare your result with TARGET: every pixel outside the authorized local bounds must be identical.
- If this result fails any foot-direction, ankle-axis, handedness, baseline, or local-integrity check, report the exact failure and STOP. Do not automatically generate another image.

[CHARACTER]
Name/ID: {이름, person-0XX}
Facing: mild three-quarter view toward the viewer's LEFT (unchanged)
Foot mapping: viewer-left shoe = character's anatomical RIGHT; viewer-right shoe = anatomical LEFT
Shoes (keep design and colors): {신발}
Bottoms (keep everything above the ankle): {하의}
```

## 받은 뒤 확인 (사용자 · Codex)

- 발 말고 바뀐 곳이 없는지: 원본과 픽셀 비교하여 변경 경계·변경 픽셀 수·영역 밖 변경 `0`·캔버스 크기·투명 배경·발 기준선을 보고한다.
- 두 발끝이 모두 왼쪽을 향하는지, 양 신발이 각각 발목 중심축 아래에 있는지, 화면 왼쪽/오른쪽 신발의 해부학적 좌우가 뒤바뀌지 않았는지 확인한다.
- 확대 비교에서 안쪽 면은 중앙을 향하고 바깥쪽 면은 외곽을 향하는지, 발목이 옆으로 꺾여 보이지 않는지 확인한다.
- 통과하면 사용자 승인 → 새 걷기 시트 버전 생성 → 로비 미리보기(`#/head?cast=all`)에서 게다리가 사라졌는지 확인.

## 검증된 적용 사례

- 이차영(person-017) v03: 사용자 승인. 화면 왼쪽 방향으로 평행한 Jordan Low형 신발, 발목 중심축과 좌우 신발 구분을 보존한 국소 수정.
- 이 기록은 방법의 검증 사례일 뿐 다른 캐릭터의 신발 디자인·색상·의상·체형을 복사하는 근거가 아니다.

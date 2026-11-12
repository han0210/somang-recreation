# Patience of hope — Lobby Pixel Art Assets

승인된 로비 시안을 기준으로 분리 제작한 이미지 에셋입니다. 게임 코드에는 연결하지 않았습니다.

## 에셋 목록

| 파일 | 크기 | 배경 | 용도 |
|---|---:|---|---|
| `background/night-station-background.png` | 1672×941 | 불투명 | 밤하늘, 산, 마을, 수로교 배경 |
| `terrain/station-platform-layer.png` | 1672×941 | 투명 PNG | 수평 플랫폼, 석조 하부, 좌우 캐노피 |
| `train/salvation-train.png` | 2172×724 | 투명 PNG | 우측 진행 방향의 자주색 소망호 (SOMANG EXPRESS). 차체 문구(SOMANG EXPRESS)는 앱이 렌더링하므로 그림에는 비워 둠 |
| `portal/central-portal.png` | 1536×1024 | 투명 PNG | 석조 아치, 십자가, 포털, 빈 나무 간판 |
| `decor/station-decorations-sheet.png` | 1536×1024 | 투명 PNG | 가로등, 빈 소망역 간판, 화분, 덩굴, 창문 조명 |
| `ui/lobby-ui-frames-sheet.png` | 1536×1024 | 투명 PNG | 타이틀, 인원수, 안내, 여정 지도, 말풍선용 빈 프레임 |
| `preview/lobby-approved-preview.png` | 1672×941 | 불투명 | 승인된 전체 구성 미리보기 |

## 제작 기준

- 제목: `Patience of hope`
- 부제: `소망으로 이어지는 우리의 여정`
- 차분한 남색 야간 배경과 제한된 조명
- 플랫폼 가로등은 최종 조합에서 캐릭터 행 양 끝에만 배치
- 배경, 지형, 열차, 포털, 장식, UI를 독립 레이어로 사용
- UI 글자와 참가자 이름은 이미지에 굽지 않고 별도 렌더링하는 것을 전제로 빈 프레임으로 제작

## 생성 방식

OpenAI 내장 이미지 생성 도구를 사용해 승인 시안을 참조 이미지로 삼고 각 레이어를 개별 생성했습니다. 원본 이미지를 잘라낸 파일이 아니라, 가려진 부분을 보완해 독립적으로 사용할 수 있도록 재구성한 에셋입니다.


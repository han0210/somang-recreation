# 캐릭터 후처리 파이프라인 (AI 원본 → 게임용 스프라이트)

상태: 후처리 파이프라인 유지. 캐릭터 디자인의 유일한 기준 문서는 `../CHARACTER_MASTER.md`이다.
역할: AI 생성 도구가 원본 아트를 만들고 사용자가 승인한다. Claude Code는 기술 후처리만 한다.

문서 우선순위는 `../CHARACTER_MASTER.md` → `../WORKFLOW.md` → `../CHARACTER_QA.md` → `../ROSTER.md` → `../README.md`이다. `CHARACTER_STYLE_GUIDE.md`, v3.0 제작 문서, `backup/` 아래 문서는 제작에 사용하지 않는다. 스타일 마스터 `../references/master-sprite.png`는 2026-11-05 사용자 명시 승인으로 확정되었으며 수정·덮어쓰기·교체하지 않는다.

## 폴더 역할

| 폴더 | 내용 | 규칙 |
|---|---|---|
| `inbox/` | 사용자가 넣는 AI 생성 원본 | 처리 전 임시 보관. 파일을 고치지 않는다 |
| `sources/<character-id>/` | 등록된 AI 원본 (master artwork) | 등록 시 SHA-256 기록, 읽기 전용. 덮어쓰기·삭제 금지 |
| `candidates/<character-id>/v<NN>/` | 후처리 결과(논리 해상도 스프라이트, 256 마스터, 표시 크기 미리보기, QA 리포트) | 항상 `sources/` 원본에서 새로 만든다. 재처리 결과를 다시 처리하지 않는다 |
| `comparisons/` | 해상도·캐스트 비교표 | 검토용. 게임에서 불러오지 않는다 |
| `presets/` | 파일럿 승인 후 동결한 처리 설정(JSON) | 승인된 프리셋은 새 버전으로만 바꾼다 |
| `animation/<character-id>/` | 사용자가 제공한 승인 애니메이션 프레임과 시트 | Idle 승인 이후 별도 단계 |

- 참가자 실제 사진은 여기에 두지 않는다 (`../originals/` 또는 `participant-photos/`, Git 제외).
- 승인본은 사용자가 지정한 위치로만 옮긴다. 후보를 자동으로 승인본으로 바꾸지 않는다.
- 게임은 이 폴더를 런타임에 불러오지 않는다. 운영 반영은 `public/assets/characters/`로 별도 승인 후 복사한다.

## 사용법 (프로젝트 루트에서 실행)

```sh
P=design-references/characters/scripts/pipeline

# 0) 도구 자체 테스트
node --test $P/lib.test.mjs

# 1) 읽기 전용 검사 (파일을 쓰지 않음)
node $P/inspect-source.mjs design-references/characters/pipeline/inbox/<파일>.png

# 2) 원본 등록: sources/<id>/<id>-source-vNN.png 로 복사 (읽기 전용 + SHA-256 기록)
node $P/register-source.mjs design-references/characters/pipeline/inbox/<파일>.png --id <character-id>

# 3) 후보 생성: candidates/<id>/vNN/ 새 폴더에 A64/B128 변형, 비교표, report.json
node $P/process-candidate.mjs --id <character-id> \
  --source design-references/characters/pipeline/sources/<id>/<id>-source-v01.png \
  [--preset ...]   # 기본값: 동결 프리셋 cast-b128-p40-v1.json (B128, 40색)

# 4) 여러 인물 256 마스터를 같은 발 기준선으로 비교 (comparisons/ 에 저장)
node $P/build-cast-comparison.mjs --out cast-v01.png <master1.png> <master2.png> ...

# 5) (애니메이션 단계) 승인된 프레임 → 시트. 프레임을 새로 만들지 않는다
node $P/assemble-sheet.mjs --id <character-id> --name walk --fps 8 --align-baseline <f1.png> <f2.png> ...
```

- 캐릭터 ID는 영문 소문자·숫자·하이픈만 (게임 런타임 경로 규칙과 동일).
- 모든 쓰기는 새 파일만 만든다. 같은 이름이 있으면 실패하고 아무것도 덮어쓰지 않는다.
- 도구는 아트를 그리거나 얼굴을 고치지 않는다. 외톨이 픽셀·그라데이션은 report.json에 "보고"만 한다.

## 후보 폴더 내용 (`candidates/<id>/vNN/`)

| 파일 | 내용 |
|---|---|
| `<id>-00-alpha-cleaned.png` | 단색 배경을 가장자리 연결 영역만 투명 처리한 원본 크기 이미지 (원본이 투명이면 없음) |
| `<id>-<변형>-logical-<64/128>.png` | 논리 해상도 스프라이트 (실제 픽셀 1:1) |
| `<id>-idle-<변형>-256.png` | 256×256 마스터 (정수배 최근접 확대) |
| `<id>-<변형>-game-display-x<n>.png` | 게임 좌표 기준 실제 표시 크기 미리보기 |
| `<id>-comparison.png` | 위: 원본(보기용) + 변형별 마스터 / 아래: 변형별 1080p 실제 크기 |
| `report.json` | 원본 해시, 격자 감지, 변형별 처리 방식·손실 여부·색 수·외톨이 픽셀·검증 결과 |

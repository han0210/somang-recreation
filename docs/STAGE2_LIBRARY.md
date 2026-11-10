# STAGE 2 「기억의 도서관」 구현 메모

승인 시안: `design-references/stage2/revision-v1-library-environment/` Option A (`stage2-final-option-a-1920x1080.png`, `-1366x768.png`).

## 진행 흐름 (운영자만 조작)

1. Stage 1 완료 → 단계 사이 로비 (참가자가 각자 오른쪽 「기억의 도서관」 입구로 입장) → 운영자 「STAGE 2 브리핑 시작」(START_STAGE) → **미션 브리핑** (`stagePhase: 'briefing'`). 복구 경로: 진행 중 운영자 수동 시작
2. 운영자 [▶ 게임 시작] (BEGIN_STAGE) → 문제 1 표시 (문제 문장 + 보기 4개, 정답은 운영자 화면에만 ✓)
3. 참가자는 손을 들고 말로 답한다 (휴대폰 답안 수집 없음)
4. (선택) 타이머 시작/일시정지/리셋 — **정보 표시용**, 0초가 되어도 점수·진행에 영향 없음
5. [정답 공개] (REVEAL_ANSWER) → 공개 화면에 정답 카드 강조, 나머지 흐리게
6. 운영자가 참가자 카드를 눌러 정답자마다 점수 지급 (GRANT_EXP, 중복 지급 차단, 기록에서 취소 가능)
7. [다음 문제] (NEXT_QUESTION) → 타이머 초기화, 반복
8. 마지막 문제: 정답 공개 후 [마지막 문제 완료 · 기억의 문 열기] → [정말 완료] 2단계 확인
   → 엔진 NEXT_QUESTION 이벤트에 `clears` 기록 (한 번만) → 「기억의 문이 열렸습니다!」 연출 → 단계 사이 로비 (오른쪽 「사라진 종착역」 입구, 2026-11-06)
   → 운영자 「STAGE 3 브리핑 시작」으로 다음 스테이지
9. 복구: 운영자 화면의 [복구: STAGE n 수동 시작] (2단계 확인, 단계 사이 로비 없이)

## 최종 문제 (2026-11-06 사용자 승인)

- 원본(정답 포함, Git 제외): `private/stage2-questions.json` — 10개, 순서 고정 (객관식 5: Q1·Q2·Q3·Q6·Q7, 주관식 5: Q4·Q5·Q8·Q9·Q10)
- 문제 ID `s2-final-01` … `s2-final-10` (데모 `s2-q1…`와 겹치지 않음). 문제별 점수 지정 없음 → 기존 설정(정답 1건 100점)
- 객관식: 보기 4개, 정답 공개 전에는 어느 것이 정답인지 표시하지 않음
- 주관식(`format: "short"`): 보기 없음. 화면은 보기 카드 자리에 「손을 들고 말로 답해 주세요」, 공개 후 정답 표시.
  자동 채점 없음 — 운영자가 판정 안내(`operatorGuide`: 인정 표기·판정 기준·메모)를 보고 정답자에게 점수 지급. 부분 점수 없음
- `operatorGuide`는 운영자 화면에만 보이고 공개 상태(PublicView)에는 넣지 않는다. Q7 메모(아기 2명 포함)도 공개 힌트가 아님
- 서버 등록용 콘텐츠: `npm run content:template -- --official --stage1 --stage2` → `private/content-official-stage1-stage2.json`
  → `npm run content:sql -- private/content-official-stage1-stage2.json "Patience of hope" --official` (SQL 실행은 운영자가 직접)
- 미션 브리핑 중에는 공개 상태에 첫 문제를 넣지 않는다 (「게임 시작」 전 문제 노출 방지)

## 코드 위치

| 역할 | 파일 |
| --- | --- |
| Stage 2 판별 | `src/game/stage2.ts` (`isLibraryStage`) |
| 완료 규칙 | `src/game/engine.ts` NEXT_QUESTION (`clears`) |
| 공개 화면 | `src/projector/Stage2Screen.tsx` |
| 배치·글자 맞춤·연출 판정 (순수 함수) | `src/projector/stage2Layout.ts` |
| 에셋 경로·9-slice | `src/projector/stage2Assets.ts`, `public/assets/stage2/v1/` |
| 운영자 조작 | `src/host/LibraryPanel.tsx` |
| 콘텐츠 검사 | `src/server/contentSeed.ts` (보기 없음·이미지 주소 없음 경고) |
| 테스트 | `src/game/stage2Library.test.ts`, `src/projector/stage2Layout.test.ts` |

## 시안과 다르게 둔 점 (최소 조정)

- 서가: 명세 상자(160 × 545)가 원본 비율과 달라 가로로 눌리지 않게 비율 유지 + 좌우 자르기
- 보기 카드·HUD·질문판: 늘리지 않고 9-slice
- 이미지 문제 보기 줄: 명세(575·675, 높이 112)는 판 아래 틀을 넘어 570·664, 높이 88
- 캐릭터: 60 → 128 (64px 스프라이트 정수 2배, 사용자 승인: 프로젝터 가독성). 기본 픽셀 아바타는 3배(72 × 96)로 스프라이트 폭에 맞춤.
  책상 그림에 의자 등받이가 같이 있어 캐릭터를 책상 위에 그리고 상판 선에서 잘라 앉은 모습으로 표시. 점수 연출 글자는 머리 위로 이동
- 시안의 "선택된" 보기 1 강조는 쓰지 않음 (정답 공개 전에는 어떤 보기도 강조하지 않음)
- 빈 좌석은 숨김 (입장한 참가자만 표시)

## 남은 일

- 최종 문제 10개는 private 콘텐츠로 준비됨. 서버 반영은 콘텐츠 SQL 실행 + Edge Function 재배포 필요 (승인 후)
- 「기억의 문」 전용 그림 없음 → 배경 + 글자 + 열차 연출로 대체
- 엔진 변경(마지막 문제 `clears`, 단계 사이 로비)이 서버에 들어가려면 Edge Function(`game-command`, `participant-join`) 재배포 필요 (승인 후)

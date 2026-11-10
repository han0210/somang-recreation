# STAGE 2 「기억의 도서관」 런타임 에셋 (v1)

- 원본: `design-references/stage2/revision-v1-library-environment/` (Codex Option A, 승인본)
- 이 폴더의 PNG 18개는 원본을 **바이트 그대로 복사**한 것이다 (크기 조정·재저장 없음). 원본 폴더는 런타임에 쓰지 않는다.
- 배치 좌표: `src/projector/stage2Layout.ts` (명세 `stage2-layout-spec-v1.json` Option A의 1920 × 1080 좌표)
- 사용 코드: `src/projector/stage2Assets.ts`, `src/projector/Stage2Screen.tsx`

| 파일 | 용도 | 그리는 방법 |
| --- | --- | --- |
| stage2-library-background-v1.png | 도서관 배경 | 화면 전체 |
| bookshelf-column-a/b/c-v1.png | 좌우 서가 3열 | 비율 유지 + 좌우 잘라 맞춤 (가로로 누르지 않음) |
| hud-title/stage/progress/timer-frame-v1.png | 상단 HUD 틀 | 9-slice |
| central-quiz-frame-v1.png | 중앙 질문판 | 9-slice |
| answer-card-blue/brown/green/magenta-v1.png | 보기 카드 1–4 | 9-slice |
| group-banner-blue/magenta-v1.png | 형제/자매 깃발 | 비율 유지 |
| participant-desk-blue/magenta-v1.png | 참가자 책상(의자 포함) | 비율 유지, 캐릭터는 책상 위에 그린 뒤 상판 선에서 잘라 앉은 모습 |
| correct-answer-sparkle-v1.png | 정답·점수 반짝임 | 연출용 |

원본 폴더에 있으나 현재 쓰지 않는 것: `bookshelf-low-base`, `library-ivy-corner`, `library-wall-lamp`,
`participant-floor-platform`, `participant-rear-platform`, `exp-medallion` (Option A 최종 시안에 쓰이지 않음).

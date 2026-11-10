# STAGE 3 「사라진 종착역」 공식 적용 (2026-11-10)

## 구성

- 이야기 뼈대 `private/stage3-story.json` (12단계·3챕터, 문구 [초안]) + `private/stage3-room1·2·3.json`
- 조립: `src/game/stage3Script.ts` (`buildStage3Script`, `withStage3Escape`) — Stage 3 모드 escape·이름 「사라진 종착역」, Stage 3 데모 퀴즈 문제 제거
- 콘텐츠: `npm run content:template -- --official --stage1 --stage2 --stage3` → `private/content-official-stage1-stage2-stage3.json`
  → `npm run content:sql -- private/content-official-stage1-stage2-stage3.json "Patience of hope" --official`
- 화면: 이동·장애물·해결 단계는 `Stage3StepScreen`(버스 퀴즈 화면 대신), 운영자 `Stage3Panel`(단계 진행 + Stage 3 사진 불러오기)
- 대본 검사: 챕터 간 단서 사용 규칙은 경고로 낮춤 (FUNCTIONS FR-044, 사용자 설계 우선)

## 사진 (외부 업로드 없음)

`private/stage3-photos/`의 6장(room1-masked, room1-original, p1~p4)을 운영자 화면 「사진 불러오기」로 한 번에 선택 → 운영자 노트북 브라우저에만 저장.
공개 화면은 **같은 노트북·같은 브라우저**에서 열어야 사진이 보인다.

## 서버 반영 순서

1. GitHub `main` 푸시 → Vercel 배포
2. `supabase functions deploy game-command` / `supabase functions deploy participant-join --no-verify-jwt` (`game-server.js`는 미리 빌드됨)
3. SQL Editor에서 새 seed 실행 (새 공식 세션, 이전 세션은 비활성으로 보존)
4. `/operator/` `/display/` 새로고침, 휴대폰 `/join/` 다시 열기

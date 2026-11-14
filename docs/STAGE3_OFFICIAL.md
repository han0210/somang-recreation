# STAGE 3 「사라진 종착역」 공식 적용 (2026-11-10)

## 구성

- 이야기 뼈대 `private/stage3-story.json` (12단계·3챕터, 문구 [초안]) + `private/stage3-room1·2·3.json`
- 조립: `src/game/stage3Script.ts` (`buildStage3Script`, `withStage3Escape`) — Stage 3 모드 escape·이름 「사라진 종착역」, Stage 3 데모 퀴즈 문제 제거
- 콘텐츠: `npm run content:template -- --official --stage1 --stage2 --stage3` → `private/content-official-stage1-stage2-stage3.json`
  → `npm run content:sql -- private/content-official-stage1-stage2-stage3.json "Patience of hope" --official`
- 화면: 이동·장애물·해결 단계는 `Stage3StepScreen`(버스 퀴즈 화면 대신), 운영자 `Stage3Panel`(단계 진행 + Stage 3 사진 불러오기)
- 대본 검사: 챕터 간 단서 사용 규칙은 경고로 낮춤 (FUNCTIONS FR-044, 사용자 설계 우선)

## 진행 흐름 (2026-11-14 사용자 결정)

- **Stage 3 도착** = ROOM 3와 같은 터널 도착·정차 장면, 고장 연출 없이 Stage 3 도착 브리핑(FINAL STAGE / 도착 · 사라진 종착역 · 세 개의 방을 모두 풀어야 소망호가 종착역에 닿을 수 있습니다.). Stage 2 완료 → 블랙아웃(스테이지 사이 전환) → 이 장면 (첫 단계 s01, `Stage3ArrivalScreen`). 신호: 다가오는 동안 초록 → 정차하면 빨강. 수리 장면: 빨강 → 초록.
- **방 사이 전환 = 문 연출만** (2026-11-14, 블랙아웃 없음): 방 완료 → 완성 비밀번호 3초 → 문이 닫힘(완료 문구) → 운영자 「다음 ▶」 → 다음 방 위에서 문이 열림. Stage 3 도착 → 「다음 ▶」 → 문이 닫힘 → ROOM 1에서 열림. 사이 단계(해결·이동·장애물)는 닫힌 문으로만 지나간다 (`StageDoor`, `useBlackoutReveal`). 예전 공용 단계 화면 `Stage3StepScreen`은 쓰지 않는다.
- **방 전환 문 그림**: 승인 그림 `public/assets/stage3/transition-doors/v1/door-leaf-left·right.png`(각 960×1080, `stage3DoorAssets.ts`). 닫힘 0.9초(8계단), 열림은 기존 문 움직임 그대로(ROOM 1 → 2 3.2초 16계단, ROOM 2 → 3 2.6초), 동작 줄이기면 움직임 없이 결과만.
- **ROOM 3 시작**: ROOM 2 완료 → 문 → 이미 멈춰 있는 소망호(들어오는 움직임 없음)의 고장 장면(ROOM 3 브리핑: 빨간 신호·경고등·「소망호의 제어 시스템에 문제가 발생했습니다」) → ROOM 3 미션 안내판 (원래대로). 해결 뒤 수리·출발(한 문구로 이어짐: 「FINAL STAGE / 복구 · 출발 · 소망호 수리 완료! · 목적지 인증 성공 · 이제 마지막 목적지, 사라진 종착역을 향해 출발합니다.」) → 종착역 → 초대장.
- **운영자**: 「다음 ▶」 한 번 = 다음 멈출 단계(방 조사·ROOM 3 대기·엔딩)까지 `ESCAPE_ADVANCE`를 한 칸씩 이어 보낸다 (`src/host/stage3Jump.ts`). 멈춤 순서: s01 → s03 → s07 → s10 → s11 → s12.
- 서버 대본(12단계)·검증 규칙·콘텐츠는 바꾸지 않았다 → 서버 함수 재배포·새 seed 불필요, Vercel 배포만.

## 사진 (외부 업로드 없음)

`private/stage3-photos/`의 6장(room1-masked, room1-original, p1~p4)을 운영자 화면 「사진 불러오기」로 한 번에 선택 → 운영자 노트북 브라우저에만 저장.
공개 화면은 **같은 노트북·같은 브라우저**에서 열어야 사진이 보인다.

## 서버 반영 순서

1. GitHub `main` 푸시 → Vercel 배포
2. `supabase functions deploy game-command` / `supabase functions deploy participant-join --no-verify-jwt` (`game-server.js`는 미리 빌드됨)
3. SQL Editor에서 새 seed 실행 (새 공식 세션, 이전 세션은 비활성으로 보존)
4. `/operator/` `/display/` 새로고침, 휴대폰 `/join/` 다시 열기

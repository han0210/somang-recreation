# STAGE 3 · ROOM 3 「마지막 약속」 + 엔딩 광장 구현 메모

상태: ✅ 퍼즐·초대장·엔딩 광장·단체 사진 (로컬 검증) · ⏳ 힌트 문구 [초안] · ⏳ 엔딩 광장·초대장 그림 (임시, 승인 전)

## ROOM 3 진행 (운영자만 조작 · 참가자 이동 없음)

1. 가운데 장치 양옆에 숫자 고리 자물쇠 2개 (같은 방 안의 한 장치, 걸어가는 문 아님). 서로 독립, 어느 쪽부터 열어도 됨
   - 3-A 소망의 봉인 (왼쪽): 「우리가 품은 소망은 어디에 기록되어 있는가?」
   - 3-B 시작의 봉인 (오른쪽): 「우리의 첫 번째 교제는 언제였는가?」 — ROOM 2 비밀번호와 같아야 함 (`sameAsRoomId: room2`, 대본 검사)
   - 틀리면 시도한 번호만 표시, 맞으면 「봉인 해제!」 + 그 번호가 기록 조각으로 공개
2. 둘 다 열리면 가운데 장치가 열리고 3-C 기억의 조각: 두 기록의 숫자 조각 + 단서 (승인 문구)
   - 운영자가 조각 2개를 순서대로 클릭 (다시 누르면 빼기, 최대 2개) → 「맞추기」
   - **판정은 기록(자물쇠)·자리·순서 비교** (`tileAnswer`). 숫자가 같아도 다른 기록·자리의 조각이면 오답
   - 「초기화」: 고른 조각만 비움 (열린 자물쇠 유지)
3. 정답 → 최종 숫자 + 초대장 공개 (짧은 등장 연출, 건너뛸 필요 없음). 자동으로 넘어가지 않음
4. 운영자 「엔딩 광장으로 ▶」 = 기존 `ESCAPE_ADVANCE` (엔딩 단계)

## 엔딩 광장

- 공개 상태 `escape.plaza`가 있을 때 참가자(입장한 사람) 휴대폰 위치 = `ending` → 기존 로비 화면(PhoneLobby)으로 ◀ ▶ 이동
  - 재사용: 이동·동기화(`lobbySync` 플레이어·허브·미러, 하트비트·dead reckoning), 캐릭터 그리기(`lobbyRenderer`, 기존 캐릭터), 휴대폰 버튼, 프로젝터 허브
  - 새로 추가: 장면 종류 `ending`(키 `ending`, 입구 없음, 광장 전체에 시작 위치), 임시 배경 `lobby/endingArt.ts`, 사진 멈춤
- 방탈출 단계에서는 위치가 `stage`(대기 화면)라 이동 없음
- 늦게 참가·재접속: 공개 상태로 위치를 다시 계산 → 바로 광장 (시작 위치는 좌석 순)
- 운영자는 관찰자 (캐릭터 없음)

## 단체 사진 (운영자 전용)

- `ESCAPE_PHOTO start`: 서버 기록 시각 + 카운트다운(기본 5초, 대본 `photoCountdownMs`) → 공개 화면 큰 숫자
- 0이 되면 「찰칵」 섬광 + 「소망부 단체 사진」, 프로젝터는 멈춘 순간의 자리 그대로 고정, 휴대폰 이동 버튼 잠김 (재배치 없음)
- `ESCAPE_PHOTO resume`: 다시 자유 이동 (카운트다운 중에는 취소)
- 이미지 파일 내보내기는 없음 (화면 포즈만)

## 순위·시상

- 엔딩 광장은 자동으로 끝나지 않는다. 운영자 「🏁 최종 순위 발표 ▶」(2단계 확인) = 기존 `FINISH_GAME` → 기존 최종 순위 화면
- Stage 3은 점수 없음 (GRANT_EXP 거부). 동점자 시상 방식(추첨)은 기존대로 미정 — 이번 작업에서 추가하지 않음

## 설정 (`private/stage3-room3.json`, 형식 `FinalRoom` in `src/game/finalRoom.ts`)

- 자물쇠 번호·정답 조각·초대장은 private에만. 코드·공개 번들에 번호 없음 (빌드 결과 검사)
- 대본 연결: `withFinalRoom(script, room)`

## 코드 위치

| 역할 | 파일 |
| --- | --- |
| 규칙·검증·공개 상태 | `src/game/finalRoom.ts` |
| Stage 3 연결 (ESCAPE_MECH·ESCAPE_PHOTO·plaza) | `src/game/escape.ts`, `escapeTypes.ts`, `engine.ts`, `types.ts`, `server/commandService.ts` |
| 참가자 위치 `ending` | `src/game/publicView.ts` |
| 화면 (공개·운영자 공용) | `src/projector/FinalRoomBoard.tsx`, `RingLock.tsx`, `EndingPlazaOverlay.tsx` |
| 엔딩 광장 장면·배경 | `src/lobby/geometry.ts`(`endingScene`), `lobby/endingArt.ts`(임시), `lobbyRenderer.ts` |
| 휴대폰 | `src/join/JoinApp.tsx`(`EndingPlaza`), `PhoneLobby.tsx`(`frozen`, 입구 버튼 숨김) |
| 운영자 | `src/host/FinalRoomPanel.tsx`(`FinalRoomPanel`, `EndingPanel`) |
| 사진 단계 계산 | `src/shared/photoPhase.ts` |
| 테스트 | `src/game/finalRoom.test.ts`, `src/lobby/endingScene.test.ts` |

## 남은 일

- 힌트 문구 승인 (자물쇠 각 1개, 조각 3개 — [초안])
- 엔딩 광장 배경·현수막, ROOM 3 장치 그림 승인 (지금은 코드로 그린 임시 그림 — `drawEndingBackdrop`만 바꾸면 교체)
- 대본 규칙 충돌: 기존 검사기는 챕터 3 퍼즐이 챕터 1·2 단서를 써야 한다고 요구 (ROOM 2와 같은 문제)
- 공식 Stage 3 대본·콘텐츠 등록·Edge Function 재배포 (승인 후)
- 실제 기기 20대 이동·사진 리허설

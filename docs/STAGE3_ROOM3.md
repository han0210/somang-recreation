# STAGE 3 · ROOM 3 「마지막 약속」 + 엔딩 광장 구현 메모

상태: ✅ SOMANG EXPRESS 이중 보안 해킹 규칙·운영자 입력·선택 힌트·초대장·엔딩 광장 (로컬 검증, 2026-11-12) · ✅ 승인 v4 그림 적용 (public/assets/stage3/room3/v1) · ⏳ 회로 A 힌트·이야기·복구 문구 [초안]

## ROOM 3 진행 — SOMANG EXPRESS 이중 보안 해킹 (2026-11-12, 예전 밸브·HOPE 이중 고리 대체)

운영자만 조작 · 참가자 이동·제출 없음 · 시간 제한 없음 · 오답 감점 없음 · 오답은 진행을 되돌리지 않음

0. 챕터 3 장애물 단계 = ROOM 3 도착·미션 안내 (공개 상태 `finalRoom.phase = 'waiting'`, 시안 room3-arrival-matrix-v4). 회로는 모두 잠김, 단서 숨김.
   운영자 「ROOM 3 시작 ▶」(운영자 화면의 v4 버튼) = 기존 「다음 단계」 `ESCAPE_ADVANCE` → 조사 단계 (`phase = 'active'`)

1. 보안 회로 A 「보안 회로 A — 잠긴 제어 장치」: 조건 5개 → 네 자리 코드. 맞으면 A 노드 4개 복구 + 회로 B 열림
2. 보안 회로 B 「최종 목적지 설정」(DESTINATION AUTHENTICATION): 2진수 2개를 10진수로 바꿔 이어 붙인 네 자리 코드. A보다 먼저 인증 불가
3. 8개 노드 모두 복구 → 복구 문구 → 초대장(11월 21일) 공개. 해결은 한 번만 기록. 자동으로 넘어가지 않음
4. 운영자 「엔딩 광장으로 ▶」 = 기존 `ESCAPE_ADVANCE` (엔딩 단계)

- 명령: `ESCAPE_MECH { kind: 'auth', circuit, code }` (운영자 CodePad: 숫자 키·키패드·⌫·지움·Enter, 보내는 중 잠김)
- 5×5 매트릭스는 인증 시각화일 뿐 (길 찾기·끌기·노드 선택 없음). 노드 상태 LOCKED → ACTIVATING(실시간 인증 때만, 차례로) → RESTORED. A 청록 · B 보라
- 공개 화면 인증 상태는 대기/실패/성공만. 입력 숫자·정답은 공개 상태에 없음 (테스트로 확인)
- 입력 중 숫자 실시간 표시 (2026-11-14): 운영자 CodePad 숫자를 같은 노트북·같은 브라우저의 공개 화면 입력칸에 BroadcastChannel로 보여 준다 (`src/shared/liveCodeEntry.ts`, 서버·공개 상태와 무관, 다른 기기의 공개 화면에는 결과만)
- 운영자 화면 초대장도 프로젝터와 같이 종착역 도착 뒤에만 (해결 뒤 `AFTER_SOLVE.invitationAt`)

### 화면 (승인 v4, 2026-11-12)

- 시안: `design-references/room3-concept-v1/matrix-revision/room3-{arrival,hacking,complete}-matrix-v4.png` (배치 참고만), 그림: `public/assets/stage3/room3/v1/` 13장 (ASSET_QA_REPORT 모두 PASS)
- 배치: `src/projector/room3Layout.ts` (1920 × 1080 기준 → `px()`), 그림 경로 `room3Assets.ts`. 칸 가운데 365 + 107 × 열, 336 + 107 × 행, 입력칸 1208 + 126 i / 556, 키 1208 + 171 열 / 628 + 49 행
- 단계 ↔ 시안: waiting = arrival · active = hacking · restored = complete (그 뒤 기존 초대장, 약 4.3초 뒤)
- 프로젝터는 읽기 전용 (칸·키패드는 그림, 버튼 없음). 운영자 화면은 같은 그림의 칸·키패드·시작·힌트 요청이 실제 조작 (`room3CodeEntry.ts`, 입력 숫자는 운영자 화면에만)
- 글자는 모두 앱이 그림 (Galmuri). 긴 단서·힌트는 `fitFontSize`로 상자에 맞춤


### 선택 힌트 (자발적 점수 기부)

- `ESCAPE_DUO_HINT { roomId, circuit, hintNo, participantIds: [a, b] }` — 운영자가 탑승한 서로 다른 참가자 2명 선택 → 확인
- 두 사람 모두 점수 ≥ 힌트 점수일 때만 한 이벤트로 동시에 차감 (일부만 차감 없음) → 그 뒤 힌트 공개
- 회로마다 최대 2개, 1 → 2 차례대로, 같은 힌트 두 번 차감 없음. 지금 열린(인증 중인) 회로만
- 힌트 점수: 설정 `hintCost` (지금 25점, **임시 값**)
- 차감은 사람마다 지급 기록(grant, 음수)으로 남아 순위에 반영. 기존 Undo(`REVOKE_GRANT`)로 사람별 되돌리기 가능 (힌트는 공개된 채로 — ROOM 1과 같음)
- 화면 문구는 「점수」 (EXP라고 쓰지 않음)

## 최종 여정 연출 (승인 final-journey-concept-v1, 2026-11-12)

프로젝터 전용 (조작 없음). 공개 상태의 서버 기록 시각으로만 구간을 고른다 — 규칙·점수·권한·초대장 공개 조건은 그대로.

| 구간 | 기준 | 화면 |
| --- | --- | --- |
| A 도착·고장 | 챕터 3 장애물 단계 진입 `escape.stepEnteredAt` | 터널, 열차 도착(3.2초)·정차 x 285, 빨간 신호, 경고등, 고장 문구 → 약 10.6초 뒤 ROOM 3 미션 안내 |
| ROOM 3 | 진행 중 | ROOM 3 v4 화면 (변경 없음) |
| B 수리·자동 출발 | ROOM 3 해결 시각 `finalRoom.solvedAt` | 복구 화면 4초 → 터널, 경고등 꺼짐·초록 신호·전조등·복구 입자, 「소망호 수리 완료!」 → 4초 동안 오른쪽 밖으로 출발 (버튼 없음) |
| C 종착역 도착 | B에 이어서 | 눈 덮인 승강장, 열차 도착·정차 x 795, 도착 문구 → 해결 약 19초 뒤 기존 초대장 |
| D 광장 | 운영자 「엔딩 광장으로」(기존 권한) 뒤 `stepEnteredAt` | 기존 크리스마스 광장 위 「종착역에서 크리스마스 광장으로」 6초 |

- 초대장: 공개 조건(ROOM 3 해결)·문구 그대로, 프로젝터에 보이는 시점만 종착역 도착 뒤로 (2026-11-12 사용자 결정). 운영자 화면은 해결 직후 그대로 보임
- 광장은 자동으로 열리지 않는다 (운영자 「엔딩 광장으로」)
- 새로고침·재접속: 같은 서버 시각으로 지난 구간은 건너뛰고 지금 구간부터. 화면에서 바뀌는 순간을 직접 본 경우는 그 컴퓨터 시각 기준 (시계 차이 방지)
- 배치: 1920 × 1080 기준 (`src/projector/finalJourney.ts`). 열차 1062 × 354, 바퀴(원본 674행) = 터널 y 925 · 승강장 y 966, 신호 (1774, 358)
- 코드: `finalJourney.ts`(배치·시간표), `FinalJourneyScene.tsx`(FinalStageScreen·PlazaEntryBanner), 미리보기 #/room3 (「운영자처럼」 끄면 프로젝터와 같은 화면)

## 엔딩 광장

- 공개 상태 `escape.plaza`가 있을 때 참가자(입장한 사람) 휴대폰 위치 = `ending` → 기존 로비 화면(PhoneLobby)으로 ◀ ▶ 이동
  - 재사용: 이동·동기화(`lobbySync` 플레이어·허브·미러, 하트비트·dead reckoning), 캐릭터 그리기(`lobbyRenderer`, 기존 캐릭터), 휴대폰 버튼, 프로젝터 허브
  - 새로 추가: 장면 종류 `ending`(키 `ending`, 입구 없음, 광장 전체에 시작 위치), 임시 배경 `lobby/endingArt.ts`, 사진 멈춤
- 방탈출 단계에서는 위치가 `stage`(대기 화면)라 이동 없음
- 늦게 참가·재접속: 공개 상태로 위치를 다시 계산 → 바로 광장 (시작 위치는 좌석 순)
- 운영자는 관찰자 (캐릭터 없음)
- 광장 메시지 (2026-11-14): 공개 화면은 현수막 글·「종착역에서 크리스마스 광장으로」 안내 대신 ROOM 3 종착역 뒤와 같은 마지막 교제 초대장(문구·카드·색종이·떠오름 효과)을 현수막 자리에 띄운다 (`PlazaInvitation`, 어두운 막 없음, 시상 중에는 숨김). 휴대폰 광장은 현수막 글 그대로

## 단체 사진 (운영자 전용)

- `ESCAPE_PHOTO start`: 서버 기록 시각 + 카운트다운(기본 5초, 대본 `photoCountdownMs`) → 공개 화면 큰 숫자
- 0이 되면 「찰칵」 섬광 + 「소망부 단체 사진」, 프로젝터는 멈춘 순간의 자리 그대로 고정, 휴대폰 이동 버튼 잠김 (재배치 없음)
- `ESCAPE_PHOTO resume`: 다시 자유 이동 (카운트다운 중에는 취소)
- 이미지 파일 내보내기는 없음 (화면 포즈만)

## 순위·시상

- 엔딩 광장은 자동으로 끝나지 않는다. 운영자 엔딩 패널 「🏆 시상 시작 / 시상 닫기」(2026-11-14, 예전 「최종 순위 표시 ON/OFF」) = `ESCAPE_RANKING` → 광장 위에 시상대(1·2·3위)와 최종 순위 (`FinalRankingOverlay`)
- ROOM 2·3 조사·해결 화면의 운영자 「점수 지급」에서 퍼즐, 탑승 참가자, 세션 설정의 점수를 선택한다. 퍼즐마다 참가자당 유효한 지급은 한 번이며, 기존 지급 기록에서 취소할 수 있다.
- ROOM 3 선택 힌트는 기부한 두 사람의 점수를 별도 이벤트로 차감한다 (위). 동점자 시상 방식(추첨)은 기존대로 미정 — 이번 작업에서 추가하지 않음

## 설정 (`private/stage3-room3.json`, 형식 `FinalRoom` in `src/game/finalRoom.ts`)

- 회로 코드·힌트·초대장은 private에만. 코드·공개 번들에 번호 없음 (빌드 결과 검사)
- 형식: `circuits[2]`(id·label·title·subtitle·description·clues·encoded·code·hints·nodes), `grid`(size·input·output·disabled·route), `hintCost`, `invitation`. 검사: `validateFinalRoom`
- 매트릭스 배치(노드·막힌 칸·길)는 콘셉트(`design-references/room3-concept-v1`, 참고용)를 따른 것 — 승인 제작 그림이 오면 그 배치에 맞출 것
- 대본 연결: `withFinalRoom(script, room)`

## 코드 위치

| 역할 | 파일 |
| --- | --- |
| 규칙·검증·공개 상태 | `src/game/finalRoom.ts` |
| Stage 3 연결 (ESCAPE_MECH·ESCAPE_PHOTO·plaza) | `src/game/escape.ts`, `escapeTypes.ts`, `engine.ts`, `types.ts`, `server/commandService.ts` |
| 참가자 위치 `ending` | `src/game/publicView.ts` |
| 화면 (공개·운영자 공용) | `src/projector/FinalRoomBoard.tsx`, `room3Layout.ts`, `room3Assets.ts`, `room3CodeEntry.ts`, `EndingPlazaOverlay.tsx` |
| 엔딩 광장 장면·배경 | `src/lobby/geometry.ts`(`endingScene`), `lobby/endingArt.ts`(임시), `lobbyRenderer.ts` |
| 휴대폰 | `src/join/JoinApp.tsx`(`EndingPlaza`), `PhoneLobby.tsx`(`frozen`, 입구 버튼 숨김) |
| 운영자 | `src/host/FinalRoomPanel.tsx`(`FinalRoomPanel`, 선택 힌트, `EndingPanel`) |
| 미리보기 (#/room3, 가상 설정) | `src/dev/Room3Preview.tsx`, `room3PreviewState.ts` |
| 사진 단계 계산 | `src/shared/photoPhase.ts` |
| 테스트 | `src/game/finalRoom.test.ts`, `src/lobby/endingScene.test.ts` |

## 남은 일

- 회로 A 힌트 2개·이야기·복구 문구 승인 ([초안]), 힌트 점수 25 확정
- 회로 A (2026-11-14 최종): 원래 논리 문제로 복원 — 조건 5개(숫자 1·2·3만 / 첫째=셋째 / 둘째=첫째+1 / 넷째가 가장 큼 / 합 7), 답 1213 하나뿐(전수 검사). 7114 문제는 쓰지 않음. 활성 세션은 `private/room3-circuit-a-1213-restore-patch-20261114.sql`, 다음 seed는 `private/content-official-…-1213-20261114.json`. ROOM 2는 숫자 자물쇠가 빠져 답이 겹치지 않음
- 예전 밸브 방식 세션은 새 규칙과 맞지 않음 → 배포 뒤 새 세션으로 시작
- 완료 화면 문구: 시안은 「자동 출발 준비」지만 실제 흐름은 운영자 「엔딩 광장으로」 → 화면은 「출발 준비 완료」
- 엔딩 광장 배경·현수막 승인 (지금은 코드로 그린 임시 그림 — `drawEndingBackdrop`만 바꾸면 교체)
- 대본 규칙 충돌: 기존 검사기는 챕터 3 퍼즐이 챕터 1·2 단서를 써야 한다고 요구 (ROOM 2와 같은 문제)
- 공식 Stage 3 대본·콘텐츠 등록·Edge Function 재배포 (승인 후)
- 실제 기기 20대 이동·사진 리허설

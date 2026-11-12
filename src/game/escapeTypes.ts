import type { PhotoRoom } from './photoRoom';
import type { FinalAction, FinalRoom, FinalRoomState } from './finalRoom';
import type { SeasonsAction, SeasonsRoom, SeasonsState } from './seasonsRoom';

/**
 * Stage 3 "사라진 종착역" 협동 방탈출 데이터 모델.
 * 대본(EscapeScript)은 콘텐츠 데이터이고, 진행 상태(EscapeState)는 이벤트 로그로 계산된다.
 * 대본에는 정답이 들어 있으므로 서버에서는 운영자 전용 데이터로 다룬다 (ARCHITECTURE.md 14.7).
 */

/** 12단계 흐름의 단계 종류: 이동 / 장애물 등장 / 조사 / 해결 / 엔딩 */
export type EscapeStepKind = 'travel' | 'obstacle' | 'investigation' | 'resolution' | 'ending';

export interface EscapeStep {
  id: string;
  kind: EscapeStepKind;
  chapterId?: string; // obstacle·investigation·resolution 단계는 필수
  title: string;
  narration: string;
}

export interface EscapeChapter {
  id: string;
  order: 1 | 2 | 3;
  title: string;
  obstacle: string; // 화면에 보일 장애물 설명
  difficultyLabel: string; // 예: 초급~중급
}

/** 조사 가능한 물건 (시계, 수첩, 시간표 …). 조사하면 evidenceIds의 단서가 공개된다 */
export interface InvestigationObject {
  id: string;
  chapterId: string;
  label: string;
  evidenceIds: string[];
}

/**
 * 단서 출처
 * - story: 이야기 속 가상 단서 (역무원 수첩 등)
 * - verified: 확인된 교회·멤버 자료 (sourceRef 필수)
 * - placeholder: 확인 자료가 오기 전 임시 단서 (최종 대본에 남으면 안 됨)
 */
export type EvidenceOrigin = 'story' | 'verified' | 'placeholder';

export interface EvidenceItem {
  id: string;
  chapterId: string;
  objectId?: string; // 없으면 운영자가 직접 공개 (퍼즐 보상 등)
  title: string;
  content: string;
  imageUrl?: string;
  origin: EvidenceOrigin;
  sourceRef?: string;
}

export type PuzzleType = 'code' | 'sequence' | 'ordering' | 'matching' | 'deduction';

export interface EscapePuzzle {
  id: string;
  chapterId: string;
  type: PuzzleType;
  title: string;
  prompt: string;
  evidenceIds: string[]; // 풀이에 필요한 단서 (운영자·검증기용, 공개 화면에는 보내지 않음)
  requiresPuzzleIds?: string[]; // 잠금 해제 조건: 먼저 풀어야 하는 퍼즐
  acceptedAnswers: string[]; // 정규화 후 비교 (normalizeAnswer)
  hints: string[]; // 운영자가 1단계씩 공개
  solutionPath: string[]; // 풀이 단계 (검토·검증용)
  required?: boolean; // 기본 true: 장애물 해결에 필요
  major?: boolean; // 기본 true: 힌트 3개 이상 필요
}

export interface EscapeScript {
  id: string;
  title: string;
  steps: EscapeStep[];
  chapters: EscapeChapter[];
  objects: InvestigationObject[];
  evidence: EvidenceItem[];
  puzzles: EscapePuzzle[];
  /** 사진 추리 방 (Room 1 「가려진 하계수양회 단체사진」 등). 방의 퍼즐은 buildPhotoRoomPuzzles로 puzzles에 들어 있어야 한다 */
  photoRooms?: PhotoRoom[];
  /** 장치 조작 방 (ROOM 2 「사계절의 봉인」 등). 방의 퍼즐은 buildSeasonsPuzzles로 puzzles에 들어 있어야 한다 */
  seasonsRooms?: SeasonsRoom[];
  /** 마지막 방 (ROOM 3 「마지막 약속」). 방의 퍼즐은 buildFinalPuzzles로 puzzles에 들어 있어야 한다 */
  finalRooms?: FinalRoom[];
  /** 엔딩 광장 단체 사진 카운트다운 (기본 5초) */
  photoCountdownMs?: number;
}

export interface EscapeAttempt {
  seq: number;
  puzzleId: string;
  answer: string;
  correct: boolean;
}

/** Stage 3 진행 상태 (게임 상태의 일부) */
export interface EscapeState {
  stepIndex: number;
  investigatedObjectIds: string[];
  evidenceIds: string[]; // 공개된 단서 (발견 순서)
  hintLevels: Record<string, number>; // 퍼즐별 공개된 힌트 수
  attempts: EscapeAttempt[];
  solvedPuzzleIds: string[];
  revealedSolutionIds: string[]; // 운영자가 정답을 공개해 해결 처리한 퍼즐
  activePuzzleId: string | null; // 공개 화면에 띄운 퍼즐
  mech?: Record<string, SeasonsState | FinalRoomState>; // 장치 방 상태 (첫 조작 전에는 없음 = 설정의 처음 상태)
  /** 엔딩 광장 단체 사진: 카운트다운 시작 시각(서버 기록 시각). 카운트다운이 끝나면 운영자가 재개할 때까지 멈춤. null/없음 = 자유 이동 */
  photo?: { startedAt: number; countdownMs: number } | null;
  /**
   * 엔딩 광장 최종 순위 오버레이 표시 (운영자 ON/OFF, 2026-11-10). 없음/false = 숨김.
   * 표시만 바뀐다: 장면·캐릭터 위치·이동·단체 사진 상태는 그대로.
   */
  rankingVisible?: boolean;
  /**
   * 방 힌트(유료) 공개 기록 (2026-11-10, ROOM 1): 힌트 ID(`${roomId}-hint-${n}`) → 요청한 참가자·차감한 EXP·기록 순번.
   * 공개된 힌트는 계속 보이고, 다시 공개하거나 다시 차감하지 않는다. 없음 = 공개된 힌트 없음.
   */
  roomHints?: Record<string, { by: string; cost: number; seq: number }>;
  /**
   * ROOM 3 추가 힌트(점수 기부) 공개 기록 (2026-11-12): 힌트 ID(`${roomId}-${circuitId}-hint-${n}`) → 기부한 참가자 두 명·사람당 점수·기록 순번.
   * 공개된 힌트는 계속 보이고 다시 차감하지 않는다. 없음 = 산 힌트 없음.
   */
  duoHints?: Record<string, { by: [string, string]; cost: number; seq: number }>;
  /** 지금 단계에 들어간 서버 기록 시각 (ESCAPE_ADVANCE). 최종 여정 화면 연출의 기준 시각일 뿐 규칙에는 쓰지 않는다. 없음 = 예전 상태 */
  stepEnteredAt?: number | null;
  /** 장치 방이 해결된 서버 기록 시각 (방 id → 시각, 처음 해결된 때 한 번만). ROOM 3 수리 완료 → 자동 출발 연출의 기준 */
  mechSolvedAt?: Record<string, number>;
}

/** Stage 3 운영자 명령 */
export type EscapeCommand =
  | { type: 'ESCAPE_ADVANCE'; toStep: number }
  | { type: 'ESCAPE_INVESTIGATE'; objectId: string }
  | { type: 'ESCAPE_REVEAL_EVIDENCE'; evidenceId: string }
  | { type: 'ESCAPE_SELECT_PUZZLE'; puzzleId: string }
  | { type: 'ESCAPE_REVEAL_HINT'; puzzleId: string; level: number }
  /** participantId: 정답자로 기록할 참가자 (점수가 있는 퍼즐만, 생략 가능 — 생략하면 점수 없음) */
  | { type: 'ESCAPE_SUBMIT_ANSWER'; puzzleId: string; answer: string; participantId?: string }
  | { type: 'ESCAPE_REVEAL_SOLUTION'; puzzleId: string }
  | { type: 'ESCAPE_MECH'; roomId: string; action: SeasonsAction | FinalAction } // 장치 방 조작 (운영자 클릭)
  | { type: 'ESCAPE_PHOTO'; action: 'start' | 'resume' } // 엔딩 광장 단체 사진 (운영자)
  | { type: 'ESCAPE_RANKING'; visible: boolean } // 엔딩 광장 최종 순위 오버레이 ON/OFF (운영자)
  | { type: 'ESCAPE_ROOM_HINT'; roomId: string; hintNo: number; participantId: string } // 방 힌트 공개 + 요청자 EXP 차감 (운영자)
  /** ROOM 3 추가 힌트: 운영자가 고른 서로 다른 참가자 두 명이 점수를 기부하면 그 회로의 다음 힌트 공개 (운영자) */
  | { type: 'ESCAPE_DUO_HINT'; roomId: string; circuit: string; hintNo: number; participantIds: [string, string] };

/** 검증 시점에 계산해 이벤트에 고정하는 값이 있는 Stage 3 이벤트 */
export type EscapeEventBody =
  | Exclude<EscapeCommand, { type: 'ESCAPE_INVESTIGATE' | 'ESCAPE_SUBMIT_ANSWER' | 'ESCAPE_MECH' | 'ESCAPE_PHOTO' | 'ESCAPE_ROOM_HINT' | 'ESCAPE_DUO_HINT' }>
  | { type: 'ESCAPE_ROOM_HINT'; roomId: string; hintNo: number; participantId: string; cost: number } // cost: 검증 때 정한 차감 EXP
  | { type: 'ESCAPE_DUO_HINT'; roomId: string; circuit: string; hintNo: number; participantIds: [string, string]; cost: number } // cost: 사람당 기부 점수 (검증 때 고정)
  | { type: 'ESCAPE_PHOTO'; action: 'start' | 'resume'; countdownMs?: number } // start: 검증 때 정한 카운트다운 길이
  | { type: 'ESCAPE_INVESTIGATE'; objectId: string; evidenceIds: string[] } // 새로 공개되는 단서
  | { type: 'ESCAPE_SUBMIT_ANSWER'; puzzleId: string; answer: string; correct: boolean; participantId?: string; amount?: number } // 제출 시점의 판정, 정답자·지급 EXP
  | { type: 'ESCAPE_MECH'; roomId: string; action: SeasonsAction | FinalAction; next: SeasonsState | FinalRoomState; solves: string[] }; // 조작 후 장치 상태·새로 풀린 퍼즐

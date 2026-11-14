import type { EscapeCommand, EscapeEventBody, EscapeScript, EscapeState } from './escapeTypes';

/**
 * 게임 도메인 타입 정의.
 * - 게임 상태는 "이벤트 로그"를 순서대로 적용(reduce)해서 계산한다.
 * - 화면(Phaser/React)은 이 타입들을 읽기만 하고, 변경은 반드시 명령(GameCommand)으로 요청한다.
 */

export type ParticipantId = string;
export type QuestionId = string;
export type StageId = 1 | 2 | 3;
export type Difficulty = 'easy' | 'normal' | 'hard';
export interface RoomAward {
  roomId: string;
  puzzleId: string;
  difficulty: Difficulty;
}

export type HairStyle = 'short' | 'buzz' | 'bob' | 'long' | 'ponytail' | 'curly';
export type GlassesStyle = 'none' | 'round' | 'square';

/**
 * 파츠 조합 아바타 정의.
 * faceImage가 있으면(사진 기반 24x24 얼굴 픽셀아트) 생성된 얼굴·헤어 대신 사용한다.
 */
export interface AvatarSpec {
  skin: number; // 피부 팔레트 인덱스
  hairStyle: HairStyle;
  hairColor: number; // 헤어 팔레트 인덱스
  glasses: GlassesStyle;
  shirt: number; // 상의 팔레트 인덱스
  faceImage?: string; // 사전 제작된 얼굴 PNG 경로 (24x24, 투명 배경)
  /**
   * 승인된 한 장짜리 대기(Idle) 캐릭터 PNG (64×64, 투명). `/assets/characters/…png`만 허용.
   * 지금은 로컬 로비 테스트 데이터(src/data/lobbyTestCast.ts)만 넣는다. 없으면 기존 캐릭터(chibiWalker)로 그린다.
   */
  idleSprite?: string;
  /**
   * idleSprite 그림이 원래 바라보는 방향 (없으면 'right'). 슬라이드 이동에서 진행 방향과 다를 때만 가로 반전한다.
   * 한 번도 움직이지 않은 캐릭터는 이 방향(승인 그림 그대로)으로 서 있다.
   */
  idleFacing?: 'left' | 'right';
  /**
   * 승인 캐릭터 걷기 시트 PNG (128×128 프레임 6개 가로 배열 = 캐스트 공통 128 기준, 오른쪽 기준, 투명). `/assets/characters/…png`만 허용.
   * 프레임: 0 대기 · 1 깜빡임 · 2–5 걷기. 왼쪽은 실행 중 가로 반전. 지금은 로컬 로비 테스트 데이터만 넣는다.
   * 그리는 순서: walkSprite → idleSprite → 기존 캐릭터 (못 불러오면 다음 것으로).
   */
  walkSprite?: string;
  /**
   * 테스트 전용 (2026-11-10): 기존 캐릭터(chibiWalker) 몸 위에 얹는 승인 캐릭터 머리 PNG (가로 2프레임: 눈 뜸·깜빡임, 오른쪽 기준).
   * `/assets/characters/…png`만. 지금은 로컬 미리보기(#/walk)만 넣는다. 못 불러오면 기존 머리.
   */
  headSprite?: string;
}

export interface Participant {
  id: ParticipantId;
  name: string; // 탑승 시 대조할 실명
  displayName?: string; // 화면 표시용(동명이인 구분 등). 없으면 name 사용
  seat: number; // 버스 좌석 0~19 (왼쪽 창문부터 2명씩)
  avatar: AvatarSpec;
  /** 명단 정리용 구분 (형제/자매). 점수·순위는 개인별이며 팀 점수는 없다. 데모 명단에는 없음 */
  group?: ParticipantGroup;
}

export type ParticipantGroup = 'brother' | 'sister';

/** text: 일반 문제 / name: 이름 마스킹 문제(예전 스테이지1) / image: 이미지 문제(스테이지2) / crossword: Stage 1 십자말 낱말 */
export type QuestionKind = 'text' | 'name' | 'image' | 'crossword';

export type CrosswordDirection = 'across' | 'down';

/** 십자말 낱말의 판 위치 (검증된 퍼즐 정의 그대로, 0부터·(행, 열)) */
export interface CrosswordPlacement {
  number: number; // 시작 칸 번호 (가로·세로가 같은 칸에서 시작하면 같은 번호)
  direction: CrosswordDirection;
  row: number;
  col: number;
  cluster?: number; // 화면 배치 묶음 (같은 판에 함께 표시)
}

export interface Question {
  id: QuestionId;
  stageId: StageId;
  kind: QuestionKind;
  prompt: string;
  answer: string; // 진행자 전용. 공개 전에는 공개 상태(PublicView)에 포함되지 않는다.
  difficulty: Difficulty;
  hints?: string[]; // text/image 문제의 단계별 힌트
  imageUrl?: string;
  /** Stage 1 십자말 낱말의 판 위치 (kind: 'crossword') */
  crossword?: CrosswordPlacement;
  /** 고정 지급 점수(EXP). 있으면 난이도별 값 대신 쓴다 (Stage 1: 정답 100) */
  points?: number;
  /** 이 문제의 점수를 받을 수 없는 참가자 (연관 회원 본인). 구두 힌트는 줄 수 있다 */
  ineligibleParticipantIds?: ParticipantId[];
  /** 운영자 전용: 연관 회원 표시 (예: '박예은 자매님'). 공개 상태에는 넣지 않는다 */
  associatedMember?: string;
  /**
   * 보기 (Stage 1 십자말: 4개, 정답 1개 포함, 순서 고정). 참가자는 말로 답하고 운영자가 확인한다.
   * 공개 상태에는 "선택된 문제"의 보기만 나가며, 어느 것이 정답인지는 정답 공개 전까지 표시하지 않는다.
   */
  choices?: string[];
  /**
   * 답 형식 (Stage 2 기억의 도서관): 'choice' = 4지선다(기본), 'short' = 주관식(보기 없음).
   * 주관식은 참가자가 말로 답하고 운영자가 판정한다 (자동 채점 없음).
   */
  format?: QuestionFormat;
  /** 운영자 전용 판정 안내. 공개 상태(PublicView)에는 넣지 않는다 */
  operatorGuide?: QuestionOperatorGuide;
}

export type QuestionFormat = 'choice' | 'short';

/** 운영자 화면에만 보이는 문제 판정 안내 (공개 화면·참가자에게는 보내지 않는다) */
export interface QuestionOperatorGuide {
  /** 문제 주제 (예: '찬양제') */
  topic?: string;
  /** 같은 답으로 인정하는 표기 (운영자가 듣고 판정) */
  acceptedAnswers?: string[];
  /** 판정 기준 (예: '두 분 모두 맞혀야 정답') */
  rules?: string[];
  /** 운영자 메모 (공개 힌트로 쓰지 않음) */
  note?: string;
}

/**
 * 스테이지 진행 방식.
 * - sequence: 등록 순서대로 한 문제씩 진행 (Stage 2 4지선다 등)
 * - select: 운영자가 스테이지 안의 문제를 골라 진행 (Stage 1 크로스워드)
 * - escape: 협동 방탈출 (Stage 3, ctx.escape 대본으로 진행, 개인 EXP 없음)
 */
export type StageMode = 'select' | 'sequence' | 'escape' | 'crossword';

export interface StageMeta {
  id: StageId;
  title: string;
  subtitle: string;
  mode?: StageMode; // 없으면 sequence
  /** crossword 스테이지의 판 크기 (칸 수) */
  board?: { rows: number; cols: number };
  /** 있으면 스테이지에 도착했을 때 미션 브리핑을 보여 주고, 운영자가 '게임 시작'을 눌러야 진행한다 */
  briefing?: { headline: string; lines: string[] };
}

/**
 * 스테이지 안의 진행 단계.
 * - briefing: 장애물 앞 미션 브리핑 (운영자 '게임 시작' 대기)
 * - playing: 문제 진행
 * - cleared: 마지막 스테이지를 완료함 (다음 스테이지가 있으면 cleared 대신 transit = 단계 사이 로비)
 */
/**
 * 스테이지 안 단계. transit = 단계 사이 로비 (2026-11-06 승인): 스테이지를 완료하면 모두 자동으로 들어가고,
 * 각자 오른쪽 입구로 입장한 뒤 운영자가 다음 스테이지 브리핑(START_STAGE)을 시작할 때까지 머문다.
 */
export type StagePhase = 'briefing' | 'playing' | 'cleared' | 'transit';

/**
 * 점수 설정. 내부 필드 이름은 이벤트 기록·저장된 콘텐츠와의 호환을 위해 예전 이름(exp)을 유지한다.
 * 화면·순위는 모두 "점수(points)"로 표시한다 (2026-11-03, 레벨 표시 폐지).
 */
export interface GameConfig {
  expByDifficulty: Record<Difficulty, number>; // 정답 1건의 점수 (난이도별, 기본은 모두 100)
  expPerLevel: number; // 사용 안 함 (예전 레벨 계산용, 저장된 콘텐츠 호환을 위해 남김)
  timerDefaultMs: number; // 정보 표시용 타이머 기본 시간 (D4: 30초)
}

/** 게임 규칙 계산에 필요한 정적 데이터 묶음 */
export interface GameContext {
  participants: Participant[];
  questions: Question[];
  stages: StageMeta[];
  config: GameConfig;
  escape?: EscapeScript; // Stage 3 대본 (escape 모드 스테이지가 있을 때)
}

export type Phase = 'lobby' | 'playing' | 'finished';

/** EXP 지급 기록. revoked=true면 Undo된 지급 */
export interface Grant {
  id: number; // 지급 이벤트의 seq
  questionId: QuestionId;
  participantId: ParticipantId;
  amount: number;
  revoked: boolean;
}

/**
 * 정보 표시용 타이머 상태 (D4). 점수·진행에는 전혀 영향을 주지 않는다.
 * 남은 시간 = durationMs - elapsedMs - (진행 중이면 now - runningSince)
 */
export interface TimerState {
  durationMs: number;
  elapsedMs: number; // 일시정지 전까지 흐른 시간
  runningSince: number | null; // 진행 중이면 시작(재개) 시각, 멈춤이면 null
}

export interface GameState {
  phase: Phase;
  stageId: StageId | null; // lobby에서는 null
  currentQuestionId: QuestionId | null; // select 스테이지에서 아직 고르지 않았으면 null
  revealedQuestionIds: QuestionId[]; // 정답이 공개된 문제 (크로스워드 칸 공개의 원본)
  hintsRevealed: number;
  boarded: Record<ParticipantId, boolean>;
  exp: Record<ParticipantId, number>;
  grants: Grant[];
  timer: TimerState | null; // null = 기본 시간으로 멈춰 있음
  escape: EscapeState | null; // Stage 3 진행 상태 (escape 스테이지 진입 시 생성)
  stagePhase: StagePhase | null; // lobby·finished에서는 null
  clearedStageIds: StageId[]; // 완료(장애물 개방)한 스테이지. 완료 연출·단계 사이 로비 전환은 한 번만
  transitTo: StageId | null; // 단계 사이 로비의 목적지(다음 스테이지). 로비가 아니면 null
  transitEntered: Record<ParticipantId, boolean>; // 단계 사이 로비에서 오른쪽 입구로 입장한 참가자 (다음 스테이지 시작 시 비움)
  /** 지금 스테이지에 들어온 이벤트 시각 (ms, 이벤트 at). 화면 연출 위치용일 뿐 규칙에 쓰지 않는다. 예전 상태에는 없다 */
  stageEnteredAt?: number | null;
  /** 지금 스테이지의 「게임 시작」(브리핑 없으면 진입) 이벤트 시각. 화면 전환 연출용. 예전 상태에는 없다 */
  stageBegunAt?: number | null;
  commandIds: Record<string, { seq: number; type: GameCommandBody['type'] }>; // 처리한 commandId (멱등성)
  lastSeq: number;
}

/** 진행자가 요청하는 명령 본문 (검증 전) */
export type GameCommandBody =
  | { type: 'BOARD'; participantId: ParticipantId }
  | { type: 'UNBOARD'; participantId: ParticipantId }
  | { type: 'START_GAME' }
  | { type: 'START_STAGE'; stageId: StageId } // 다음 스테이지 브리핑 시작 (평소: 단계 사이 로비에서, 복구: 진행 중 수동)
  /** 단계 사이 로비의 오른쪽 입구로 개별 입장 (참가자 본인 기기만, 서버 participant-join이 기록). 공유 진행은 바꾸지 않는다 */
  | { type: 'ENTER_STAGE'; participantId: ParticipantId }
  | { type: 'SELECT_QUESTION'; questionId: QuestionId } // select 스테이지에서 문제 선택
  | { type: 'REVEAL_HINT' }
  | { type: 'REVEAL_ANSWER' }
  | { type: 'HIDE_ANSWER'; questionId: QuestionId } // 잘못 공개한 정답 되돌리기 (D5). EXP는 그대로
  | { type: 'BEGIN_STAGE' } // 미션 브리핑 후 '게임 시작'
  | { type: 'SOLVE_CLUE'; questionId: QuestionId; participantId: ParticipantId | null } // 십자말: 정답 처리(+점수) 또는 점수 없이 공개
  | { type: 'COMPLETE_CROSSWORD' } // 십자말: 모든 낱말이 풀린 뒤 운영자가 완료 (숲길 개방 → 단계 사이 로비)
  | { type: 'GRANT_EXP'; participantId: ParticipantId; roomAward?: RoomAward }
  | { type: 'REVOKE_GRANT'; grantId: number }
  | { type: 'ADJUST_EXP'; participantId: ParticipantId; delta: number }
  | { type: 'NEXT_QUESTION' } // 같은 스테이지 안에서만 이동 (select 스테이지는 보드로 복귀)
  | { type: 'START_TIMER' }
  | { type: 'PAUSE_TIMER' }
  | { type: 'RESET_TIMER'; durationMs?: number }
  | { type: 'FINISH_GAME' }
  | EscapeCommand;

/**
 * commandId: 네트워크 재전송 등으로 같은 명령이 두 번 와도 한 번만 처리하기 위한 고유 ID (선택).
 */
export type GameCommand = GameCommandBody & { commandId?: string };

/**
 * 스테이지 완료 기록 (한 번만): next = 다음 스테이지 진입 정보 (없으면 마지막 스테이지 완료).
 * direct: 다음 스테이지로 바로 들어간다 (2026-11-14 단계 사이 로비 제거: 완료 연출 → 블랙아웃 → 다음 스테이지 도착).
 * direct가 없는 예전 기록은 예전처럼 단계 사이 로비(transit)로 간다 — 이미 진행한 세션을 새로고침해도 같은 상태.
 */
export interface StageClear {
  stageId: StageId;
  next: StageEntry | null;
  direct?: true;
}

/** 스테이지 진입 정보 (검증 시점에 고정) */
export interface StageEntry {
  stageId: StageId;
  toQuestionId: QuestionId | null;
  escape?: true;
  briefing?: true;
}

/** 검증 시점에 계산해 이벤트에 고정하는 값이 있는 명령 */
type DerivedEventBody =
  | { type: 'GRANT_EXP'; participantId: ParticipantId; questionId: QuestionId; amount: number; roomAward?: RoomAward }
  | { type: 'START_GAME'; stageId: StageId; toQuestionId: QuestionId | null; escape?: true; briefing?: true }
  | { type: 'START_STAGE'; stageId: StageId; toQuestionId: QuestionId | null; escape?: true; briefing?: true } // escape: Stage 3 상태 생성
  /**
   * 십자말 정답 처리. amount: 지급 점수(참가자 없으면 0).
   * clears: 예전 로그 호환용(2026-11-13 전에는 마지막 정답에 완료가 함께 기록됨). 지금은 만들지 않고 COMPLETE_CROSSWORD가 완료한다.
   */
  | { type: 'SOLVE_CLUE'; questionId: QuestionId; participantId: ParticipantId | null; amount: number; clears?: StageClear }
  /** 십자말 완료 (모든 낱말이 풀린 뒤 운영자 확인): 완료 + 단계 사이 로비로(next, 없으면 null = 마지막 스테이지 완료). 한 번만 기록된다 */
  | { type: 'COMPLETE_CROSSWORD'; clears: StageClear }
  /**
   * clears: Stage 2(기억의 도서관)의 마지막 문제에서 정답 공개 후 '다음'을 누르면 스테이지 완료 + 다음 스테이지로 (StageClear).
   * 한 번만 기록된다 (Stage 1의 COMPLETE_CROSSWORD와 같은 방식).
   */
  | { type: 'NEXT_QUESTION'; toQuestionId: QuestionId | null; clears?: StageClear }
  | { type: 'START_TIMER'; durationMs: number }
  | { type: 'RESET_TIMER'; durationMs: number }
  | { type: 'ENTER_STAGE'; participantId: ParticipantId; stageId: StageId } // stageId: 입장한 목적지 (검증 시 고정)
  | Extract<EscapeEventBody, { type: 'ESCAPE_INVESTIGATE' | 'ESCAPE_SUBMIT_ANSWER' | 'ESCAPE_MECH' | 'ESCAPE_PHOTO' | 'ESCAPE_ROOM_HINT' | 'ESCAPE_DUO_HINT' }>;

/** 검증을 통과해 로그에 기록되는 이벤트 본문 */
export type GameEventBody =
  | Exclude<GameCommandBody, { type: DerivedEventBody['type'] }>
  | DerivedEventBody;

export type GameEvent = GameEventBody & { seq: number; at: number; commandId?: string };

export type CommandResult =
  | { ok: true; event: GameEvent; duplicate?: boolean } // duplicate: 이미 처리한 commandId
  | { ok: false; error: string };

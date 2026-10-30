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

/** text: 일반 문제 / name: 이름 마스킹 문제(스테이지1) / image: 이미지 문제(스테이지2) */
export type QuestionKind = 'text' | 'name' | 'image';

export interface Question {
  id: QuestionId;
  stageId: StageId;
  kind: QuestionKind;
  prompt: string;
  answer: string; // 진행자 전용. 공개 전에는 공개 상태(PublicView)에 포함되지 않는다.
  difficulty: Difficulty;
  hints?: string[]; // text/image 문제의 단계별 힌트
  imageUrl?: string;
}

/**
 * 스테이지 진행 방식.
 * - sequence: 등록 순서대로 한 문제씩 진행 (Stage 2 4지선다 등)
 * - select: 운영자가 스테이지 안의 문제를 골라 진행 (Stage 1 크로스워드)
 * - escape: 협동 방탈출 (Stage 3, ctx.escape 대본으로 진행, 개인 EXP 없음)
 */
export type StageMode = 'select' | 'sequence' | 'escape';

export interface StageMeta {
  id: StageId;
  title: string;
  subtitle: string;
  mode?: StageMode; // 없으면 sequence
}

export interface GameConfig {
  expByDifficulty: Record<Difficulty, number>;
  expPerLevel: number;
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
  commandIds: Record<string, { seq: number; type: GameCommandBody['type'] }>; // 처리한 commandId (멱등성)
  lastSeq: number;
}

/** 진행자가 요청하는 명령 본문 (검증 전) */
export type GameCommandBody =
  | { type: 'BOARD'; participantId: ParticipantId }
  | { type: 'UNBOARD'; participantId: ParticipantId }
  | { type: 'START_GAME' }
  | { type: 'START_STAGE'; stageId: StageId } // 다음 스테이지로 출발 (D1: 열차 이동은 이때만)
  | { type: 'SELECT_QUESTION'; questionId: QuestionId } // select 스테이지에서 문제 선택
  | { type: 'REVEAL_HINT' }
  | { type: 'REVEAL_ANSWER' }
  | { type: 'HIDE_ANSWER'; questionId: QuestionId } // 잘못 공개한 정답 되돌리기 (D5). EXP는 그대로
  | { type: 'GRANT_EXP'; participantId: ParticipantId }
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

/** 검증 시점에 계산해 이벤트에 고정하는 값이 있는 명령 */
type DerivedEventBody =
  | { type: 'GRANT_EXP'; participantId: ParticipantId; questionId: QuestionId; amount: number }
  | { type: 'START_GAME'; stageId: StageId; toQuestionId: QuestionId | null; escape?: true }
  | { type: 'START_STAGE'; stageId: StageId; toQuestionId: QuestionId | null; escape?: true } // escape: Stage 3 상태 생성
  | { type: 'NEXT_QUESTION'; toQuestionId: QuestionId | null }
  | { type: 'START_TIMER'; durationMs: number }
  | { type: 'RESET_TIMER'; durationMs: number }
  | Extract<EscapeEventBody, { type: 'ESCAPE_INVESTIGATE' | 'ESCAPE_SUBMIT_ANSWER' }>;

/** 검증을 통과해 로그에 기록되는 이벤트 본문 */
export type GameEventBody =
  | Exclude<GameCommandBody, { type: DerivedEventBody['type'] }>
  | DerivedEventBody;

export type GameEvent = GameEventBody & { seq: number; at: number; commandId?: string };

export type CommandResult =
  | { ok: true; event: GameEvent; duplicate?: boolean } // duplicate: 이미 처리한 commandId
  | { ok: false; error: string };

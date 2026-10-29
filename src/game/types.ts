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
}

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

export interface StageMeta {
  id: StageId;
  title: string;
  subtitle: string;
}

export interface GameConfig {
  expByDifficulty: Record<Difficulty, number>;
  expPerLevel: number;
}

/** 게임 규칙 계산에 필요한 정적 데이터 묶음 */
export interface GameContext {
  participants: Participant[];
  questions: Question[];
  stages: StageMeta[];
  config: GameConfig;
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

export interface GameState {
  phase: Phase;
  questionIndex: number; // lobby에서는 -1
  answerRevealed: boolean;
  hintsRevealed: number;
  boarded: Record<ParticipantId, boolean>;
  exp: Record<ParticipantId, number>;
  grants: Grant[];
  lastSeq: number;
}

/** 진행자가 요청하는 명령 (검증 전) */
export type GameCommand =
  | { type: 'BOARD'; participantId: ParticipantId }
  | { type: 'UNBOARD'; participantId: ParticipantId }
  | { type: 'START_GAME' }
  | { type: 'REVEAL_HINT' }
  | { type: 'REVEAL_ANSWER' }
  | { type: 'GRANT_EXP'; participantId: ParticipantId }
  | { type: 'REVOKE_GRANT'; grantId: number }
  | { type: 'ADJUST_EXP'; participantId: ParticipantId; delta: number }
  | { type: 'NEXT_QUESTION' }
  | { type: 'FINISH_GAME' };

/** 검증을 통과해 로그에 기록되는 이벤트. GRANT_EXP는 지급 시점의 문제/금액을 고정 저장한다. */
export type GameEventBody =
  | Exclude<GameCommand, { type: 'GRANT_EXP' }>
  | { type: 'GRANT_EXP'; participantId: ParticipantId; questionId: QuestionId; amount: number };

export type GameEvent = GameEventBody & { seq: number; at: number };

export type CommandResult =
  | { ok: true; event: GameEvent }
  | { ok: false; error: string };

/**
 * [샘플·가상] Stage 3 "사라진 종착역" 대본.
 *
 * ⚠ 이 파일의 모든 내용은 엔진·화면 개발용 가상 데이터다. 실제 교회·멤버 정보가 아니다.
 * - origin 'placeholder' 단서는 확인된 자료(사진·일정·일화)로 교체해야 한다 (isScriptFinal === false).
 * - 디자인 시안 이미지의 예시 값(암호, 날짜 등)은 사용하지 않았다.
 * - 정답이 들어 있으므로 서버 연동 후에는 운영자 전용 콘텐츠로 옮긴다 (ARCHITECTURE.md 14.7).
 */
import type { EscapeScript } from '../game/escapeTypes';

export const STAGE3_SAMPLE_SCRIPT: EscapeScript = {
  id: 'stage3-sample',
  title: '[샘플] 사라진 종착역',
  steps: [
    { id: 'step01', kind: 'travel', title: '열차 이동 (프롤로그)', narration: '구원열차가 마지막 목적지를 향해 출발합니다.' },
    { id: 'step02', kind: 'obstacle', chapterId: 'ch1', title: '첫 번째 장애물', narration: '열차가 멈춰 섭니다. 신호등이 붉게 빛나고 역무원이 보이지 않습니다.' },
    { id: 'step03', kind: 'investigation', chapterId: 'ch1', title: '챕터 1. 사라진 역무원의 기록', narration: '역에 남겨진 흔적을 조사해 신호를 복구할 방법을 찾으세요.' },
    { id: 'step04', kind: 'resolution', chapterId: 'ch1', title: '신호 복구', narration: '신호가 초록색으로 바뀌었습니다.' },
    { id: 'step05', kind: 'travel', title: '열차 이동', narration: '열차가 다시 출발합니다. 앞쪽에 어두운 터널이 보입니다.' },
    { id: 'step06', kind: 'obstacle', chapterId: 'ch2', title: '두 번째 장애물', narration: '거대한 문이 터널을 막고 있습니다. 열쇠 구멍은 보이지 않습니다.' },
    { id: 'step07', kind: 'investigation', chapterId: 'ch2', title: '챕터 2. 봉인된 기억의 터널', narration: '터널에 숨겨진 기억을 조사해 문을 여는 순서를 찾으세요.' },
    { id: 'step08', kind: 'resolution', chapterId: 'ch2', title: '터널 개방', narration: '문양이 빛나며 문이 열립니다.' },
    { id: 'step09', kind: 'travel', title: '열차 이동', narration: '종착역이 가까워집니다. 그러나 마지막 구간에서 모든 신호가 사라집니다.' },
    { id: 'step10', kind: 'obstacle', chapterId: 'ch3', title: '마지막 장애물', narration: '종착역이 눈앞에 있지만 모든 선로가 봉쇄되어 있습니다.' },
    { id: 'step11', kind: 'investigation', chapterId: 'ch3', title: '챕터 3. 종착역의 비밀', narration: '지금까지 발견한 모든 단서를 연결해 종착역의 이름을 되찾으세요.' },
    { id: 'step12', kind: 'ending', title: '종착역 도착', narration: '모든 신호가 회복되고 구원열차가 종착역에 도착합니다.' },
  ],
  chapters: [
    { id: 'ch1', order: 1, title: '사라진 역무원의 기록', obstacle: '고장 난 신호기', difficultyLabel: '초급~중급' },
    { id: 'ch2', order: 2, title: '봉인된 기억의 터널', obstacle: '봉인된 터널 문', difficultyLabel: '중급~상급' },
    { id: 'ch3', order: 3, title: '종착역의 비밀', obstacle: '봉쇄된 종착역', difficultyLabel: '상급~최상급' },
  ],
  objects: [
    { id: 'ch1-clock', chapterId: 'ch1', label: '멈춘 시계', evidenceIds: ['ev-clock'] },
    { id: 'ch1-notebook', chapterId: 'ch1', label: '역무원 수첩', evidenceIds: ['ev-notebook'] },
    { id: 'ch1-timetable', chapterId: 'ch1', label: '운행 시간표', evidenceIds: ['ev-timetable'] },
    { id: 'ch1-bench', chapterId: 'ch1', label: '벤치 위 쪽지', evidenceIds: ['ev-scrap'] },
    { id: 'ch2-photos', chapterId: 'ch2', label: '벽의 사진들', evidenceIds: ['ev-photo-a', 'ev-photo-b', 'ev-photo-c'] },
    { id: 'ch2-poster', chapterId: 'ch2', label: '낡은 포스터', evidenceIds: ['ev-poster'] },
    { id: 'ch2-door', chapterId: 'ch2', label: '터널 문양', evidenceIds: ['ev-door'] },
    { id: 'ch3-map', chapterId: 'ch3', label: '전체 노선도', evidenceIds: ['ev-map'] },
    { id: 'ch3-letter', chapterId: 'ch3', label: '익명의 편지', evidenceIds: ['ev-letter'] },
    { id: 'ch3-device', chapterId: 'ch3', label: '마지막 장치', evidenceIds: ['ev-device'] },
  ],
  evidence: [
    { id: 'ev-clock', chapterId: 'ch1', objectId: 'ch1-clock', title: '멈춘 시계', content: '시계는 9시 20분에 멈춰 있다.', origin: 'story' },
    { id: 'ev-notebook', chapterId: 'ch1', objectId: 'ch1-notebook', title: '역무원 수첩', content: '"역 시계는 늘 20분 늦다. 약속은 진짜 시각에 지킨다."', origin: 'story' },
    { id: 'ev-timetable', chapterId: 'ch1', objectId: 'ch1-timetable', title: '운행 시간표', content: '출발역 → 소망역 → 기억의 터널 → ??역', origin: 'story' },
    { id: 'ev-scrap', chapterId: 'ch1', objectId: 'ch1-bench', title: '찢어진 쪽지', content: '"신호기는 네 자리 숫자를 기다린다. 모든 문은 △에서 시작한다."', origin: 'story' },
    { id: 'ev-photo-a', chapterId: 'ch2', objectId: 'ch2-photos', title: '[임시] 행사 사진 A', content: '[임시·가상] 뒷면에 ○ 표시, 날짜: 첫 번째 행사', origin: 'placeholder' },
    { id: 'ev-photo-b', chapterId: 'ch2', objectId: 'ch2-photos', title: '[임시] 행사 사진 B', content: '[임시·가상] 뒷면에 ☆ 표시, 날짜: 세 번째 행사', origin: 'placeholder' },
    { id: 'ev-photo-c', chapterId: 'ch2', objectId: 'ch2-photos', title: '[임시] 행사 사진 C', content: '[임시·가상] 뒷면에 □ 표시, 날짜: 두 번째 행사', origin: 'placeholder' },
    { id: 'ev-poster', chapterId: 'ch2', objectId: 'ch2-poster', title: '낡은 포스터', content: '"기억은 시간의 순서대로 이어질 때 길이 열린다."', origin: 'story' },
    { id: 'ev-door', chapterId: 'ch2', objectId: 'ch2-door', title: '터널 문양', content: '문에 △ ○ □ ☆ 네 칸이 있다.', origin: 'story' },
    { id: 'ev-roster', chapterId: 'ch2', title: '[임시] 참가자 명단', content: '[임시·가상] 행사 참가자 명단의 일부', origin: 'placeholder' },
    { id: 'ev-map', chapterId: 'ch3', objectId: 'ch3-map', title: '전체 노선도', content: '세 구간이 하나의 선으로 이어져 있다. 마지막 역 이름은 지워져 있다.', origin: 'story' },
    { id: 'ev-letter', chapterId: 'ch3', objectId: 'ch3-letter', title: '익명의 편지', content: '"마지막 역의 이름은 지나온 길의 첫 글자들에 숨어 있다. 문이 열린 순서대로 읽어라."', origin: 'story' },
    { id: 'ev-device', chapterId: 'ch3', objectId: 'ch3-device', title: '마지막 장치', content: '두 칸짜리 글자 입력 장치. 칸 위에 △와 ○가 새겨져 있다.', origin: 'story' },
  ],
  puzzles: [
    {
      id: 'pz-signal', chapterId: 'ch1', type: 'code', title: '신호기 암호', prompt: '신호기에 들어갈 네 자리 숫자는?',
      evidenceIds: ['ev-clock', 'ev-notebook', 'ev-scrap'], acceptedAnswers: ['0940'],
      hints: ['멈춘 시계와 역무원 수첩을 함께 보세요.', '수첩은 역 시계가 실제보다 늦다고 말합니다.', '진짜 시각을 네 자리 숫자로 적어 보세요.'],
      solutionPath: ['시계 9:20 + 수첩 "20분 늦다" → 진짜 시각 9:40', '쪽지 "네 자리 숫자" → 0940'],
    },
    {
      id: 'pz-door', chapterId: 'ch2', type: 'sequence', title: '터널 문양 순서', prompt: '문양을 어떤 순서로 눌러야 할까요?',
      evidenceIds: ['ev-photo-a', 'ev-photo-b', 'ev-photo-c', 'ev-poster', 'ev-door', 'ev-scrap'], acceptedAnswers: ['△○□☆'],
      hints: ['포스터는 순서에 대해 말하고 있습니다.', '사진 뒷면의 표시와 날짜를 함께 보세요.', '챕터 1의 쪽지가 첫 문양을 알려 줍니다.'],
      solutionPath: ['포스터 → 시간 순서', '사진을 날짜순으로 정렬: A(○) → C(□) → B(☆)', '쪽지 "모든 문은 △에서 시작" → 첫 칸 △', '△○□☆'],
    },
    {
      id: 'pz-final', chapterId: 'ch3', type: 'deduction', title: '종착역의 이름', prompt: '마지막 장치에 입력할 두 글자는?',
      evidenceIds: ['ev-map', 'ev-letter', 'ev-device', 'ev-timetable', 'ev-scrap', 'ev-door', 'ev-poster'], acceptedAnswers: ['소기'],
      hints: ['편지는 지나온 길의 첫 글자를 말합니다. 지나온 길은 시간표에 있습니다.', '장치의 △와 ○는 터널 문이 열린 순서를 떠올리게 합니다.', '△는 첫 번째 지나온 곳, ○는 두 번째 지나온 곳입니다.'],
      solutionPath: [
        '노선도: 세 구간, 마지막 역 이름이 지워짐',
        '편지: 이름은 지나온 길의 첫 글자들, 문이 열린 순서대로',
        '시간표(챕터 1): 지나온 곳은 소망역 → 기억의 터널',
        '문양 순서(챕터 2): △ 다음 ○ → 장치 칸 순서 △, ○',
        '△=첫 번째 지나온 곳의 첫 글자 "소", ○=두 번째의 첫 글자 "기" → 소기',
      ],
    },
  ],
};

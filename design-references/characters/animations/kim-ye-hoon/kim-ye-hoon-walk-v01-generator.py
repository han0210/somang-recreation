"""김예훈 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/kim-ye-hoon/v01/kim-ye-hoon-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/김예훈.png (= ROSTER person-028 v01, 2026-11-14
       APPROVED (VISUAL)/QA exceptions, SHA-256 ef72ea26…) 를 pipeline/sources/kim-ye-hoon/kim-ye-hoon-source-v01.png 로
       등록한 같은 바이트 복사본. 승인본은 바꾸지 않음. 반투명 알파는 류수정과 같이 128 후보·시트에서만 0/255)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 다리 시작 줄 101(티셔츠 단 아래), 다리 나누는 x 64(오른쪽 기준), 보폭 ±4px, 든 발 아래 10줄(운동화),
      눈(뒤집기 전 좌표, 안경 렌즈 안쪽만: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(45, 52, 44, 45, 47), (60, 68, 44, 45, 46)]
      승인 그림의 정면 신발(QA 예외로 기록됨)은 그대로 두고 새 발 방향을 만들지 않음.
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/kim-ye-hoon/v01/kim-ye-hoon-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 101, 'split': 64, 'stride': 4, 'lift': 2, 'lift_rows': 10,
    'eyes': [(45, 52, 44, 45, 47), (60, 68, 44, 45, 46)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

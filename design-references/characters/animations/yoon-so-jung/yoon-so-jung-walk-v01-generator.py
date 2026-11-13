"""윤소정 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/yoon-so-jung/v01/yoon-so-jung-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/윤소정.png 를
       pipeline/sources/yoon-so-jung/yoon-so-jung-source-v01.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 다리 시작 줄 115, 다리 나누는 x 63(오른쪽 기준), 보폭 ±2px, 든 발 아래 6줄,
      눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [[46, 54, 40, 41, 42], [61, 72, 38, 39, 41]]
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/yoon-so-jung/v01/yoon-so-jung-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 115, 'split': 63, 'stride': 2, 'lift': 2, 'lift_rows': 6,
    'eyes': [(46, 54, 40, 41, 42), (61, 72, 38, 39, 41)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

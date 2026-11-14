"""안준혁 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/ahn-jun-hyuk/v01/ahn-jun-hyuk-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/안준혁-v01.png (ROSTER person-026 승인본, SHA-256 64c3d217…)를
       pipeline/sources/ahn-jun-hyuk/ahn-jun-hyuk-source-v01.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 다리 시작 줄 109, 다리 나누는 x 63(오른쪽 기준), 보폭 ±4px, 든 발 아래 8줄,
      눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(48, 53, 45, 46, 46), (63, 70, 45, 46, 46)]
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/ahn-jun-hyuk/v01/ahn-jun-hyuk-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 109, 'split': 63, 'stride': 4, 'lift': 2, 'lift_rows': 8,
    'eyes': [(48, 53, 45, 46, 46), (63, 70, 45, 46, 46)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

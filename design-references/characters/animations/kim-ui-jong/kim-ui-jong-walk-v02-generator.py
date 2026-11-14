"""김의종 걷기 시트 v02 (128 기준) — 발 정렬 승인본 기준. 사용자 승인 전.

입력: pipeline/candidates/kim-ui-jong/v02/kim-ui-jong-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/김의종-v01.png (ROSTER 발 정렬 승인, SHA-256 a40f6d4b…)를
       pipeline/sources/kim-ui-jong/kim-ui-jong-source-v02.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 새 색 없음)
이 사람 값: 다리 시작 줄 101, 다리 나누는 x 65(오른쪽 기준), 보폭 ±4px, 든 발 아래 10줄. 눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(46, 55, 47, 48, 49), (62, 74, 46, 47, 48)].
이전 v01(2026-11-12 승인)은 보존만.
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/kim-ui-jong/v02/kim-ui-jong-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 101, 'split': 65, 'stride': 4, 'lift': 2, 'lift_rows': 10,
    'eyes': [(46, 55, 47, 48, 49), (62, 74, 46, 47, 48)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

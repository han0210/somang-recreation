"""안우리 걷기 시트 v02 (128 기준) — 검정 오픈 가디건 승인본(v07) 기준. 사용자 승인 전.

입력: pipeline/candidates/ahn-woo-ri/v02/ahn-woo-ri-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/안우리-v01.png
       (2026-11-14 승인, ROSTER person-014 v07, SHA-256 bb292b21…) 를 pipeline/sources/ahn-woo-ri/ahn-woo-ri-source-v02.png 로
       등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 주름 미디 치마 단(114줄) 아래 다리 시작 줄 115, 다리 나누는 x 64(오른쪽 기준), 보폭 ±2px(짧은 다리 구간 — 윤소정과 같은 값),
      든 발 아래 6줄(로퍼), 눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(48, 54, 42, 43, 45), (61, 72, 41, 42, 44)]
이전 v01(회색 가디건·청바지, approved/안우리.png 기준)은 승인본으로 보존만.
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/ahn-woo-ri/v02/ahn-woo-ri-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 115, 'split': 64, 'stride': 2, 'lift': 2, 'lift_rows': 6,
    'eyes': [(48, 54, 42, 43, 45), (61, 72, 41, 42, 44)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

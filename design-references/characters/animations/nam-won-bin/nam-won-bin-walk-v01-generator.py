"""남원빈 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/nam-won-bin/v01/nam-won-bin-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/남원빈.png (= ROSTER person-025 v01, 2026-11-13 승인,
       SHA-256 1ea865d0…) 를 pipeline/sources/nam-won-bin/nam-won-bin-source-v01.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 긴 원피스 단(119줄) 아래 다리 시작 줄 120, 다리 나누는 x 65(오른쪽 기준), 보폭 ±2px(짧은 다리 구간),
      든 발 아래 5줄(플랫 슈즈), 눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(48, 54, 39, 40, 41), (61, 67, 37, 38, 39)]
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/nam-won-bin/v01/nam-won-bin-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 120, 'split': 65, 'stride': 2, 'lift': 2, 'lift_rows': 5,
    'eyes': [(48, 54, 39, 40, 41), (61, 67, 37, 38, 39)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

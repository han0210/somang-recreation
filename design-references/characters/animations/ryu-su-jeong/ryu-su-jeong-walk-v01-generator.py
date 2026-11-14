"""류수정 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/ryu-su-jeong/v01/ryu-su-jeong-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/류수정.png (ROSTER person-027 시각 승인본, 반투명 알파는 2026-11-14 사용자 허가로 128 후보에서만 0/255 정리, SHA-256 5e4eaed5…)를
       pipeline/sources/ryu-su-jeong/ryu-su-jeong-source-v01.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 다리 시작 줄 109, 다리 나누는 x 65(오른쪽 기준, 붙은 부츠 줄 119부터는 67), 보폭 ±3px, 든 발 아래 7줄,
      눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(45, 55, 41, 42, 44), (61, 70, 41, 42, 44)]
앞쪽(오른쪽 기준 B) 부츠는 승인 그림에서 바닥이 124줄(원근) → 걷기에서도 그대로 둠(늘이기 없음).
내부 탈락 1차: evidence/TEST-REJECTED-internal-walk-v01-attempt1-* (A 부츠 밑창 1픽셀이 B로 나뉘어 지나가는 자세에서 떠 있음).
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/ryu-su-jeong/v01/ryu-su-jeong-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 109, 'split': 65, 'stride': 3, 'lift': 2, 'lift_rows': 7,
    'split_rows': [(119, 67)],
    'eyes': [(45, 55, 41, 42, 44), (61, 70, 41, 42, 44)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

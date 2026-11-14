"""최현근 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/choi-hyun-geun/v01/choi-hyun-geun-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2. 원본 approved/최현근.png (ROSTER person-004 v03 승인본 =
       drafts/person-004-navy-suit-sky-blue-shirt-no-tie-brown-loafers-v03.png 와 같은 바이트, SHA-256 5b4cd647…)를
       pipeline/sources/choi-hyun-geun/choi-hyun-geun-source-v01.png 로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음.
       검토 중인 피부톤 v04 초안(drafts/person-004-choi-hyun-geun-skin-tone-baek-chang-dae-v04.png)은 승인 전이라 쓰지 않음)
처리: scripts/pipeline/walk_sheet.py (공통 규칙: 가로 거울 복사로 오른쪽 기준, 다리만 비스듬히 이동,
      지나가는 자세에서 뒤에 있던 다리를 듦 = 앞으로 걷기, 깜빡임은 눈 칸만 피부색 + 감은 눈 선, 새 색 없음)
이 사람 값: 정장 상의 단 아래 다리 시작 줄 102, 다리 나누는 x 64(오른쪽 기준), 보폭 ±4px, 든 발 아래 8줄(로퍼),
      눈(뒤집기 전 좌표: x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄) [(44, 52, 46, 47, 49), (61, 72, 46, 47, 48)]
내부 탈락 1차: evidence/TEST-REJECTED-internal-walk-v01-attempt1-lower-iris-left.png (깜빡임 때 한쪽 눈 아랫줄 49 어두운 픽셀 남음).
출력: <out> (768×128). 같은 이름이 있으면 실패.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../scripts/pipeline'))
from walk_sheet import build

PARAMS = {
    'base': os.path.join(HERE, '../../pipeline/candidates/choi-hyun-geun/v01/choi-hyun-geun-B128-p64avg-logical-128.png'),
    'mirror': True, 'hip': 102, 'split': 64, 'stride': 4, 'lift': 2, 'lift_rows': 8,
    'eyes': [(44, 52, 46, 47, 49), (61, 72, 46, 47, 48)],
}

if __name__ == '__main__':
    build(PARAMS, sys.argv[1])

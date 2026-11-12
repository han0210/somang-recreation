"""김하선 머리만 (테스트 파생본, 승인 아트 아님) — 게임 기본 캐릭터(chibiWalker) 몸에 얹어 보는 용도.
입력: ../kim-ha-seon-walk-v02-128x128x6.png (승인 원본 → 128 기준 프리셋 → 걷기 시트 v02)의 프레임 0(눈 뜸)·1(깜빡임).
  이 시트는 이미 오른쪽 기준(원본 가로 반전)이다.
처리: 줄 10~68(머리 꼭대기~턱 윤곽)만 잘라낸다. 턱 가운데(x=67)를 가운데로 80px 폭. 크기·색은 그대로 (1:1, 새 색 없음).
출력: 160×59 (80×59 × 2프레임: 0 눈 뜸, 1 깜빡임). 아래 줄 = 턱, 가로 가운데 = 턱 가운데. 같은 이름이 있으면 실패.
"""
import os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'kim-ha-seon-walk-v02-128x128x6.png')
TOP, CHIN, CX, W = 10, 68, 67, 80

def main(out):
    if os.path.exists(out): sys.exit(f'이미 있음: {out}')
    s = Image.open(SRC).convert('RGBA')
    h = CHIN - TOP + 1
    sheet = Image.new('RGBA', (W * 2, h), (0, 0, 0, 0))
    for i in (0, 1):
        crop = s.crop((i * 128 + CX - W // 2, TOP, i * 128 + CX + W // 2, CHIN + 1))
        sheet.alpha_composite(crop, (i * W, 0))
    sheet.save(out)

if __name__ == '__main__':
    main(sys.argv[1])

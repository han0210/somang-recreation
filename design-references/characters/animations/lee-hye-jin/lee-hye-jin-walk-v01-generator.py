"""이혜진(person-012) 걷기 시트 v01 (128 기준) — 테스트 파생본, 승인 아트 아님.

입력: 캐스트 공통 동결 프리셋(cast-b128-p40-v1, 128×128·40색·발 줄 125·높이 116)으로 만든 후보
      pipeline/candidates/lee-hye-jin/v01/lee-hye-jin-B128-p40-logical-128.png
      (원본: approved/이혜진-v13.png (ROSTER 최종 승인본, SHA-256 eb2af248…5d13)를
       pipeline/sources/lee-hye-jin/lee-hye-jin-source-v01.png로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리 (얼굴·머리·옷·몸 비율은 다시 그리지 않음, 전체 늘이기·기울이기·회전 없음, 새 색 없음):
  - 긴 원피스라 다리는 보이지 않는다 → 원피스 아래로 나온 신발(118–125줄)만 좌우로 옮기고, 지나가는 자세에서 한쪽 발을 2줄 든다.
  - 디딤 프레임은 발 위 전체(0–117줄)를 1px 내린다 (최대 1px 출렁임). 발 기준선은 모든 프레임 125줄.
  - 깜빡임: 두 눈의 41–43줄 눈동자·흰자 픽셀을 같은 얼굴 피부색(팔레트에 있는 #fcd4bd)으로 덮고, 40줄 윗눈꺼풀 선은 그대로 둔다.
  - 원본은 이미 오른쪽(보는 사람 기준)을 향한다 → 시트는 뒤집지 않는다 (오른쪽 기준). 왼쪽은 실행 중 가로 반전.
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
  0 대기 · 1 깜빡임 · 2 왼발 디딤 · 3 지나가는 자세 · 4 오른발 디딤 · 5 지나가는 자세
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/lee-hye-jin/v01/lee-hye-jin-B128-p40-logical-128.png')
N = 128
FEET_TOP, FOOT = 118, 125          # 원피스 단 아래 신발·발목 줄, 발 기준선
SPLIT = 65                         # 왼발 x<65 / 오른발 x>=65 (사이 빈 칸 64)
STRIDE, BOB, LIFT = 2, 1, 2
EYES = [(57, 67), (75, 80)]         # 왼눈·오른눈 x 범위 (81 이후는 머리카락)
EYE_ROWS = range(41, 44)
SKIN = (0xfc, 0xd4, 0xbd, 255)

def feet_frame(img, dA, dB, bob, liftA=0, liftB=0):
    src = img.load()
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    # 발 두 개를 따로 옮긴다. 앞으로 나간 발(d가 큰 발)을 나중에 그려 위에 오게 한다
    feet = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    feet.sort(key=lambda f: f[2])
    for x0, x1, d, lift in feet:
        for y in range(FEET_TOP, N):
            for x in range(x0, x1):
                p = src[x, y]
                if p[3] and 0 <= x + d < N: op[x + d, y - lift] = p
    # 발 위(원피스·몸·머리)는 그대로 덮는다 (디딤 때 1px 내림) → 든 발은 원피스 단 아래로 들어간다
    upper = img.crop((0, 0, N, FEET_TOP))
    out.alpha_composite(upper, (0, bob))
    return out

def blink(img):
    out = img.copy(); px = out.load()
    for x0, x1 in EYES:
        for y in EYE_ROWS:
            for x in range(x0, x1 + 1):
                r, g, b, a = px[x, y]
                if a < 128: continue
                dark = r + g + b < 200
                white = (r, g, b) == (0xfc, 0xe2, 0xd2)
                if dark or white: px[x, y] = SKIN
    return out

def main(out_path):
    if os.path.exists(out_path): sys.exit(f'이미 있음: {out_path}')
    b = Image.open(BASE).convert('RGBA')
    assert b.size == (N, N)
    frames = [
        b,                                         # 0 대기
        blink(b),                                  # 1 깜빡임
        feet_frame(b, -STRIDE, STRIDE, BOB),       # 2 왼발 디딤
        feet_frame(b, 0, 0, 0, liftB=LIFT),        # 3 지나가는 자세 (오른발 듦)
        feet_frame(b, STRIDE, -STRIDE, BOB),       # 4 오른발 디딤
        feet_frame(b, 0, 0, 0, liftA=LIFT),        # 5 지나가는 자세 (왼발 듦)
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f, (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

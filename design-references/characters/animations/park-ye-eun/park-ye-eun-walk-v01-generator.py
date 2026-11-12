"""박예은 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/park-ye-eun/v01/park-ye-eun-B128-p64avg-logical-128.png
      (캐스트 공통 승인 설정 cast-b128-p64-avg-v2: 면적평균·64색·128×128·발 줄 125·높이 116.
       원본 approved/박예은.png SHA-256 433e62f2… = ROSTER person-011 v03 승인본을
       pipeline/sources/park-ye-eun/park-ye-eun-source-v01.png로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리 (얼굴·머리·원피스·몸 비율은 다시 그리지 않음, 전체 늘이기·기울이기·회전 없음, 후보 팔레트 밖 색 없음):
  - 후보는 보는 사람 기준 왼쪽을 봄 → 먼저 가로 거울 복사로 오른쪽 기준(+x = 앞)으로 맞춘다.
  - 무릎 원피스 단(110줄) 아래로 보이는 다리·구두(111–125줄)만 움직인다: 111줄 0 → 발끝(125줄) d 로 줄마다 비스듬히.
    다리가 짧아 보폭은 ±3px. 지나가는 자세에서 든 다리의 아래 7줄(119–125, 구두)을 2줄 올린다.
    디딤 프레임은 다리 위 전체(0–110줄, 원피스 포함)를 1px 내림.
  - 앞으로 걷기 (문워크 아님): 2 디딤(B 앞) → 3 뒤에 있던 A를 들고 지나감 → 4 디딤(A 앞) → 5 뒤에 있던 B를 들고 지나감.
  - 깜빡임: 윗눈꺼풀 아래 눈 칸만 눈 옆 피부색으로 덮어 감은 눈 선을 만든다 (두 눈 높이가 달라 눈마다 따로).
    피부색·눈꺼풀 색은 후보 그림의 실제 픽셀에서 가져온다(새 색 없음).
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
  0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦)  (오른쪽 기준에서 x<63 다리 = A)
"""
import os, sys
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/park-ye-eun/v01/park-ye-eun-B128-p64avg-logical-128.png')
N = 128; FOOT = 125; HIP = 111; SPLIT = 63
STRIDE, BOB, LIFT, LIFT_ROWS = 3, 1, 2, 7
# 뒤집기 전 후보 좌표: (x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 덮을 끝 줄)
EYES = [(43, 51, 44, 45, 47), (60, 72, 42, 43, 46)]
SKIN_AT = (56, 48)    # 두 눈 사이 볼 피부
LASH_AT = (48, 44)    # 왼눈 윗눈꺼풀

def blink(img):
    out = img.copy(); px = out.load()
    skin, lash = img.getpixel(SKIN_AT), img.getpixel(LASH_AT)
    assert skin[3] == 255 and lash[3] == 255 and sum(lash[:3]) < 200 and sum(skin[:3]) > 600
    for x0, x1, lash_row, y0, y1 in EYES:
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                if px[x, y][3] >= 128: px[x, y] = skin
            r, g, b, a = px[x, lash_row]
            greyish = abs(r - g) < 25 and abs(g - b) < 25 and r > 90
            if a >= 128 and (greyish or r + g + b > 480): px[x, lash_row] = lash
    return out

def leg_frame(img, dA, dB, bob, liftA=0, liftB=0):
    src = img.load()
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    legs = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    legs.sort(key=lambda l: l[2])   # 뒤쪽 다리 먼저, 앞다리를 나중에
    for x0, x1, d, lift in legs:
        for y in range(HIP, N):
            off = round(d * (y - HIP) / (FOOT - HIP))
            ny = y - (lift if y > FOOT - LIFT_ROWS else 0)
            for x in range(x0, x1):
                p = src[x, y]
                if p[3] and 0 <= x + off < N: op[x + off, ny] = p
    out.alpha_composite(img.crop((0, 0, N, HIP)), (0, bob))
    return out

def main(out_path):
    if os.path.exists(out_path): sys.exit(f'이미 있음: {out_path}')
    src = Image.open(BASE).convert('RGBA')
    assert src.size == (N, N)
    b = ImageOps.mirror(src)
    frames = [
        b,
        ImageOps.mirror(blink(src)),
        leg_frame(b, -STRIDE, STRIDE, BOB),
        leg_frame(b, 0, 0, 0, liftA=LIFT),
        leg_frame(b, STRIDE, -STRIDE, BOB),
        leg_frame(b, 0, 0, 0, liftB=LIFT),
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f, (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

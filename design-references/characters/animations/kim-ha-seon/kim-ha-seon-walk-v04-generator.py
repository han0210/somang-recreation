"""김하선 걷기 시트 v04 (128 기준) — 테스트 파생본, 승인 아트 아님.

2026-11-12 사용자 요청 "김하선도 적용": 이혜진 v03과 같은 도트 강도 완화를 김하선에도 적용.
v02 대비 바뀐 점:
  - 입력 후보를 새 캐스트 설정 cast-b128-p64-avg-v2 (면적평균 샘플링·64색, 사용자 선택 C)로 바꿈.
  - 깜빡임: 64색 면적평균 후보는 눈 픽셀에 중간색이 많아 v02의 색 판별 방식으로는 점이 남는다 →
    눈 칸(윗눈꺼풀 아래: 원본 기준 왼눈 51–53줄, 오른눈 49–52줄)을 얼굴 피부색으로 덮고, 윗눈꺼풀 줄(50줄 / 48줄)의 밝은·회색 흰자만 눈꺼풀 색으로 이어 감은 눈 선을 만든다.
  - 다리 움직임(문워크 아님: 지나가는 자세에서 뒤에 있던 발을 든다)은 v02와 같다.

입력: pipeline/candidates/kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png
      (원본 approved/김하선.png SHA-256 48a5854c… 를 pipeline/sources/kim-ha-seon/kim-ha-seon-source-v01.png로 등록한 같은 바이트 복사본)
처리: 다리·발 픽셀만 이동(디딤 프레임은 상체 1px 내림), 눈 픽셀만 감은 눈으로. 후보 팔레트 밖 색 없음.
      6프레임 모두 가로 반전 → 오른쪽 기준 시트 (원본은 왼쪽을 봄).
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png')
N = 128; FOOT = 125; HIP = 101; SPLIT = 64   # 다리 시작 줄, 왼다리 x<64 / 오른다리 x>=64
STRIDE = 4; BOB = 1; LIFT = 2; LIFT_ROWS = 10  # 디딤 때 발끝 가로 이동, 상체 내림, 지나가는 자세에서 뒷발 들기
# 뒤집기 전 후보 좌표: (x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 덮을 끝 줄). 두 눈 높이가 달라 눈마다 따로 둔다
EYES = [(44, 53, 50, 51, 53), (61, 73, 48, 49, 52)]
SKIN = (0xfc, 0xd3, 0xb6, 255)   # 후보 팔레트의 얼굴 피부색
LASH = (0x0c, 0x0b, 0x0c, 255)   # 후보 팔레트의 눈꺼풀 색

def leg_frame(img, dA, dB, bob, liftA=0, liftB=0):
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    def place(x0, x1, d, lift):
        src = img.load()
        for y in range(HIP, N):
            off = round(d * (y - HIP) / (FOOT - HIP))   # 엉덩이 0 → 발끝 d (다리만 비스듬히, 몸 전체 아님)
            ny = y - (lift if y > FOOT - LIFT_ROWS else 0)
            for x in range(x0, x1):
                p = src[x, y]
                if p[3] and 0 <= x + off < N: op[x + off, ny] = p
    # 뒤로 간 다리를 먼저, 앞다리를 나중에 (겹치면 앞다리가 위)
    legs = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    legs.sort(key=lambda l: -l[2])  # 원본 방향에서 앞 = 왼쪽(-x) → d가 큰 것이 뒤
    for l in legs: place(*l)
    out.alpha_composite(img.crop((0, 0, N, HIP)), (0, bob))
    return out

def blink(img):
    out = img.copy(); px = out.load()
    for x0, x1, lash_row, y0, y1 in EYES:
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                if px[x, y][3] >= 128: px[x, y] = SKIN
            r, g, b, a = px[x, lash_row]
            greyish = abs(r - g) < 25 and abs(g - b) < 25 and r > 90
            if a >= 128 and (greyish or r + g + b > 480): px[x, lash_row] = LASH   # 눈꺼풀 줄에 걸친 흰자만
    return out

def main(out_path):
    if os.path.exists(out_path): sys.exit(f'이미 있음: {out_path}')
    b = Image.open(BASE).convert('RGBA')
    assert b.size == (N, N)
    frames = [
        b,                                    # 0 대기
        blink(b),                             # 1 깜빡임
        leg_frame(b, -STRIDE, STRIDE, BOB),   # 2 왼발 디딤
        leg_frame(b, 0, 0, 0, liftB=LIFT),    # 3 지나가는 자세
        leg_frame(b, STRIDE, -STRIDE, BOB),   # 4 오른발 디딤
        leg_frame(b, 0, 0, 0, liftA=LIFT),    # 5 지나가는 자세
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f.transpose(Image.FLIP_LEFT_RIGHT), (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

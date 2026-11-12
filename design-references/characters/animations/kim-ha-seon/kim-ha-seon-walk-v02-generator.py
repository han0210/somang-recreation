"""김하선 걷기 시트 v02 (128 기준) — 테스트 파생본, 승인 아트 아님.

입력: 캐스트 공통 동결 프리셋(cast-b128-p40-v1, 128×128·40색·발 줄 125·높이 116)으로 만든 후보
      pipeline/candidates/kim-ha-seon/v01/kim-ha-seon-B128-p40-logical-128.png
      (원본: approved/김하선.png를 pipeline/sources/kim-ha-seon/kim-ha-seon-source-v01.png로 등록한 같은 바이트 복사본)
처리: 다리·발 픽셀만 이동(디딤 프레임은 상체 1px 내림), 깜빡임은 눈 픽셀만 감은 눈으로. 새 색을 만들지 않는다(기존 팔레트 색만).
      6프레임 모두 가로 반전 → 오른쪽 기준 시트 (원본은 왼쪽을 봄).
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
"""
import os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/kim-ha-seon/v01/kim-ha-seon-B128-p40-logical-128.png')
N = 128; FOOT = 125; HIP = 101; SPLIT = 64   # 다리 시작 줄, 왼다리 x<64 / 오른다리 x>=64
STRIDE = 4; BOB = 1; LIFT = 2; LIFT_ROWS = 10  # 디딤 때 발끝 가로 이동, 상체 내림, 지나가는 자세에서 뒷발 들기
EYES = [(44, 54), (62, 73)]; EYE_ROWS = range(49, 54); LASH_ROW = 51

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
    def is_eye(p):
        r, g, b, a = p
        if a < 128: return False
        dark = r + g + b < 200
        white_grey = abs(r - g) < 20 and abs(g - b) < 20 and r > 150   # 흰자·회색
        iris = r < 90 and g < 90 and b < 90
        return dark or white_grey or iris or (r > 240 and g > 230 and b > 220)
    lash = (0x0b, 0x0a, 0x0c, 255)
    for x0, x1 in EYES:
        for x in range(x0, x1):
            col = [y for y in EYE_ROWS if is_eye(px[x, y])]
            if not col: continue
            skin = (0xfc, 0xd3, 0xb6, 255)   # 얼굴 기본 피부색 (기존 팔레트 색)
            for y in col: px[x, y] = skin
            px[x, LASH_ROW] = lash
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

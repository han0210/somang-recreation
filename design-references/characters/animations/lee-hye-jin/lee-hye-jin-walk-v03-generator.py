"""이혜진 걷기 시트 v03 (128 기준) — 테스트 파생본, 승인 아트 아님.

v02 대비 바뀐 점 (2026-11-12 사용자 피드백):
  1) 문워크 수정 — 지나가는 자세에서 "방금 앞에 디딘 발"이 아니라 "뒤에 있던 발"을 든다.
     2 (B 앞·A 뒤 디딤) → 3 (A 들고 앞으로 지나감) → 4 (A 앞·B 뒤 디딤) → 5 (B 들고 앞으로 지나감).
     디딘 발은 몸 아래에서 뒤로 밀리고(+2 → 0 → -2), 든 발만 앞으로 나간다 → 앞으로 걷는 것으로 읽힌다.
  2) 도트 강도 완화 — 입력 후보를 새 캐스트 설정 cast-b128-p64-avg-v2 (면적평균 샘플링·64색, 사용자 선택 C)로 바꿈.

입력: pipeline/candidates/lee-hye-jin/v02/lee-hye-jin-B128-p64avg-logical-128.png
      (원본 approved/이혜진.png SHA-256 5e942cca… 를 pipeline/sources/lee-hye-jin/lee-hye-jin-source-v02.png로 등록한 같은 바이트 복사본)
처리 (얼굴·머리·옷·몸 비율은 다시 그리지 않음, 전체 늘이기·기울이기·회전 없음, 후보 팔레트 밖 색 없음):
  - 원피스 단 아래 발목·신발(120–125줄)만 좌우 ±2px, 지나가는 자세에서 든 발 2줄 위로(윗부분은 원피스 단 아래로 숨음).
  - 디딤 프레임은 발 위(0–119줄)를 1px 내림 (최대 1px 출렁임). 발 기준선은 모든 프레임 125줄.
  - 깜빡임: 윗눈꺼풀 아래 눈 칸(왼눈 x45–54·44–46줄, 오른눈 x61–71·44–45줄)을 눈 주변 피부색 #fcd5ba로 덮고,
    윗눈꺼풀 줄(43줄)의 밝은 흰자 픽셀만 눈꺼풀 색 #110f0f로 이어 감은 눈 선을 만든다.
  - 후보는 왼쪽을 봄 → 6프레임 모두 가로 거울 복사로 오른쪽 기준 시트. 왼쪽 이동은 실행 중 같은 프레임 반전.
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
  0 대기 · 1 깜빡임 · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦)
  (시트 기준 x가 작은 쪽 신발 = A(뒤쪽 화면 왼편), 큰 쪽 = B)
"""
import os, sys
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/lee-hye-jin/v02/lee-hye-jin-B128-p64avg-logical-128.png')
N = 128
FEET_TOP, FOOT = 120, 125
SPLIT = 64
STRIDE, BOB, LIFT = 2, 1, 2
EYES_SRC = [(45, 54, 44, 46), (61, 71, 44, 45)]   # 뒤집기 전 후보 좌표 (x0, x1, y0, y1)
LASH_ROW = 43
SKIN = (0xfc, 0xd5, 0xba, 255)
LASH = (0x11, 0x0f, 0x0f, 255)

def blink(img):
    out = img.copy(); px = out.load()
    for x0, x1, y0, y1 in EYES_SRC:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if px[x, y][3] >= 128: px[x, y] = SKIN
        for x in range(x0, x1 + 1):
            r, g, b, a = px[x, LASH_ROW]
            if a >= 128 and r + g + b > 480: px[x, LASH_ROW] = LASH   # 눈꺼풀 줄에 걸친 흰자만
    return out

def feet_frame(img, dA, dB, bob, liftA=0, liftB=0):
    src = img.load()
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    feet = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    feet.sort(key=lambda f: f[2])   # 앞쪽(d 큰) 발을 나중에
    for x0, x1, d, lift in feet:
        for y in range(FEET_TOP, N):
            for x in range(x0, x1):
                p = src[x, y]
                if p[3] and 0 <= x + d < N: op[x + d, y - lift] = p
    out.alpha_composite(img.crop((0, 0, N, FEET_TOP)), (0, bob))
    return out

def main(out_path):
    if os.path.exists(out_path): sys.exit(f'이미 있음: {out_path}')
    src = Image.open(BASE).convert('RGBA')
    assert src.size == (N, N)
    b = ImageOps.mirror(src)
    frames = [
        b,
        ImageOps.mirror(blink(src)),
        feet_frame(b, -STRIDE, STRIDE, BOB),        # 2 디딤: B 앞, A 뒤
        feet_frame(b, 0, 0, 0, liftA=LIFT),         # 3 지나감: 뒤에 있던 A를 들고 앞으로
        feet_frame(b, STRIDE, -STRIDE, BOB),        # 4 디딤: A 앞, B 뒤
        feet_frame(b, 0, 0, 0, liftB=LIFT),         # 5 지나감: 뒤에 있던 B를 들고 앞으로
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f, (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

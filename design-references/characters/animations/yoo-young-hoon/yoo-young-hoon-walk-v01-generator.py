"""유영훈 걷기 시트 v01 (128 기준) — 테스트 파생본. 사용자 승인 전.

입력: pipeline/candidates/yoo-young-hoon/v01/yoo-young-hoon-B128-p64avg-logical-128.png
      (캐스트 공통 설정 cast-b128-p64-avg-v2: 면적평균·64색·128×128·발 줄 125·높이 116.
       원본 approved/유영훈.png SHA-256 05348f38… = ROSTER test1 v07 승인본을
       pipeline/sources/yoo-young-hoon/yoo-young-hoon-source-v01.png로 등록한 같은 바이트 복사본. 승인본은 바꾸지 않음)
처리 (얼굴·머리·안경·정장·몸 비율은 다시 그리지 않음, 전체 늘이기·기울이기·회전 없음, 후보 팔레트 밖 색 없음):
  - 후보는 보는 사람 기준 왼쪽을 봄 → 먼저 가로 거울 복사로 오른쪽 기준(+x = 앞)으로 맞춘다.
  - 바지 다리(103줄 아래)만 움직인다: 엉덩이(103줄) 0 → 발끝(125줄) d 로 줄마다 비스듬히 옮김 (다리만, 몸 전체 아님).
    지나가는 자세에서 든 다리는 아래 10줄(116–125)을 2줄 올린다. 디딤 프레임은 다리 위 전체(0–102줄)를 1px 내림.
  - 앞으로 걷기 (문워크 아님): 2 디딤(B 앞) → 3 뒤에 있던 A를 들고 지나감 → 4 디딤(A 앞) → 5 뒤에 있던 B를 들고 지나감.
    디딘 발은 몸 아래에서 뒤로 밀리고, 든 발만 앞으로 간다.
  - 깜빡임 없음: 승인 그림의 눈이 이미 감은 듯 웃는 눈(∩ 모양)이라 깜빡임을 그리면 표정이 바뀐다 →
    프레임 1은 프레임 0과 같다 (사용자 확인 필요 사항으로 보고).
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
  0 대기 · 1 깜빡임 자리(대기와 같음) · 2 디딤(B 앞) · 3 지나감(A 듦) · 4 디딤(A 앞) · 5 지나감(B 듦)
  (오른쪽 기준 시트에서 x<63 다리 = A, x≥63 다리 = B)
"""
import os, sys
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/yoo-young-hoon/v01/yoo-young-hoon-B128-p64avg-logical-128.png')
N = 128; FOOT = 125; HIP = 103; SPLIT = 63
STRIDE, BOB, LIFT, LIFT_ROWS = 4, 1, 2, 10

def leg_frame(img, dA, dB, bob, liftA=0, liftB=0):
    src = img.load()
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    legs = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    legs.sort(key=lambda l: l[2])   # 뒤쪽(d 작은) 다리 먼저, 앞다리를 나중에 (겹치면 앞다리가 위)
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
        b.copy(),                                   # 1 깜빡임 없음 (∩ 웃는 눈)
        leg_frame(b, -STRIDE, STRIDE, BOB),         # 2 디딤: B 앞, A 뒤
        leg_frame(b, 0, 0, 0, liftA=LIFT),          # 3 지나감: 뒤에 있던 A를 들고 앞으로
        leg_frame(b, STRIDE, -STRIDE, BOB),         # 4 디딤: A 앞, B 뒤
        leg_frame(b, 0, 0, 0, liftB=LIFT),          # 5 지나감: 뒤에 있던 B를 들고 앞으로
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f, (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

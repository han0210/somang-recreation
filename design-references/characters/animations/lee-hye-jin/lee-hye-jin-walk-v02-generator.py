"""이혜진 걷기 시트 v02 (128 기준) — 테스트 파생본, 승인 아트 아님.

2026-11-12: 사용자가 새로 저장한 승인본 approved/이혜진.png (2026-11-11 저장, 1174×1339 RGBA,
SHA-256 5e942cca4792142f3d599946097a59b89b464ee8c2660853d004517cdbd2a22f — 아이보리 코트·검정 롱원피스·베이지 플랫)
로 다시 만든다. 이 바이트는 ROSTER의 person-022 v02 승인본과 같다. v01 시트(이전 v13 원본 기반)는 그대로 보존.

입력: 캐스트 공통 동결 프리셋(cast-b128-p40-v1, 128×128·40색·발 줄 125·높이 116)으로 같은 원본에서 이미 만든 후보
      pipeline/candidates/person-022/v02/person-022-B128-p40-logical-128.png
      (원본 pipeline/sources/person-022/person-022-source-v02.png = approved/이혜진.png 와 같은 바이트, report.json 확인)
처리 (얼굴·머리·옷·몸 비율은 다시 그리지 않음, 전체 늘이기·기울이기·회전 없음, 새 색 없음):
  - 긴 코트·원피스라 다리는 보이지 않는다 → 원피스 단 아래 발목·신발(120–125줄)만 좌우로 옮기고,
    지나가는 자세에서 한쪽 발을 2줄 든다 (든 발 윗부분은 원피스 단 아래로 들어간다).
  - 디딤 프레임은 발 위 전체(0–119줄)를 1px 내린다 (최대 1px 출렁임). 발 기준선은 모든 프레임 125줄.
  - 깜빡임: 두 눈의 눈동자·흰자 픽셀(윗눈꺼풀 아래 줄)만 눈 옆 피부색(후보 팔레트의 #fccfb1)으로 덮고
    윗눈꺼풀 선(43줄)은 남기되, 그 줄에 걸친 흰자 2px만 옆 눈꺼풀 선 색(#110e0e)으로 이어 감은 눈 선을 만든다.
  - 후보는 보는 사람 기준 왼쪽을 본다 → 6프레임 모두 가로로만 뒤집어 오른쪽 기준 시트로 만든다
    (픽셀을 그대로 거울 복사, 색·크기 변화 없음). 왼쪽 이동은 실행 중 같은 프레임을 다시 가로 반전.
출력: <out> (768×128, 128×128 × 6). 같은 이름이 있으면 실패.
  0 대기 · 1 깜빡임 · 2 왼발 디딤 · 3 지나가는 자세(오른발 듦) · 4 오른발 디딤 · 5 지나가는 자세(왼발 듦)
  (발 이름은 v01과 같은 규칙: 시트 기준 x가 작은 쪽 신발 = A, 큰 쪽 = B. 2는 B가 앞, 4는 A가 앞)
"""
import os, sys
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.join(HERE, '../../pipeline/candidates/person-022/v02/person-022-B128-p40-logical-128.png')
N = 128
FEET_TOP, FOOT = 120, 125          # 원피스 단 아래 발목·신발 줄, 발 기준선
SPLIT = 64                         # (뒤집은 뒤) 발 A x<64 / 발 B x>=64
STRIDE, BOB, LIFT = 2, 1, 2
# 뒤집기 전 후보 좌표 기준 눈 상자 (x0, x1, y0, y1), 윗눈꺼풀 43줄은 남긴다
EYES_SRC = [(46, 53, 44, 46), (61, 72, 44, 45)]
SKIN = (0xfc, 0xcf, 0xb1, 255)
LASH_ROW = 43
LASH = (0x11, 0x0e, 0x0e, 255)
EYE_WHITES = {(0xd4, 0xbe, 0xa5), (0xfb, 0xed, 0xdd)}
SKIN_KEEP = {(0xfc, 0xcf, 0xb1), (0xfd, 0xda, 0xc1), (0xfd, 0xd8, 0xbd), (0xfc, 0xd6, 0xbc), (0xfc, 0xd5, 0xba),
             (0xfc, 0xd7, 0xbc), (0xf2, 0xca, 0xad), (0xf5, 0xb3, 0x8f), (0xdd, 0x94, 0x6e)}

def blink(img):
    out = img.copy(); px = out.load()
    for x0, x1, y0, y1 in EYES_SRC:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                r, g, b, a = px[x, y]
                if a >= 128 and (r, g, b) not in SKIN_KEEP: px[x, y] = SKIN
    # 윗눈꺼풀 줄(43줄)에 걸친 흰자(밝은 색)는 옆 눈꺼풀 선과 같은 어두운 색(팔레트 #110e0e)으로 이어 감은 눈 선을 만든다
    for x0, x1, _, _ in EYES_SRC:
        for x in range(x0, x1 + 1):
            r, g, b, a = px[x, LASH_ROW]
            if a >= 128 and (r, g, b) in EYE_WHITES: px[x, LASH_ROW] = LASH
    return out

def feet_frame(img, dA, dB, bob, liftA=0, liftB=0):
    src = img.load()
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    op = out.load()
    feet = [(0, SPLIT, dA, liftA), (SPLIT, N, dB, liftB)]
    feet.sort(key=lambda f: f[2])   # 앞으로 나간 발(d가 큰 발)을 나중에 그린다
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
    idle_src, blink_src = src, blink(src)
    b = ImageOps.mirror(idle_src)          # 오른쪽 기준으로 가로 반전 (거울 복사)
    frames = [
        b,
        ImageOps.mirror(blink_src),
        feet_frame(b, -STRIDE, STRIDE, BOB),
        feet_frame(b, 0, 0, 0, liftB=LIFT),
        feet_frame(b, STRIDE, -STRIDE, BOB),
        feet_frame(b, 0, 0, 0, liftA=LIFT),
    ]
    sheet = Image.new('RGBA', (N * 6, N), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.alpha_composite(f, (i * N, 0))
    sheet.save(out_path)

if __name__ == '__main__':
    main(sys.argv[1])

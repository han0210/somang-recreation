"""승인 캐릭터 걷기 시트 공통 생성기 (128 기준, 2026-11-13). 사람별 생성 스크립트(animations/<id>/<id>-walk-vNN-generator.py)가 쓴다.

규칙 (CHARACTER_MASTER·이전 파일럿과 같음 — 얼굴·머리·옷·비율은 다시 그리지 않는다, 새 색을 만들지 않는다):
  - mirror=True: 왼쪽을 보는 후보를 가로 거울 복사로 오른쪽 기준 시트로 만든다 (왼쪽 이동은 실행 중 반전).
  - 다리: hip 줄 아래만 움직인다. hip 0 → 발끝(125줄) d 로 줄마다 비스듬히 (몸 전체 늘이기·기울이기 없음).
    split 왼쪽 = 다리 A, 오른쪽 = 다리 B (오른쪽 기준 좌표). 디딤 프레임은 hip 위 전체를 1px 내린다.
    split_rows=[(y, x), ...] (선택, 2026-11-14): y줄부터 아래는 나누는 x를 x로 바꾼다 (붙은 신발처럼 줄마다 경계가 다를 때). 없으면 기존과 같다.
  - 앞으로 걷기: 2 디딤(B 앞) → 3 뒤에 있던 A를 lift 줄 듦 → 4 디딤(A 앞) → 5 뒤에 있던 B를 듦 (문워크 아님).
  - 깜빡임(blink=True): eyes 각 칸 (x0, x1, 윗눈꺼풀 줄, 덮을 첫 줄, 끝 줄, 뒤집기 전 좌표)의 눈 픽셀을 볼 피부색으로 덮고,
    윗눈꺼풀 줄의 어두운 픽셀 사이를 그 줄의 가장 어두운 색으로 이어 감은 눈 선 하나로 만든다.
    피부·눈꺼풀 색은 후보 그림에 있는 픽셀에서 고른다. blink=False면 프레임 1 = 프레임 0 (감은 눈 그림 등).
  - 출력 파일이 이미 있으면 실패한다 (덮어쓰지 않음).
"""
import os, sys
from collections import Counter
from PIL import Image, ImageOps
N=128; FOOT=125; BOB=1
def pick_skin(img):
    px=img.load(); c=Counter()
    for y in range(50,55):
        for x in range(50,67):
            r,g,b,a=px[x,y]
            if a==255 and r>230 and g>170 and b>130 and r>g>b: c[(r,g,b,a)]+=1
    return c.most_common(1)[0][0]
def blink(img, eyes):
    out=img.copy(); px=out.load(); skin=pick_skin(img)
    for x0,x1,lr,y0,y1 in eyes:
        lash=min((px[x,lr] for x in range(x0,x1+1) if px[x,lr][3]==255), key=lambda p:sum(p[:3]))
        assert sum(lash[:3])<250, lash
        for x in range(x0,x1+1):
            for y in range(y0,y1+1):
                if px[x,y][3]>=128: px[x,y]=skin
        # 윗눈꺼풀 줄: 가장 왼쪽~오른쪽 어두운 픽셀 사이를 눈꺼풀 색으로 이어 감은 눈 선 하나로 만든다
        dark=[x for x in range(x0,x1+1) if px[x,lr][3]>=128 and sum(px[x,lr][:3])<300]
        if dark:
            for x in range(min(dark),max(dark)+1): px[x,lr]=lash
    return out
def split_at(split, split_rows, y):
    x=split
    for y0,x0 in sorted(split_rows or []):
        if y>=y0: x=x0
    return x
def leg_frame(img, hip, split, dA, dB, bob, lift_rows, liftA=0, liftB=0, split_rows=None):
    src=img.load(); out=Image.new('RGBA',(N,N),(0,0,0,0)); op=out.load()
    legs=sorted([('A',dA,liftA),('B',dB,liftB)], key=lambda l:l[1])
    for side,d,lift in legs:
        for y in range(hip,N):
            off=round(d*(y-hip)/(FOOT-hip)); ny=y-(lift if y>FOOT-lift_rows else 0)
            sx=split_at(split,split_rows,y); x0,x1=(0,sx) if side=='A' else (sx,N)
            for x in range(x0,x1):
                p=src[x,y]
                if p[3] and 0<=x+off<N: op[x+off,ny]=p
    out.alpha_composite(img.crop((0,0,N,hip)),(0,bob)); return out
def build(p, out_path):
    if os.path.exists(out_path): sys.exit(f'이미 있음: {out_path}')
    src=Image.open(p['base']).convert('RGBA'); assert src.size==(N,N)
    m=(lambda im: ImageOps.mirror(im)) if p.get('mirror',True) else (lambda im: im)
    b=m(src); s=p['stride']; L=p.get('lift',2)
    f1=m(blink(src,p['eyes'])) if p.get('blink',True) else b.copy()
    lf=lambda dA,dB,bob,**k: leg_frame(b,p['hip'],p['split'],dA,dB,bob,p['lift_rows'],split_rows=p.get('split_rows'),**k)
    frames=[b,f1,lf(-s,s,BOB),lf(0,0,0,liftA=L),lf(s,-s,BOB),lf(0,0,0,liftB=L)]
    sheet=Image.new('RGBA',(N*6,N),(0,0,0,0))
    for i,f in enumerate(frames): sheet.alpha_composite(f,(i*N,0))
    sheet.save(out_path)

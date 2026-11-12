"""김하선 걷기 시트 파생본 생성 (테스트 파생본, 승인 아트 아님).
원본 승인 PNG → 64×64 축소(BOX) → 다리·발만 픽셀 이동, 눈만 깜박임 → 좌우 반전(오른쪽 기준) → 384×64 시트.
"""
import os, sys, colorsys
from PIL import Image
H0=os.environ['HOME']
SRC=H0+'/mnt/somang_recreation/design-references/characters/approved/김하선.png'
FOOT=62; HEIGHT=57; HIP=50; SPLIT=32  # 다리 시작 줄, 왼다리 x<32, 오른다리 x>=32

def base():
    im=Image.open(SRC).convert('RGBA')
    a=im.split()[3].point(lambda v:255 if v>=128 else 0)
    crop=im.crop(a.getbbox())
    w=round(crop.width*HEIGHT/crop.height)
    s=crop.resize((w,HEIGHT),Image.BOX)
    can=Image.new('RGBA',(64,64),(0,0,0,0))
    can.alpha_composite(s,((64-w)//2,FOOT-HEIGHT+1))
    # 알파 정리 (로비 snapAlpha와 같은 기준: ≥230 불투명, ≤20 투명)
    px=can.load()
    for y in range(64):
        for x in range(64):
            r,g,b,al=px[x,y]
            if al>=230: px[x,y]=(r,g,b,255)
            elif al<=20: px[x,y]=(0,0,0,0)
    return can

def region(img, box):
    return img.crop(box)

def walk_frame(img, dA, dB, bob, liftA=0, liftB=0):
    """dA/dB: 각 다리 발끝 가로 이동(원본 방향, -는 앞=왼쪽), bob: 상체 세로 이동(+아래), lift: 발 들기(px)"""
    W=64
    out=Image.new('RGBA',(W,64),(0,0,0,0))
    legA=img.crop((0,HIP,SPLIT,64)); legB=img.crop((SPLIT,HIP,W,64))
    def place(leg, x0, d, lift):
        lp=leg.load(); op=out.load()
        for yy in range(leg.height):
            y=HIP+yy
            t=(y-HIP)/(FOOT-HIP)
            off=round(d*t)
            ly= y - (lift if y>=FOOT-6 else 0)
            for xx in range(leg.width):
                p=lp[xx,yy]
                if p[3]==0: continue
                X=x0+xx+off
                if 0<=X<W and 0<=ly<64: op[X,ly]=p
    # 뒤쪽 다리 먼저, 앞쪽 다리 나중 (겹치면 앞다리가 위)
    order=[(legB,SPLIT,dB,liftB),(legA,0,dA,liftA)] if dA<=dB else [(legA,0,dA,liftA),(legB,SPLIT,dB,liftB)]
    for leg,x0,d,l in order: place(leg,x0,d,l)
    upper=img.crop((0,0,W,HIP))
    out.alpha_composite(upper,(0,bob))
    return out

def is_eye(p):
    r,g,b,a=p
    if a<128: return False
    h,l,s=colorsys.rgb_to_hls(r/255,g/255,b/255)
    return l<0.45 or s<0.25

def blink(img):
    out=img.copy(); px=out.load()
    for x0,x1 in [(20,27),(30,37)]:
        lid=None
        for x in range(x0,x1):
            if is_eye(px[x,25]) or is_eye(px[x,26]):
                skin=px[x,27]
                lidc=px[x,24] if is_eye(px[x,24]) else (40,30,28,255)
                px[x,25]=(0x2a,0x1f,0x1c,255)
                px[x,26]=skin
    return out

def main(outdir):
    b=base()
    frames=[
        b,                                  # 0 idle
        blink(b),                           # 1 blink
        walk_frame(b,-2,+2,1),              # 2 left-foot contact (원본 기준 왼다리 앞)
        walk_frame(b,0,0,0,liftB=1),        # 3 passing (뒷발 들기)
        walk_frame(b,+2,-2,1),              # 4 right-foot contact
        walk_frame(b,0,0,0,liftA=1),        # 5 passing
    ]
    sheet=Image.new('RGBA',(384,64),(0,0,0,0))
    for i,f in enumerate(frames):
        sheet.alpha_composite(f.transpose(Image.FLIP_LEFT_RIGHT),(i*64,0))  # 오른쪽 기준으로 정규화
    sheet.save(os.path.join(outdir,'sheet.png'))
    bg=Image.new('RGBA',(384,64),(40,47,69,255)); bg.alpha_composite(sheet)
    bg.resize((384*6,64*6),Image.NEAREST).save(os.path.join(outdir,'sheet-x6.png'))
    face=bg.crop((0,15,128,40)).resize((128*10,25*10),Image.NEAREST); face.save(os.path.join(outdir,'face-x10.png'))
    gifs=[bg.crop((i*64,0,i*64+64,64)).resize((256,256),Image.NEAREST) for i in [2,3,4,5]]
    gifs[0].save(os.path.join(outdir,'walk.gif'),save_all=True,append_images=gifs[1:],duration=120,loop=0)
main(sys.argv[1])

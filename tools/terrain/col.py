import numpy as np, json, sys
from PIL import Image, ImageDraw
from collections import deque
F=dict(np.load('fr.npz'));N=256
g=np.full((N,N),'.',dtype='<U1')
g[F['forest']>.55]='T'
g[(F['cliff']>.42)|(F['edge']>.3)]='#'
g[F['water']>.45]='~'
g[F['lava']>.45]='L'
g[(F['plaza']>.5)]='='
# manual edits file: list of [code,x0,y0,x1,y1]
try:
    for c,x0,y0,x1,y1 in json.load(open('edits.json')):g[y0:y1+1,x0:x1+1]=c
except FileNotFoundError: pass
w,ws=None,None
# remove tiny forest specks
def comps(walk):
    lab=-np.ones((N,N),int);n=0;sizes=[]
    for y in range(N):
        for x in range(N):
            if walk[y,x] and lab[y,x]<0:
                q=deque([(x,y)]);lab[y,x]=n;s=0
                while q:
                    cx,cy=q.popleft();s+=1
                    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                        nx,ny=cx+dx,cy+dy
                        if 0<=nx<N and 0<=ny<N and walk[ny,nx] and lab[ny,nx]<0:lab[ny,nx]=n;q.append((nx,ny))
                sizes.append(s);n+=1
    return lab,sizes
t,ts=comps(g=='T')
for i,s in enumerate(ts):
    if s<10:g[t==i]='.'
bl,bls=comps(g=='#')
for i,s_ in enumerate(bls):
    if s_<7:g[bl==i]='.'
wl,wls=comps(g=='~')
for i,s_ in enumerate(wls):
    if s_<60:g[wl==i]='.'
walk=np.isin(g,['.','=','^'])
lab,sizes=comps(walk)
np.save('grid.npy',g);np.save('comp.npy',lab)
order=np.argsort(sizes)[::-1]
print('components',len(sizes),'largest',[sizes[i] for i in order[:12]])
# render
S=8
ref=Image.open('ref.png').resize((N*S,N*S),Image.NEAREST).convert('RGB')
ov=Image.new('RGBA',ref.size,(0,0,0,0));d=ImageDraw.Draw(ov)
rng=np.random.default_rng(3);pal=[tuple(int(v) for v in rng.integers(40,255,3)) for _ in sizes]
col={'#':(255,0,0,110),'~':(0,60,255,110),'L':(255,140,0,110),'T':(0,90,0,140),'^':(255,255,0,170)}
for y in range(N):
    for x in range(N):
        c=g[y,x]
        if c in col:d.rectangle((x*S,y*S,x*S+S-1,y*S+S-1),fill=col[c])
        elif lab[y,x]>=0 and True:
            d.rectangle((x*S+3,y*S+3,x*S+S-3,y*S+S-3),fill=pal[lab[y,x]]+(255,))
img=Image.alpha_composite(ref.convert('RGBA'),ov)
d=ImageDraw.Draw(img)
for k in range(0,N,16):
    d.line((k*S,0,k*S,N*S),fill=(255,255,255,90));d.line((0,k*S,N*S,k*S),fill=(255,255,255,90))
    for m in range(0,N,16):d.text((k*S+2,m*S+2),f'{k},{m}',fill=(255,255,255,255))
img.save('col_full.png')
for n,(x,y) in {'a':(0,0),'b':(128,0),'c':(0,128),'d':(128,128),'e':(64,64)}.items():
    img.crop((x*S,y*S,(x+128)*S,(y+128)*S)).save(f'col_{n}.png')
# component ids for big ones
for i in order[:40]:
    ys,xs=np.where(lab==i);print(i,sizes[i],'at',int(xs.mean()),int(ys.mean()))

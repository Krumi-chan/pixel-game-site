import numpy as np, json
from PIL import Image
from collections import deque
g=np.load('grid.npy');N=256
walk=lambda c:c in '.=^'
# hub: '=' component containing centre
reg=np.full((N,N),'',dtype='<U1')
def bfs(seed,ok,tag):
    q=deque([seed]);reg[seed[1],seed[0]]=tag
    while q:
        x,y=q.popleft()
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny=x+dx,y+dy
            if 0<=nx<N and 0<=ny<N and not reg[ny,nx] and ok(g[ny,nx]):reg[ny,nx]=tag;q.append((nx,ny))
bfs((127,122),lambda c:c=='=','h')
lab=np.load('lab.npy');S=1254
e=(np.arange(N+1)*S/N).round().astype(int)
def fr(ids):
    m=np.isin(lab,ids).astype(np.float32)
    t=np.add.reduceat(np.add.reduceat(m,e[:-1],0),e[:-1],1)
    p=np.pad(t,6,mode='edge');c=p.cumsum(0).cumsum(1);c=np.pad(c,((1,0),(1,0)));k=13
    return c[k:,k:]-c[:-k,k:]-c[k:,:-k]+c[:-k,:-k]
B=np.stack([fr(v) for v in ([17,19,16],[0,3,8,14],[9,11,10,15],[6,7,12,4])])
lbl=np.array(list('gsvd'))[B.argmax(0)]
reg=np.where(reg=='h','h',lbl)
print({t:int((reg==t).sum()) for t in 'hgsvd'})
# reach check: from hub centre over walkable tiles
seen=np.zeros((N,N),bool);q=deque([(127,122)]);seen[122,127]=1
while q:
    x,y=q.popleft()
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
        nx,ny=x+dx,y+dy
        if 0<=nx<N and 0<=ny<N and not seen[ny,nx] and walk(g[ny,nx]):seen[ny,nx]=1;q.append((nx,ny))
np.save('seen.npy',seen)
for t in 'gsvd':print('reach',t,round(float((seen&(reg==t)).sum()/max(1,((reg==t)&np.isin(g,list('.=^'))).sum())),3))
# biome isolation: block hub, check biome components don't touch
seen2=np.zeros((N,N),bool)
def comp(s):
    q=deque([s]);seen2[s[1],s[0]]=1;tags=set()
    while q:
        x,y=q.popleft();tags.add(reg[y,x])
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny=x+dx,y+dy
            if 0<=nx<N and 0<=ny<N and not seen2[ny,nx] and walk(g[ny,nx]) and reg[ny,nx]!='h':seen2[ny,nx]=1;q.append((nx,ny))
    return tags
bad=[]
for y in range(N):
    for x in range(N):
        if walk(g[y,x]) and reg[y,x]!='h' and not seen2[y,x]:
            t=comp((x,y))
            if len(t)>1:bad.append(((x,y),t))
print('cross-biome leaks',bad[:10])
rows=[''.join(r) for r in g];regs=[''.join(r) for r in reg]
json.dump({'rows':rows,'reg':regs},open('terrain.json','w'))
# liquid mask at source res
lab=np.load('lab.npy');S=1254
wm=np.isin(lab,[18,2]);lm=lab==15
e=(np.arange(N+1)*S/N).round().astype(int)
tile=np.repeat(np.repeat(np.array([[1 if c=='~' else 2 if c=='L' else 0 for c in r] for r in rows]),np.diff(e),0),np.diff(e),1)
img=np.zeros((S,S,4),np.uint8)
img[...,2]=np.where(wm&(tile==1),255,0);img[...,0]=np.where(lm&(tile==2),255,0);img[...,3]=np.where((wm&(tile==1))|(lm&(tile==2)),255,0)
Image.fromarray(img,'RGBA').save('liquid.png')
comp=np.load('comp.npy')
un={}
for y in range(N):
    for x in range(N):
        if walk(g[y,x]) and not seen[y,x]:un.setdefault(int(comp[y,x]),[]).append((x,y))
big=sorted(un.items(),key=lambda kv:-len(kv[1]))[:12]
for k,v in big:
    xs=[p[0] for p in v];ys=[p[1] for p in v];print('unreached',len(v),'bbox',min(xs),min(ys),max(xs),max(ys))

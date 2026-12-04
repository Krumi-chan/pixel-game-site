import numpy as np
from PIL import Image
im=np.asarray(Image.open('ref.png').convert('RGB')).astype(np.float32)
lab=np.load('lab.npy')
L=im.mean(2)
def box(a,r):
    p=np.pad(a,r,mode='edge');c=p.cumsum(0).cumsum(1);c=np.pad(c,((1,0),(1,0)))
    k=2*r+1;return (c[k:,k:]-c[:-k,k:]-c[k:,:-k]+c[:-k,:-k])/(k*k)
m=box(L,4)
# purple-ish dark line: blue > green (purple tint) and darker than local mean
dark=(L<m-10)&(im[:,:,2]>im[:,:,1]-5)
veg=np.isin(lab,[16,17,19,3,2,18])
e=dark&~veg
np.save('edge.npy',e)
out=(np.asarray(Image.open('ref.png').convert('RGB'))*0.6).astype(np.uint8)
out[e]=[255,0,0]
Image.fromarray(out).crop((250,0,900,450)).resize((1300,900),Image.NEAREST).save('edge_snow.png')
# drop small specks (grass tufts), keep long lines
H,W=e.shape;seen=np.zeros_like(e);keep=np.zeros_like(e)
ys,xs=np.nonzero(e)
for y0,x0 in zip(ys,xs):
    if seen[y0,x0]:continue
    st=[(y0,x0)];seen[y0,x0]=1;pts=[]
    while st:
        y,x=st.pop();pts.append((y,x))
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                ny,nx=y+dy,x+dx
                if 0<=ny<H and 0<=nx<W and e[ny,nx] and not seen[ny,nx]:seen[ny,nx]=1;st.append((ny,nx))
    if len(pts)>=25:
        for p in pts:keep[p]=1
d=keep.copy()
for _ in range(2):
    d=d|np.roll(d,1,0)|np.roll(d,-1,0)|np.roll(d,1,1)|np.roll(d,-1,1)
np.save('edged.npy',d)
print(keep.sum(),d.sum())

import numpy as np
from PIL import Image, ImageDraw
im=np.asarray(Image.open('ref.png').convert('RGB')).astype(np.float32)
H,W,_=im.shape
X=im.reshape(-1,3)
rng=np.random.default_rng(1)
K=20
C=X[rng.choice(len(X),K,replace=False)]
S=X[rng.choice(len(X),60000,replace=False)]
for it in range(30):
    d=((S[:,None,:]-C[None])**2).sum(2);l=d.argmin(1)
    for k in range(K):
        m=S[l==k]
        if len(m):C[k]=m.mean(0)
lab=np.empty(len(X),np.int32)
for i in range(0,len(X),200000):
    lab[i:i+200000]=((X[i:i+200000,None,:]-C[None])**2).sum(2).argmin(1)
lab=lab.reshape(H,W)
np.save('lab.npy',lab);np.save('cent.npy',C)
# legend
sw=Image.new('RGB',(400,K*20),'white');g=ImageDraw.Draw(sw)
for k in range(K):
    g.rectangle((0,k*20,30,k*20+18),fill=tuple(int(v) for v in C[k]));g.text((40,k*20+4),f'{k} {tuple(int(v) for v in C[k])} {(lab==k).mean()*100:.1f}%',fill='black')
sw.save('legend.png')

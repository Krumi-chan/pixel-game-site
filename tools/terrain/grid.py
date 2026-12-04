import numpy as np, json
from PIL import Image
lab=np.load('lab.npy');H=W=1254;N=256
CL={'water':[18,2],'lava':[15],'cliff':[1,5,12,4],'forest':[16],'plaza':[13]}
def frac(ids):
    m=np.isin(lab,ids).astype(np.float32)
    e=(np.arange(N+1)*H/N).round().astype(int)
    s=np.add.reduceat(np.add.reduceat(m,e[:-1],0),e[:-1],1)
    cnt=np.outer(np.diff(e),np.diff(e))
    return s/cnt
F={k:frac(v) for k,v in CL.items()}
ed=np.load('edged.npy').astype(np.float32)
e=(np.arange(N+1)*H/N).round().astype(int)
F['edge']=np.add.reduceat(np.add.reduceat(ed,e[:-1],0),e[:-1],1)/np.outer(np.diff(e),np.diff(e))
np.savez('fr.npz',**F)
for k,v in F.items():print(k,(v>.4).mean())

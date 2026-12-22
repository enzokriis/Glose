# En-tête de la fenêtre d’annonce « Verbatim » : le tableau naît du fond brun, grain par grain (pas de dégradé lisse).
# Commande utilisée : python3 fabriquer.py tableau.jpg ../../app/img/annonce-verbatim.webp 265 540
import sys, os, numpy as np
from PIL import Image
src,out=sys.argv[1:3]; d0,d1=[float(v) for v in (sys.argv[3:5] or (250,420))]
W,H=1440,600; U=757.0
im=Image.open(src).convert('RGB'); k=im.width/U                       # unités : tableau large de 757
gx=186*2; im=im.crop((0,int(505*k),int(440*k),int(752*k))).resize((W-gx,H),Image.LANCZOS)
noir=np.array([28,22,19],np.float32)/255
p=np.asarray(im,dtype=np.float32)/255; L=p@np.array([.3,.59,.11],np.float32)
lo,hi=np.percentile(L[:,250:],[1,99.8]); L2=np.clip((L-lo)/(hi-lo),0,1)**.78
st=np.array([[0,28,22,19],[.33,92,48,36],[.62,176,104,74],[.85,226,190,156],[1,250,238,220]],np.float32)
duo=np.stack([np.interp(L2,st[:,0],st[:,i])/255 for i in (1,2,3)],-1).astype(np.float32)
c=np.clip(p*(L2/np.maximum(L,.02))[...,None],0,1)*.8+duo*.2; c=noir*(1-c)*.8+c
A=np.tile(noir,(H,W,1)).astype(np.float32); A[:,gx:]=c
Lf=np.zeros((H,W),np.float32); Lf[:,gx:]=L2
r=np.random.default_rng(43)
def g(n):
    t=r.normal(0,1,(H//n+2,W//n+2)).astype(np.float32); t=np.asarray(Image.fromarray(t).resize((t.shape[1]*n,t.shape[0]*n),Image.BICUBIC))[:H,:W]; return t/t.std()
x=np.arange(W,dtype=np.float32)[None]/2
def pas(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
rampe=pas(d0,d1,x); garde=pas(300,335,x)                          # la lumière (manche, casque) sort la première
yy=np.arange(H,dtype=np.float32)[:,None]/2; garde=garde*(1-pas(262,276,yy)*(1-pas(330,350,x)))   # éclat isolé au bas du dos
seuil=rampe+garde*.55*Lf*(1-rampe)
b=.75*g(2)+.5*g(3)+.3*g(1); b/=b.std()
al=np.clip((seuil*1.7-.35+b*.2*(4*seuil*(1-np.minimum(seuil,1)))),0,1)[...,None]
C=noir*(1-al)+A*al; Lc=C@np.array([.3,.59,.11],np.float32)
n=.8*g(2)+.25*g(3)+.45*g(1); n/=n.std()
amp=.068*(.4+1.76*np.sqrt(np.clip(Lc*(1-Lc),0,1)))
C=np.clip(C+(n*amp)[...,None]*np.array([1,.96,.9],np.float32),0,1)
Image.fromarray((C*255).astype(np.uint8)).save(out,quality=74,method=6); print(os.path.getsize(out)//1024,'Ko')

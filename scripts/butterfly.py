# Paints the Blue Morpho on the home page: one side's wings and a body. The page mirrors the wings.
# Run from the repo root: python3 scripts/butterfly.py (needs numpy, scipy and Pillow)
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.interpolate import splprep, splev
S=6; W,H,OX,OY=204,300,4,150            # units, then the body's position inside the picture
rng=np.random.default_rng(5)
def curve(p,n=700,closed=False,s=0):
    p=np.array(p,float); t,_=splprep(p.T,s=s,per=closed,k=min(3,len(p)-1)); return np.array(splev(np.linspace(0,1,n),t)).T
px=lambda p:[((x+OX)*S,(y+OY)*S) for x,y in p]
def mask(p):
    im=Image.new('L',(W*S,H*S)); ImageDraw.Draw(im).polygon(px(p),fill=255); return np.asarray(im)>0
fore_lead=curve([(0,-14),(26,-44),(62,-80),(104,-111),(146,-132),(178,-141),(193,-138)])
fore_out=curve([(193,-138),(196,-128),(190,-110),(176,-88),(163,-66),(154,-42),(145,-16),(134,6),(120,18)])
k=np.linspace(0,1,len(fore_out)); fore_out[:,0]+=1.5*np.sin(k*np.pi*13)*np.sin(k*np.pi)
fore_back=curve([(120,18),(88,17),(48,8),(0,2)])
hind_top=curve([(0,-6),(40,-4),(84,8),(118,20)])
hind_out=curve([(118,20),(125,36),(126,54),(121,74),(112,94),(101,112),(88,127),(72,137),(56,139),(44,130)])
k=np.linspace(0,1,len(hind_out)); n=np.gradient(hind_out,axis=0); n=np.c_[n[:,1],-n[:,0]]; n/=np.linalg.norm(n,axis=1)[:,None]
hind_out+=n*(2.7*np.abs(np.sin(k*np.pi*6.5))-1.2)[:,None]*np.clip(np.minimum(k,1-k)*9,0,1)[:,None]
hind_in=curve([(44,130),(33,104),(21,70),(9,36),(0,14)])
y,x=np.mgrid[0:H*S,0:W*S]; x=x/S-OX; y=y/S-OY
def dist(line):                          # distance in units from every pixel to a line, and where along it
    im=np.ones((H*S,W*S),bool); lab=np.zeros((H*S,W*S))
    for i,(a,b) in enumerate(px(line)):
        a,b=int(np.clip(a,0,W*S-1)),int(np.clip(b,0,H*S-1)); im[b,a]=False; lab[b,a]=i/len(line)
    d,ix=nd.distance_transform_edt(im,return_indices=True); return d/S,lab[ix[0],ix[1]]
def noise(shape,sig): a=nd.gaussian_filter(rng.standard_normal(shape),sig,mode='wrap'); return a/a.std()
def streaks(cx,cy,fine):                 # soft lines that fan out from the wing root
    t=np.arctan2(y-cy,x-cx+18); r=np.hypot(x-cx+18,y-cy); n=noise((1500,420),(fine,34)); return nd.map_coordinates(n,[(t+np.pi)/(2*np.pi)*1499,r/300*419],order=1,mode='nearest')
step=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
mix=lambda a,b,t:a+(b-a)*t[...,None]
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)])
ramp=lambda t,stops:np.stack([np.interp(t,[s for s,_ in stops],[C(c)[i] for _,c in stops]) for i in range(3)],-1)
def veins(lines):
    im=Image.new('L',(W*S,H*S)); d=ImageDraw.Draw(im)
    for p,w0,w1 in lines:
        c=px(curve(p,120)); 
        for i in range(len(c)-1): d.line([c[i],c[i+1]],fill=255,width=max(1,round((w0+(w1-w0)*i/len(c))*S)))
    return nd.gaussian_filter(np.asarray(im)/255.,S*.19)
soft=noise((H*S,W*S),S*5); blotch=noise((H*S,W*S),S*1.6); grain=noise((H*S,W*S),.8)
def paint(m,base,border,vein,st,ink='070a12'):
    col=base*(1+.075*st[...,None]+.02*blotch[...,None]+.035*grain[...,None])
    col=mix(col,C('06224f'),vein*.92); col=mix(col,C(ink),border); return np.clip(col,0,1)
# hind wing
hm=mask(np.r_[hind_top,hind_out,hind_in]); st=streaks(6,4,3.2); r=np.hypot(x-8,(y-8)*.95)
do,_=dist(hind_out); di,ki=dist(hind_in); dt,_=dist(hind_top)
base=ramp((r+4*soft+5*st)/128,[(0,'c3dfe8'),(.22,'a5dcf0'),(.45,'5ec4ef'),(.68,'2ba0e3'),(.88,'1673c4'),(1,'0f529d')])
bd=1-step(5,14.5,do+.55*blotch+2.6*st+.9*soft); bi=1-step(8,25,di+1.8*st+.5*blotch+5*step(.25,0,ki))
vh=veins([([(6,2),(48,18),(90,28),(121,38)],.75,.4),([(6,4),(44,28),(86,48),(123,60)],.8,.4),([(6,6),(38,36),(76,64),(115,84)],.8,.4),([(6,8),(32,42),(66,80),(104,104)],.8,.4),([(6,10),(27,48),(56,92),(86,124)],.8,.4),([(6,12),(22,52),(44,96),(66,134)],.8,.4)])
hind=paint(hm,base,np.maximum(bd,bi),vh,st)
# fore wing, lying over the hind wing
fm=mask(np.r_[fore_lead,fore_out,fore_back]); st=streaks(2,-4,2.6); r=np.hypot(x-4,y+2)
dl,kl=dist(fore_lead); do,ko=dist(fore_out); db,_=dist(fore_back)
low=step(-1.25,.10,np.arctan2(y+2,x+6))   # paler low on the wing, deeper towards the top edge
t=(r+5*soft+6*st)/205+.30*(1-low)*step(20,90,r)
base=ramp(t,[(0,'b9dbe6'),(.14,'8fd2ee'),(.32,'41b2ec'),(.50,'1a86d6'),(.68,'0e58ae'),(.86,'0a3a80'),(1.1,'082a60')])
wide=13+27*np.clip(1-ko*1.7,0,1)**1.3
bo=1-step(wide*.42,wide*1.22,do+.6*blotch+3.2*st+1.2*soft); bl=1-step(1.6+6*kl**2,7+15*kl**2,dl+.35*blotch+.7*st)
cell=[(4,-10),(40,-40),(78,-62)]
vf=veins([(cell,1.0,.8),([(4,-4),(40,-20),(74,-34)],1.0,.7),([(78,-62),(82,-48),(74,-34)],.8,.6),([(60,-52),(112,-92),(170,-124)],.8,.4),([(78,-62),(126,-88),(180,-110)],.8,.4),([(80,-54),(126,-70),(172,-86)],.75,.4),([(80,-47),(122,-52),(158,-62)],.75,.4),([(74,-34),(114,-33),(151,-38)],.75,.4),([(56,-27),(100,-15),(143,-14)],.75,.4),([(6,-2),(60,0),(132,5)],.75,.4)])
fore=paint(fm,base,np.maximum(bo,bl),vf,st)
sp=np.zeros((H*S,W*S))
for a,b,q in[(184,-126,2.3),(177,-115,1.9),(172,-131,1.6),(166,-103,1.5),(188,-133,1.2),(160,-122,1.2)]: sp=np.maximum(sp,1-step(q*.6,q*1.15,np.hypot((x-a)*.8,y-b)+.25*blotch))
fore=mix(fore,C('dcecf5'),sp*.92)
under=nd.gaussian_filter(fm.astype(float),S*2.2)       # the fore wing shades the hind wing beneath it
hind=hind*(1-.42*under[...,None])
rgb=np.where(fm[...,None],fore,hind); a=nd.gaussian_filter((fm|hm).astype(float),S*.12); fill=nd.distance_transform_edt(~(fm|hm),return_distances=False,return_indices=True); rgb=rgb[fill[0],fill[1]]
Image.fromarray((np.dstack([rgb,a])*255).astype('uint8'),'RGBA').resize((W*3,H*3),Image.LANCZOS).save('public/images/butterfly/wing.webp',quality=88,method=6)
# body: a dark, furry shape with two fine antennae
BW,BH=100,150; y,x=np.mgrid[0:BH*S,0:BW*S]; x=x/S-BW/2; y=y/S-74
fur=nd.gaussian_filter(rng.standard_normal(x.shape),(S*.9,S*.16)); fur/=fur.std()
blob=lambda cy,rx,ry:np.hypot(x/rx,(y-cy)/ry)-1
d=np.minimum.reduce([blob(-33,4.6,5),blob(-16,6.8,14.5),blob(16,4.7,31)]); a=1-step(-.10,.08,d+.05*fur)
lit=np.exp(-((x+1.4)/2.6)**2); body=C('0b0b10')+(.12*lit*(1+.5*fur)+.03*fur)[...,None]*np.array([.75,.85,1.])
body=mix(body,C('c9d6dc'),np.exp(-(((x)/1.5)**2+((y+22)/6.5)**2))*.55)
im=Image.new('L',(BW*S,BH*S)); dr=ImageDraw.Draw(im)
for s in(-1,1):
    c=curve([(s*1.8,-36),(s*7,-48),(s*17,-59),(s*26,-70)],160); q=[((u+BW/2)*S,(v+74)*S) for u,v in c]; dr.line(q,fill=255,width=round(S*.62)); X,Y=q[-1]; dr.ellipse([X-S*1.25,Y-S*1.7,X+S*1.25,Y+S*1.5],fill=255)
an=nd.gaussian_filter(np.asarray(im)/255.,S*.12); a=np.maximum(a,an)
Image.fromarray((np.clip(np.dstack([body,a]),0,1)*255).astype('uint8'),'RGBA').resize((BW*3,BH*3),Image.LANCZOS).save('public/images/butterfly/body.webp',quality=90,method=6)

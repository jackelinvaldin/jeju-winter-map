import sys,json,math,base64,os
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
os.chdir('web'); sys.path.insert(0,'..')
from lines import *
KX,KY,L0,B0=92.96,110.917,126.55,33.38
def P(la,lo): return ((lo-L0)*KX, -(la-B0)*KY)
def simp(p,e):
    # Douglas-Peucker
    if len(p)<3: return p
    a,b=np.array(p[0]),np.array(p[-1]); q=np.array(p[1:-1]); d=b-a; L=np.hypot(*d)
    t=np.abs(d[0]*(q[:,1]-a[1])-d[1]*(q[:,0]-a[0]))/L if L>1e-9 else np.hypot(*(q-a).T)
    i=int(t.argmax())
    return simp(p[:i+2],e)[:-1]+simp(p[i+1:],e) if t[i]>e else [p[0],p[-1]]
def cut(line,la1,lo1,la2,lo2):
    q=np.array([P(*x) for x in line]); a=P(la1,lo1); b=P(la2,lo2)
    # dense project
    def proj(pt,start=0):
        best=(1e9,0,None)
        for i in range(start,len(q)-1):
            d=q[i+1]-q[i]; L=d@d; t=0 if L==0 else max(0,min(1,((np.array(pt)-q[i])@d)/L)); c=q[i]+t*d
            D=np.hypot(*(c-pt))
            if D<best[0]-1e-6: best=(D,i,c)
        return best
    A=proj(a); B=proj(b,A[1]); 
    return [tuple(A[2])]+[tuple(x) for x in q[A[1]+1:B[1]+1]]+[tuple(B[2])], (A[0],B[0])
R={}
def bus(key,r,pid,i,j,e):
    l,s,rd=get(r,pid); a,b=stops[s[i]],stops[s[j]]
    pts,err=cut(l[0],a[2],a[3],b[2],b[3]); 
    pts=simp(pts,e); R[key]=[[round(x,3),round(y,3)] for x,y in pts]; print(key,a[1],'→',b[1],len(pts),'snap km',[round(x,3) for x in err],'len',round((rd[j]-rd[i])/1000,1))
bus('b201a','201','405320113',0,86,.02)
bus('b201b','201','405320113',86,178,.02)
bus('snowU','1100-1','405810033',0,38,.012)
bus('snowD','1100-1','405810055',1,16,.012)
bus('b202a','202','405320214',14,24,.015)
bus('b202b','202','405320214',24,87,.02)
bus('b202c','202','405320214',87,112,.015)
bus('b202d','202','405320214',112,150,.015)
for f in os.listdir('../osrm'):
    k=f[:-5]
    if k=='walk_stop_beach': continue
    c=json.load(open('../osrm/'+f))['routes'][0]['geometry']['coordinates']
    pts=simp([P(la,lo) for lo,la in c],.004); R[k]=[[round(x,3),round(y,3)] for x,y in pts]
R['walk_stop_beach']=[[round(v,3) for v in P(33.394211,126.240979)],[round(v,3) for v in P(33.3938,126.2396)]]
# stops on the timetable
def interp(r,pid,i,known):  # known: [(idx,min)]
    l,s,rd=get(r,pid)
    for (a,ta),(b,tb) in zip(known,known[1:]):
        if a<=i<=b: return ta+(tb-ta)*(rd[i]-rd[a])/(rd[b]-rd[a])
hm=lambda s:int(s[:2])*60+int(s[3:])
f=lambda m:f'{int(m)//60:02d}:{int(round(m))%60:02d}'
W='405320214'
print('협재',f(interp('202',W,87,[(74,hm('14:39')),(93,hm('15:01'))])), '협재2',f(interp('202',W,87,[(74,hm('16:09')),(93,hm('16:31'))])),'한담',f(interp('202',W,112,[(93,hm('16:31')),(114,hm('16:53'))])),'한담3',f(interp('202',W,112,[(93,hm('18:01')),(114,hm('18:23'))])),'신광',f(interp('202',W,150,[(146,hm('18:59')),(165,hm('19:26'))])))
def st(r,pid,names):
    l,s,rd=get(r,pid); o={}
    for k,n in names.items(): 
        x=stops[s[n]]; o[k]=[round(v,3) for v in P(x[2],x[3])]; print(k,x[1])
    return o
S={}
l,s,rd=get('201','405320113'); nm=[stops[i][1] for i in s]
fi=lambda t,a=0:[i for i,n in enumerate(nm) if t in n and i>=a]
print({t:fi(t) for t in ['함덕환승','김녕환승','세화환승','신산환승','표선환승','남원환승','고성환승']})
S.update(st('201','405320113',dict(term=0,hamdeok=fi('함덕환승')[0],gimnyeong=fi('김녕환승')[0],sehwa=fi('세화환승')[0],entry=86,goseong=fi('고성환승',80)[0],sinsan=fi('신산환승')[0],pyoseon=fi('표선환승')[0],namwon=[i for i,n in enumerate(nm) if '남원' in n][0],swp=178)))
S.update(st('1100-1','405810033',dict(base=0,wc=9,jungU=23,yeong=36,high=38)))
S.update(st('1100-1','405810055',dict(jungD=16)))
S.update(st('202',W,dict(jm=14,chang=24,hwasun=33,moseul=47,gosan=65,sinchang=74,hyeop=87,hallim=93,handam=112,aewol=114,hagwi=[i for i,x in enumerate(get('202',W)[1]) if '하귀환승' in stops[x][1]][0],oil=146,sin=150)))
os.chdir('..')
# terrain
G=json.load(open('G.json')); W0,H0=G['W'],G['H']
raw=np.frombuffer(base64.b64decode(open('BIN.txt').read()),np.uint8).reshape(H0,W0,5)
h=(raw[...,0].astype(np.int32)|raw[...,1].astype(np.int32)<<8).astype(np.uint16).astype(np.int16).astype(float)
print('max h',h.max(),'at',np.unravel_index(h.argmax(),h.shape))
Q=40 # px per km for sdf
im=Image.new('L',(84*Q,48*Q),0); dr=ImageDraw.Draw(im)
for c in G['coast']: dr.polygon([((x+42)*Q,(y+24)*Q) for x,y in c],fill=255)
m=np.array(im)>0
sdf=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))/Q
step=.1; NX,NY=int(84/step)+1,int(48/step)+1
yy,xx=np.mgrid[0:NY,0:NX]; X=xx*step; Y=yy*step
sd=nd.map_coordinates(nd.gaussian_filter(sdf,1.5),[np.clip(Y*Q,0,48*Q-1),np.clip(X*Q,0,84*Q-1)],order=1)
land=h>=0; hf=np.where(land,h,0); idx=nd.distance_transform_edt(~land,return_distances=False,return_indices=True); hf=h[idx[0],idx[1]]; hf=np.maximum(hf,0)
hh=nd.map_coordinates(nd.gaussian_filter(hf,.7),[Y*10,X*10],order=1)
np.savez('terrain.npz',h=hh,sd=sd)
Hb=np.clip(hh*10,0,32767).astype('<i2').tobytes()
Sb=np.clip(sd*1000/20,-127,127).round().astype(np.int8)  # 20 m units, clamp 2.54km
Sf=np.clip(sd*1000,-32000,32000).astype('<i2').tobytes()
import zlib
print('size',NX,NY,len(Hb),len(zlib.compress(Hb,9)),len(zlib.compress(Sf,9)))
out=dict(NX=NX,NY=NY,step=step,R=R,S=S,H=base64.b64encode(zlib.compress(Hb,9)).decode(),SD=base64.b64encode(zlib.compress(np.clip(sd*200,-32000,32000).astype('<i2').tobytes(),9)).decode())
json.dump(out,open('build/geo.json','w'),separators=(',',':')); print(os.path.getsize('build/geo.json'))
# sprites
fr=[[14,14,286,297],[337,15,278,298],[621,68,312,232],[947,60,305,202],[6,331,304,288],[315,347,313,273],[645,315,265,309],[938,337,314,279],[0,667,317,257],[316,631,311,301],[630,638,307,293],[939,641,315,292],[0,948,308,293],[313,952,315,285],[628,951,306,289],[937,948,317,282]]
nm=['orange','harubang','bus','plane','shilla','coop','kenny','market','peak','cape','falls','snow','camellia','beach','cafe','whale']
sh=Image.open('emb0.bin').convert('RGBA'); sp={}
import io
for n,(x,y,w,hh_) in zip(nm,fr):
    c=sh.crop((max(0,x-4),max(0,y-4),min(1254,x+w+4),min(1254,y+hh_+4)))
    a=np.array(c); lab,k=nd.label(a[...,3]>40)
    if k>1: # drop neighbours' slivers touching the border
        sz=nd.sum(np.ones_like(lab),lab,range(1,k+1)); 
        for i in range(1,k+1):
            ys,xs=np.where(lab==i)
            if sz[i-1]<sz.max()*.02 and (xs.min()==0 or ys.min()==0 or xs.max()==a.shape[1]-1 or ys.max()==a.shape[0]-1): a[lab==i]=0
        c=Image.fromarray(a)
    c=c.crop(c.getbbox()); s=max(c.size); q=Image.new('RGBA',(s,s),(0,0,0,0)); q.paste(c,((s-c.width)//2,s-c.height)); q=q.resize((232,232),Image.LANCZOS)
    b=io.BytesIO(); q.save(b,'WEBP',quality=88); sp[n]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
json.dump(sp,open('build/sprites.json','w')); print('sprites',os.path.getsize('build/sprites.json'))
sheet=Image.new('RGBA',(232*8,464),(200,230,235,255))
for i,n in enumerate(nm):
    q=Image.open(io.BytesIO(base64.b64decode(sp[n].split(',')[1]))).convert('RGBA'); sheet.alpha_composite(q,((i%8)*232,(i//8)*232))
sheet.convert('RGB').save('sheet.png')

import numpy as np, json, sys
W,Hh,FPS=480,270,30
rng=np.random.default_rng(7)
yy,xx=np.mgrid[0:Hh,0:W]
bg=np.zeros((Hh,W,3),np.float32)
sky=(yy<70); bg[sky]=np.stack([120+yy[sky]*0.5,170+yy[sky]*0.4,235+0*yy[sky]],-1)
bg[(yy>=70)&(yy<100)]=[40,85,45]
asp=(yy>=100); bg[asp]=np.stack([95+0.1*yy[asp],95+0.1*yy[asp],100+0.1*yy[asp]],-1)
bg+=rng.normal(0,6,(Hh,W,1))
def line(img,p,q,c,th=1.5):
    p=np.array(p,float);q=np.array(q,float);d=q-p;L=(d**2).sum()
    t=np.clip(((xx-p[0])*d[0]+(yy-p[1])*d[1])/L,0,1); dist=np.hypot(xx-(p[0]+t*d[0]),yy-(p[1]+t*d[1])); img[dist<th]=c
lane=[(215,98),(265,98),(290,170),(190,170)]
for i in range(4): line(bg,lane[i],lane[(i+1)%4],[235,235,230])
line(bg,(60,98),(420,98),[235,235,230])
bg[40:100,238:242]=[90,90,95]
BB=(215,265,28,58); bg[BB[2]:BB[3],BB[0]:BB[1]]=[245,245,245]
line(bg,(215,28),(265,28),[200,30,30]); line(bg,(215,58),(265,58),[200,30,30])
RIM=(229,251,62); CX=240
for x in range(RIM[0],RIM[1]+1):
    for dy in (-1,0,1): bg[RIM[2]+dy,x]=[235,80,25]
bg=np.clip(bg,0,255)
def net(img,swing=0.0):
    for k in range(5): line(img,(RIM[0]+k*5.5,RIM[2]+1),(RIM[0]+6+k*3.5+swing*3*np.sin(k),RIM[2]+15+abs(swing)*2),[230,230,230],0.8)
def ball(img,cx,cy,r=4.6,col=(235,105,35)):
    d=np.hypot(xx-cx,yy-cy); m=d<=r
    shade=np.clip(1.15-0.5*((xx-cx+r*0.3)**2+(yy-cy+r*0.3)**2)/(r*r),0.55,1.2)
    img[m]=np.stack([col[0]*shade[m],col[1]*shade[m],col[2]*shade[m]],-1)
def person(img,fx,fy,h=48):
    img[(xx>fx-7)&(xx<fx+7)&(yy>fy-h+10)&(yy<fy)]=[30,40,70]; img[np.hypot(xx-fx,yy-(fy-h+5))<5]=[150,110,90]
def quad(p0,p1,p2,t):
    a,b,c=0,0.55,1
    return p0*(t-b)*(t-c)/((a-b)*(a-c))+p1*(t-a)*(t-c)/((b-a)*(b-c))+p2*(t-a)*(t-b)/((c-a)*(c-b))
# kinds: make, swish_fast, bank, inout (miss), short_front (miss), long_back (miss, hits board bottom then out), airball, make_lowlight, make_drops
shots=[('make',(240,168),240),('inout',(200,150),236),('short_front',(250,185),241),('bank',(280,160),243),('airball',(180,120),205),
       ('make_drops',(240,200),239),('long_off',(300,125),252),('make_dim',(240,168),241),('inout_dim',(210,160),245),('swish_fast',(260,190),240),('short_front_dim',(230,170),238),('make',(220,140),238)]
truth=[]; frames=[]; bright=[]
for kind,(fx,fy),tx in shots:
    made=kind.startswith(('make','swish','bank')); truth.append(made)
    dim=0.55 if 'dim' in kind else 1.0
    bcol=(200,110,60) if 'dim' in kind else (235,105,35)
    n1=FPS; T=0.85 if kind=='swish_fast' else 1.1; n2=int(FPS*T); n3=int(FPS*1.3)
    for i in range(n1):
        f=bg.copy(); net(f); person(f,fx,fy); ph=(i%12)/12; by=fy-30+(abs(ph-0.5)*2)*26 if i<n1-8 else fy-36-(i-(n1-8))*1.5
        ball(f,fx+6,by,col=bcol); frames.append((f,dim))
    rx,ry=fx+4,fy-50
    for i in range(n2+n3):
        if kind=='make_drops' and i%2==1: continue  # 15 fps flight
        f=bg.copy(); t=i/n2; dt=(i-n2)/FPS; sw=0; r=4.6; x=y=None
        if kind=='bank':
            if i<=n2: x=rx+(BB[1]-12-rx)*t; y=quad(ry,10,40,t)
            else:
                if dt<0.25: x=BB[1]-12-(BB[1]-12-CX)*dt/0.25; y=40+(RIM[2]-40)*dt/0.25
                else: d2=dt-0.25; x=CX; y=RIM[2]+60*d2+120*d2*d2; sw=1.5 if d2<0.6 else 0
        elif kind=='short_front' or kind=='short_front_dim':
            # falls short: passes rim height inside x-range but in front (bigger ball), net untouched, keeps moving toward camera (down/right)
            if i<=n2: x=rx+(tx-rx)*t; y=quad(ry,22,RIM[2],t); r=4.6+1.6*t
            else: x=tx+25*dt; y=RIM[2]+90*dt+200*dt*dt; r=6.2
        else:
            if i<=n2: x=rx+(tx-rx)*t; y=quad(ry,18 if kind!='swish_fast' else 25,RIM[2],t)
            else:
                if kind.startswith(('make','swish')): x=tx; y=RIM[2]+60*dt+120*dt*dt; sw=1.5 if dt<0.6 else 0
                elif kind.startswith('inout'):  # dips into rim, rolls, pops back up and out
                    if dt<0.12: x=tx; y=RIM[2]+18*dt/0.12*0.25
                    else: d2=dt-0.12; x=tx+75*d2; y=RIM[2]+4.5-80*d2+260*d2*d2
                elif kind=='long_off': x=tx+80*dt; y=RIM[2]-40*dt+200*dt*dt
                else: x=tx-60*dt; y=RIM[2]+80*dt+150*dt*dt
        net(f,sw); person(f,fx,fy)
        if y is not None and y<Hh+5: ball(f,x,y,r,bcol)
        frames.append((f,dim))
    for i in range(int(FPS*0.5)): f=bg.copy(); net(f); person(f,fx,fy); frames.append((f,dim))
print(len(frames),'frames',[k for k,_,_ in shots],file=sys.stderr)
with open('court2.y4m','wb') as o:
    o.write(f'YUV4MPEG2 W{W} H{Hh} F{FPS}:1 Ip A1:1 C420jpeg\n'.encode())
    for f,dim in frames:
        f=f*dim+rng.normal(0,3 if dim<1 else 2,f.shape); f=np.clip(f,0,255)
        R,G,B=f[...,0],f[...,1],f[...,2]
        Y=0.299*R+0.587*G+0.114*B; U=-0.169*R-0.331*G+0.5*B+128; V=0.5*R-0.419*G-0.081*B+128
        U=U.reshape(Hh//2,2,W//2,2).mean((1,3)); V=V.reshape(Hh//2,2,W//2,2).mean((1,3))
        o.write(b'FRAME\n'); o.write(np.clip(Y,0,255).astype(np.uint8).tobytes()); o.write(np.clip(U,0,255).astype(np.uint8).tobytes()); o.write(np.clip(V,0,255).astype(np.uint8).tobytes())
json.dump({'truth':truth,'kinds':[k for k,_,_ in shots],'lane':[[x/W,y/Hh] for x,y in lane],'rim':[[RIM[0]/W,RIM[2]/Hh],[RIM[1]/W,RIM[2]/Hh]]},open('court2.json','w'))

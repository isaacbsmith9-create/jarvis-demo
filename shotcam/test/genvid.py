import numpy as np, json, sys
W,Hh,FPS=480,270,30
rng=np.random.default_rng(1)
yy,xx=np.mgrid[0:Hh,0:W]
bg=np.zeros((Hh,W,3),np.float32)
# sky gradient top, trees band, asphalt
sky=(yy<70); bg[sky]=np.stack([120+yy[sky]*0.5,170+yy[sky]*0.4,235+0*yy[sky]],-1)
tree=(yy>=70)&(yy<100); bg[tree]=[40,85,45]
asp=(yy>=100); bg[asp]=np.stack([95+0.1*yy[asp],95+0.1*yy[asp],100+0.1*yy[asp]],-1)
bg+=rng.normal(0,6,(Hh,W,1))
def line(img,p,q,c,th=1.5):
    p=np.array(p,float);q=np.array(q,float);d=q-p;L=(d**2).sum()
    t=np.clip(((xx-p[0])*d[0]+(yy-p[1])*d[1])/L,0,1); dist=np.hypot(xx-(p[0]+t*d[0]),yy-(p[1]+t*d[1])); img[dist<th]=c
# lane: baseline-left, baseline-right, FT-right, FT-left (image)
lane=[(215,98),(265,98),(290,170),(190,170)]
for i in range(4): line(bg,lane[i],lane[(i+1)%4],[235,235,230])
line(bg,(60,98),(420,98),[235,235,230])
# 3pt-ish arc (visual only)
for a in np.linspace(0,np.pi,80):
    pass
# pole + backboard
bg[40:100,238:242]=[90,90,95]
bg[28:58,215:265]=[245,245,245]; bg[42:56,232:248]=[245,245,245]
line(bg,(215,28),(265,28),[200,30,30]); line(bg,(215,58),(265,58),[200,30,30])
RIM=(229,251,62)  # orange-red rim, l r y
for x in range(RIM[0],RIM[1]+1):
    for dy in (-1,0,1): bg[RIM[2]+dy+ (1 if abs(x-240)<8 else 0) ,x]=[235,80,25]
# net lines (white)
for k in range(5): line(bg,(RIM[0]+k*5.5,RIM[2]),(RIM[0]+6+k*3.5,RIM[2]+14),[230,230,230],0.8)
bg=np.clip(bg,0,255)
def ball(img,cx,cy,r=4.6):
    d=np.hypot(xx-cx,yy-cy); m=d<=r
    shade=np.clip(1.15-0.5*((xx-cx+r*0.3)**2+(yy-cy+r*0.3)**2)/(r*r),0.55,1.2)
    img[m]=np.stack([235*shade[m],105*shade[m],35*shade[m]],-1)
def person(img,fx,fy,h=48):
    img[(xx>fx-7)&(xx<fx+7)&(yy>fy-h+10)&(yy<fy)]=[30,40,70]
    img[np.hypot(xx-fx,yy-(fy-h+5))<5]=[150,110,90]
# shots: feet position(image), target x at rim, made
spots=[((240,168),240,True),((200,150),239,True),((280,160),250,False),((240,200),241,True),((180,120),226,False),((300,125),240,True),((240,168),233,False),((250,185),242,True)]
frames=[];truth=[]
def quad(p0,p1,p2,t):  # lagrange through (0,p0),(0.55,p1),(1,p2)
    a,b,c=0,0.55,1
    return p0*(t-b)*(t-c)/((a-b)*(a-c))+p1*(t-a)*(t-c)/((b-a)*(b-c))+p2*(t-a)*(t-b)/((c-a)*(c-b))
T=1.1
for (fx,fy),tx,made in spots:
    truth.append(made)
    n1=int(FPS*1.0);n2=int(FPS*T);n3=int(FPS*1.3)
    for i in range(n1):  # dribble
        f=bg.copy(); person(f,fx,fy); ph=(i%12)/12; by=fy-30+ (abs(ph-0.5)*2)*26 if i<n1-8 else fy-36-(i-(n1-8))*1.5
        ball(f,fx+6,by); frames.append(f)
    rx,ry=fx+4,fy-50
    for i in range(n2+n3):
        f=bg.copy(); person(f,fx,fy); t=i/n2
        if i<=n2: x=rx+(tx-rx)*t; y=quad(ry,18,RIM[2],t)
        else:
            dt=(i-n2)/FPS
            if made: x=tx; y=RIM[2]+60*dt+120*dt*dt
            else:
                sgn=1 if tx>=240 else -1
                if abs(tx-240)<9: sgn=-1
                x=tx+sgn*70*dt; y=RIM[2]-50*dt+200*dt*dt
        if y<Hh+5: ball(f,x,y)
        frames.append(f)
    for i in range(int(FPS*0.5)): f=bg.copy(); person(f,fx,fy); frames.append(f)
print(len(frames),'frames',truth,file=sys.stderr)
with open('court.y4m','wb') as o:
    o.write(f'YUV4MPEG2 W{W} H{Hh} F{FPS}:1 Ip A1:1 C420jpeg\n'.encode())
    for f in frames:
        f=f+rng.normal(0,2,f.shape); f=np.clip(f,0,255)
        R,G,B=f[...,0],f[...,1],f[...,2]
        Y=0.299*R+0.587*G+0.114*B; U=-0.169*R-0.331*G+0.5*B+128; V=0.5*R-0.419*G-0.081*B+128
        U=U.reshape(Hh//2,2,W//2,2).mean((1,3)); V=V.reshape(Hh//2,2,W//2,2).mean((1,3))
        o.write(b'FRAME\n'); o.write(np.clip(Y,0,255).astype(np.uint8).tobytes()); o.write(np.clip(U,0,255).astype(np.uint8).tobytes()); o.write(np.clip(V,0,255).astype(np.uint8).tobytes())
json.dump({'truth':truth,'lane':[[x/W,y/Hh] for x,y in lane],'rim':[[RIM[0]/W,RIM[2]/Hh],[RIM[1]/W,RIM[2]/Hh]]},open('court.json','w'))

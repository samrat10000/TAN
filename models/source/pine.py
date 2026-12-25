import numpy as np,sys,json
from pathlib import Path
male='man' in sys.argv
name='man' if male else 'woman'
height=1760 if male else 1630
from scipy.spatial.transform import Rotation as Rot
from scipy.spatial import cKDTree
import fast_simplification as fs
from math import pi,sin,cos
import struct
A=lambda *x: np.array(x,float)
sat=lambda x:np.clip(x,0,1)
def unit(x):return x/np.maximum(1.e-10,np.linalg.norm(x,axis=-1,keepdims=True))
bones=[];P={};parents={}
def bone(b,p,a):
 bones.append(b);P[b]=np.array(a,float);parents[b]=p

H,K,S,W,D=(684,345,1240,775,438) if male else (614,314,1115,689,384)
X=151 if male else 134
Y=S+201
bone('Hips',None,[0,H,0]);bone('Spine','Hips',[0,H+90,0]);bone('Chest','Spine',[0,S-218,0]);bone('Neck','Chest',[0,S,0]);bone('Head','Neck',[0,S+42,0])
sides=[(1,'.L'),(-1,'.R')]
for a,b in sides:
 bone('Thigh'+b,'Hips',[a*X,H,0]);bone('Shin'+b,'Thigh'+b,[a*X,K,0]);bone('Foot'+b,'Shin'+b,[a*X,110,0]);bone('Toe'+b,'Foot'+b,[a*X,48,116])
 bone('Clavicle'+b,'Chest',[a*160,S,0]);bone('Arm'+b,'Clavicle'+b,[a*D,S-30,0]);bone('Forearm'+b,'Arm'+b,[a*(D+20),(S+W)/2,0]);bone('Hand'+b,'Forearm'+b,[a*(D+43),W,0])
 for i in range(5):
  parent='Hand'+b
  for j in range(3):
   k='Finger'+str(i+1)+'_'+str(j+1)+b
   bone(k,parent,[a*(D+43),W-36-j*39,(i-2)*42]);parent=k
def blend(y,chain):
 chain=sorted(chain)
 if y<=chain[0][0]:return {chain[0][1]:1}
 for (p,b),(q,c) in zip(chain,chain[1:]):
  if y<=q:
   if b==c:return {b:1}
   return {b:(q-y)/(q-p),c:(y-p)/(q-p)}
 return {chain[-1][1]:1}
def torso(p):return blend(p[1],[(H+26,'Hips'),(H+147,'Spine'),(S-120,'Chest')])
def leg(p,b):return blend(p[1],[(74,'Foot'+b),(146,'Shin'+b),(K-64,'Shin'+b),(K+68,'Thigh'+b),(H-73,'Thigh'+b),(H+5,'Hips')])
def arm(p,b):return blend(p[1],[(W-29,'Hand'+b),(W+48,'Forearm'+b),((S+W)/2-57,'Forearm'+b),((S+W)/2+57,'Arm'+b),(S-40,'Arm'+b),(S+76,'Clavicle'+b)])
def uv(t,xy):
 n=1024 if t<2 else 512
 start=(t*1024,0) if t<2 else ((t-2)%4*512,1024+(t-2)//4*512)
 return (start+n*(.008+.984*sat(np.array(xy))))/2048
groups={}
part='Fir'
def add(g,t,pts,tris,xy,w,morph=None):
 pts=np.asarray(pts,float);tris=np.asarray(tris,int)
 if isinstance(w,str):w=[{w:1}]*len(pts)
 elif callable(w):w=[w(p) for p in pts]
 mat=1 if g in ('iris','glint','brow','lips','lash') else 2 if g=='skin' else 0
 groups.setdefault((part,0),[]).append((pts,tris,uv(t,xy),w,morph))
def grid(g,t,R,w,closed=True):
 R=np.array(R);h,n=R.shape[:2]
 triangles=[];u=[]
 for j in range(h):
  for i in range(n):
   u.append((i/(n-1),1-j/(h-1)))
   k=j*n+i;l=j*n+(i+1)%n
   if j and (closed or i<n-1):triangles.extend([(k-n,l-n,l),(l,k,k-n)])
 add(g,t,R.reshape(-1,3),triangles,u,w)
def lat(g,t,rows,w,n=24,warp=None):
 rings=[]
 for y,x,z,rx,rz in rows:
  R=[]
  for i in range(n):
   u=2*pi*i/n-pi
   p=A(x+rx*sin(u),y,z+rz*cos(u))
   R.append(warp(p,u) if warp else p)
  rings.append(R)
 grid(g,t,rings,w)
def egg(g,t,p,r,w,n=12,h=7):
 x,y,z=p;rx,ry,rz=r
 lat(g,t,[(y+ry*sin(u),x,z,max(.015,cos(u))*rx,max(.015,cos(u))*rz) for u in np.linspace(-pi/2,pi/2,h)],w,n)
def cord(g,t,path,r,w,n=6,flat=1):
 R=[];path=np.array(path,float)
 for j,p in enumerate(path):
  d=unit(path[min(j+1,len(path)-1)]-path[max(0,j-1)])
  if j==0:B=np.eye(3)[np.argmin(abs(d))]
  C=unit(np.cross(d,B));B=np.cross(C,d)
  q=r if np.isscalar(r) else r[j]
  R.append([p+q*(B*cos(2*pi*i/n)+C*flat*sin(2*pi*i/n)) for i in range(n)])
 grid(g,t,R,w)
def patch(g,t,rows,w):
 grid(g,t,rows,w,False)
def rect(x,y,z,rx,rz,b=22,k=4):
 b=min(b,rx*.89,rz*.89)
 return [A(x+sx*(rx-b)+b*sin(t),y,z+sz*(rz-b)+b*cos(t)) for i,(sx,sz) in enumerate([(1,1),(1,-1),(-1,-1),(-1,1)]) for t in np.linspace(i*pi/2,(i+1)*pi/2,k)]
def box(g,t,cen,size,w,b=14,twist=0):
 x,y,z=cen;rx,h,rz=np.array(size)/2;b=min(b,rx*.72,h*.74,rz*.74)
 rows=[]
 for d,f in [(-h,b),(-h+b*.28,.29*b),(-h+b,0),(h-b,0),(h-b*.28,.29*b),(h,b)]:
  rows.append(rect(x+twist*d,y+d,z,rx-f,rz-f,b*1.2-f,3))
 grid(g,t,rows,w)
 for j in (0,-1):
  p=rows[j];tr=[(0,i,i+1) for i in range(1,len(p)-1)]
  add(g,t,p,tr if j==-1 else np.array(tr)[:,::-1],[(.5+(q[0]-x)/rx*.46,.5+(q[2]-z)/rz*.46) for q in p],w)
def seam(g,t,p,q,w,r=2,n=12):
 for i in range(n):
  a=np.array(p);d=np.subtract(q,p)/n
  cord(g,t,[a+i*d,a+(i+.62)*d],r,w,4)
def line(g,t,path,r,w):cord(g,t,path,r,w,7)
from PIL import Image
from scipy.ndimage import gaussian_filter
name='pine'
rng=np.random.default_rng(30)
out=[Image.new('RGB',(1024,1024)) for i in range(4)]
for i,(color,rough,metal) in enumerate([((26,76,52),.72,0),((180,18,30),.23,.57),((223,234,246),.84,0),((22,54,44),.75,0),((97,51,28),.59,0),((55,88,108),.29,.63),((255,191,80),.3,.25),((209,145,50),.31,.83),((39,36,35),.67,.55),((22,96,70),.73,0)]):
 n=512 if i<2 else 256
 y,x=np.indices((n,n))/n;f=rng.normal(size=x.shape)
 k=gaussian_filter(f,(5,1));k/=k.std()
 h=gaussian_filter(f,4);h/=h.std()
 amp=.012 if i in [1,5,6,7] else .058
 z=(.12*f+.14*k)*amp*15
 pat=.72*f+k+h
 if i in [0,3,9]:
  needles=np.sin(357*x+29*np.sin(21*y)+h)
  pat+=needles*2;z+=.42*needles
 if i==4:pat+=np.sin(178*x+5*h)
 col=color*(1+amp*pat[...,None])
 dy,dx=np.gradient(z);norm=unit(np.dstack([-dx,dy,np.ones_like(x)]))
 emi=np.full_like(col,[255,137,28] if i==6 else [0,0,0])
 for image,data in zip(out,[col,127.5*(1+norm),255*np.dstack([1+0*f,rough+amp*k,metal+0*f]),emi]):
  image.paste(Image.fromarray(np.clip(data,0,255).astype('uint8')),((i*512,0) if i<2 else ((i-2)%4*256,512+(i-2)//4*256)))
for m,n in zip(out,['albedo','normal','orm','emission']):m.save(name+n+'.jpg',quality=93,subsampling=0)
def polar(a,y,r):return A(r*sin(a),y,r*cos(a))
def make():
 global part
 w='fixed'
 part='Stand'
 lat('stand',4,[(0,0,0,490,490),(28,0,0,530,530),(420,0,0,590,590),(440,0,0,535,535)],w,22)
 for y,r in [(47,541),(367,598)]:lat('rim',7,[(y,0,0,r,r),(y+43,0,0,r+7,r+7)],w,22)
 lat('snow',2,[(406,0,0,598,598),(473,0,0,583,583),(520,0,0,365,365),(521,0,0,12,12)],w,24,lambda p,u:p+A(0,17*sin(7*u),0))
 lat('log',4,[(0,0,0,251,251),(1020,0,0,213,213),(5120,0,0,47,47)],w,14)
 part='Boughs'
 for j in range(10):
  y=815+458*j;r=1930-j*174;n=17-j
  lat('core',3,[(y,0,0,r*.82,r*.82),(min(5360,y+1190),0,0,16,16)],w,24)
  for i in range(n):
   a=2*pi*(i/n+j*.127)
   dy=rng.uniform(-109,69);rr=r*rng.uniform(.92,1.075)
   rise=min(935,5360-y)
   def sprig(snow):
    arr=[]
    for t in ([.12,.36,.58,.79,.945] if snow else [0,.25,.52,.78,1]):
     center=y+rise*(1-t)**1.4+t*dy
     width=(r*pi/n)*(.1+1.03*sin(pi*t)**.66)*(1 if snow else 1.23)
     q=polar(a,center,rr*(.13+.87*t));cross=A(cos(a),0,-sin(a))
     if snow:
      q+=A(0,121+65*sin(pi*t),0)
      arr.append([q+cross*(u*width)+A(0,-113*abs(u)**1.7+14*sin(i*4+t*7+u),0) for u in [-1,-.64,0,.64,1]])
     else:
      arr.append([q+cross*width*sin(u)+A(0,cos(u)*(31+123*sin(pi*t)),0) for u in np.linspace(0,pi*2,7,endpoint=False)])
    grid('branch',2 if snow else [0,9,3][(i+j)%3],arr,w,not snow)
   sprig(False)
   if (i+2*j)%4!=0:sprig(True)
 for j in range(7):
  y=1120+561*j;r=1815-208*j
  def light(k):
   a=2*pi*(k/48+.111*j)
   return polar(a,y+114*cos(6*a+2*j),r-38*cos(6*a+2*j))
  part='Garland'
  cord('string',7,[light(k) for k in range(49)],12,w,5)
  part='Lights'
  for k in range(0,48,2):
   egg('bulb',6,light(k),(35,39,35),w,5,3)
  part='Ornaments'
  for k in range(1,48,6):
   p=light(k);rad=rng.uniform(64,109)*(1-j*.033)
   cord('hook',7,[p,p-A(0,68,0)],9,w,5)
   egg('bauble',[1,7,5,1][(k//6+j)%4],p-A(0,60+rad,0),(rad,rad*1.09,rad),w,9,6)
 part='Star'
 lat('socket',7,[(5090,0,0,40,40),(5590,0,0,26,26)],w,10)
 for side in [-1,1]:
  for i in range(10):
   def pt(j):
    a=pi*j/5;r=459 if j%2==0 else 198
    return A(r*sin(a),5670+r*cos(a),0)
   tri=[pt(i),pt(i+1),A(0,5670,side*126)]
   add('star',7 if i%2 else 6,tri,[[0,1,2]],[(0,0),(1,0),(.5,1)],w)
 part='COL'
 q=[(x,y,z) for y in [0,704] for x,z in [(-400,-400),(400,-400),(400,400),(-400,400)]]
 add('collision',8,q,[(0,1,2),(0,2,3),(4,6,5),(4,7,6)]+[t for i in range(4) for t in [(i,i+4,(i+1)%4),((i+1)%4,i+4,(i+1)%4+4)]],[(0,0)]*8,w)
make()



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
def add(g,t,pts,tris,xy,w,morph=None):
 pts=np.asarray(pts,float);tris=np.asarray(tris,int)
 if isinstance(w,str):w=[{w:1}]*len(pts)
 elif callable(w):w=[w(p) for p in pts]
 mat=3 if g.startswith('locks') else 1 if g in ('iris','glint','brow','lips','lash') else 2 if g=='skin' else 0
 groups.setdefault((g,mat),[]).append((pts,tris,uv(t,xy),w,morph))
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
def outfit():
 hem=H-61 if male else H-117
 width=303 if male else 259
 def body(p):
  if p[1]>H:return torso(p)
  a=sat((H-p[1])/160);s=sat(.5+p[0]/120)
  return {'Hips':1-a,'Thigh.L':s*a,'Thigh.R':(1-s)*a}
 spec=[(hem,15,0),(hem+7,25,9),(hem+27,24,9),(H+5,17,5),(H+144,-4,0),(S-225,-6,0),(S-90,2,4),(S-22,1,0),(S+3,-7,-8),(S+19,-32,-34),(S+23,-96,-69)]
 grid('coat',1,[rect(0,y,0,width+dx,158+dz,40) for y,dx,dz in spec],body)
 box('coat',1,(0,S-9,0),(2*width-50,63,272),body,30)
 box('coat',1,(0,hem+18,0),(2*width+23,33,310),body)
 box('flap',1,(0,(S+hem)/2,163),(113 if male else 179,S-hem-24,26),body,9)
 for a,b in sides:
  xx=47 if male else 79
  line('trim',4,[(xx*a,hem+15,177),(xx*a,S-52,177)],3,body)
  seam('sew',9,[(xx-9)*a,hem+18,178],[(xx-9)*a,S-74,178],body,1.5,28)
  # lapels and welt pockets
  patch('lapel',1,[[A(a*x,y,z) for x,z in zip(xs,[178,205,174])] for y,xs in [(S-256,[31,36,45]),(S-138,[67,122,187]),(S-118,[77,139,202]),(S-106,[83,132,153]),(S-90,[87,150,223]),(S-12,[90,160,210]),(S+10,[86,127,175])]],body)
  line('trim',4,[(a*40,S-255,181),(a*202,S-118,180),(a*152,S-106,175),(a*222,S-90,177),(a*211,S-11,177)],3.6,body)
  px=a*(width-94);py=H+84
  box('pocket',1,(px,py,163),(137,142,24),body,10)
  box('pocket',4,(px,py+55,178),(137,39,12),body,5)
  box('pocket',1,(px,py+61,183),(140,40,12),body,5)
  seam('sew',9,(px-58,py+47,191),(px+58,py+47,191),body,1.3,9)
  egg('button',7,(px,py+59,190),(10,10,5),body,10,5)
  seam('sew',9,(a*98,hem+18,169),(a*(width-30),hem+18,169),body,1.5,12)
  sw=lambda p:arm(p,b)
  box("shoulder",1,(a*(D-118),S-65,0),(121,115,188),"Chest",30)
  R=131 if male else 116
  def ax(y):return a*(D+43*(S-y)/(S-W))
  mid=(S+W)/2
  rows=[(W,-4),(W+49,-2),(W+70,-2),(W+82,5),(W+93,0),(mid-48,3),(mid-30,6),(mid-19,0),(mid-9,2),(mid+9,0),(S-81,4),(S-30,1),(S+1,-7),(S+16,-24),(S+20,-41)]
  grid('sleeve',1,[rect(ax(y),y,0,R+r,R+r+9,32) for y,r in rows],sw)
  box('sleeve',1,(ax(S),S-2,0),(2*R-34,48,2*R-12),sw,22)
  box('cuff',2,(ax(W),W,0),(2*R-4,67,2*R+6),sw,16,-a*.09)
  box('cuff',1,(ax(W+33),W+33,0),(2*R+21,74,2*R+40),sw,17,-a*.09)
  for y in (W+7,W+62):
   box('trim',4,(ax(y),y,0),(2*R+22,7,2*R+41),sw,3)
  seam('sew',9,(ax(W)-R+25,W+19,R+21),(ax(W)+R-25,W+19,R+21),sw,1.7)
  for j in range(2):egg('button',7,(ax(W)+a*(R+10),W+35,-22+44*j),(7,12,12),sw,9,6)
  def fist(p):
   if p[1]>W-50:return {'Hand'+b:1}
   j=int(sat((p[2]+R)/(2*R))*4.98)+1
   return blend(p[1],[(W-148,'Finger%d_3'%j+b),(W-97,'Finger%d_2'%j+b),(W-53,'Finger%d_1'%j+b),(W-30,'Hand'+b)])
  box('skin',0,(ax(W),W-85,0),(R*1.67,178,R*1.75),fist,26)
  # trousers
  lw=lambda p:leg(p,b)
  r=X-8
  grid('pants',5,[rect(a*X,y,0,r+d,133+d,30) for y,d in [(103,-4),(211,-6),(261,-4),(K-38,0),(K-18,4),(K-7,-3),(K+3,0),(K+25,-4),(H-85,0),(H+7,0)]],lw)
  box('pants',5,(a*X,H-9,0),(2*r,68,262),lw,18)
  # snow boots
  top=243 if male else 268
  box('sole',8,(a*X,30,26),(2*r+8,60,349),lw,18)
  box('welt',4,(a*X,59,26),(2*r+10,22,346),lw,8)
  box('boot',4,(a*X,110,26),(2*r+2,101,334),lw,35)
  box('boot',4,(a*X,(top+101)/2,0),(2*r+2,top-94,288),lw,24)
  box('welt',8,(a*X,top-17,0),(2*r+9,46,296),lw,14)
  box('welt',4,(a*X,top-25,0),(2*r+12,21,298),lw,7)
  seam('sew',9,(a*X-r+24,57,200),(a*X+r-24,57,200),lw,1.6,15)
  for j in range(4):
   y=136+j*(top-179)/3
   z=151+42*sat((174-y)/37)
   for c in [-1,1]:
    p=A(a*X+c*62,y,z)
    egg('eyelet',7,p,(10,9,6),lw,8,5)
    if j<3:
     h=y+(top-179)/3
     q=A(a*X-c*62,h,151+42*sat((174-h)/37))
     line('lace',9,[p,(p+q)*.5+A(0,0,7+c*4),q],4.6,lw)
  for j in range(4):
   if male and a<0:continue
   p=A(0 if male else a*58,hem+73+j*108,181)
   egg('button',4,p,(23,23,8),body,14,6)
   egg('button',7,p+A(0,0,6),(17,17,9),body,12,6)
   for c in [-1,1]:egg('stud',8,p+A(c*5,0,15),(2.6,2.6,2.4),body,6,4)
 if not male:
  y=hem+236
  box('belt',4,(0,y,0),(2*width+5,47,358),body,15)
  line('belt',7,[(x,y+j,186) for x,j in [(-46,-30),(46,-30),(46,30),(-46,30),(-46,-30)]],6,body)
  line('belt',7,[(0,y,188),(45,y,188)],5,body)
outfit()
for a,b in sides:
 sw=lambda p:arm(p,b)
 r=131 if male else 116
 for j in range(2):
  yy=S-39-j*9
  seam('sew',4,(a*(D-r+33),yy,r+13),(a*(D+r-28),yy,r+13),sw,1.85,13)
 # sleeve tab and leather keeper
 box('tab',4,(a*(D+r+9),S-114,0),(16,94,97),sw,7)
 box('tab',1,(a*(D+r+18),S-114,0),(7,77,80),sw,3)
 for sign in [-1,1]:
  egg('stud',7,(a*(D+r+22),S-114+sign*27,0),(4,5,5),sw,7,5)
def character():
 rng=np.random.default_rng(316)
 hd='Head'
 lat('skin',0,[(Y+y,0,0,x,x*.91) for y,x in [(-188,1),(-185,107),(-176,147),(-158,171),(-136,184),(-95,189),(-68,190),(48,190),(106,187),(139,171),(156,134),(167,4)]],hd,48)
 def depth(x):return 173*np.sqrt(max(.05,1-(x/190)**2))
 for a,b in sides:
  x=a*74
  egg('iris',8,(x,Y-10,depth(x)+2),(23,31,11),hd,18,11)
  egg('iris',4,(x,Y-17,depth(x)+9),(14,20,6),hd,14,9)
  egg('iris',8,(x,Y-11,depth(x)+13),(11,18,4),hd,12,8)
  egg('glint',6,(x-6,Y+1,depth(x)+18),(5.8,6,2.8),hd,10,6)
  egg('glint',6,(x+6,Y-22,depth(x)+15),(2.8,2.8,2.4),hd,8,5)
  line('brow',3,[A(a*x,Y+f,depth(x)+4) for x,f in [(38,46),(56,53),(82,58),(105,54),(121,50)]],[5,10,11 if male else 8,7,1],hd)
  if not male:
   line('lash',8,[A(a*x,Y+f,depth(x)+6) for x,f in [(54,5),(65,17),(81,19),(94,14),(109,23)]],[2,5,6,5,.6],hd)
   egg('button',7,(a*180,Y-74,56),(14,21,14),hd)
 line('lips',8,[A(x,Y-81+14*(x/48)**2,depth(x)+4) for x in np.linspace(-48,48,13)],[2,4,5,5,5,5,5,5,5,5,5,4,2],hd)
 for (g,mi),lst in groups.items():
  if mi!=1:continue
  for j,(p,f,u,w,m) in enumerate(lst):
   x,y,z=p.T;e=y-Y;d=np.zeros((6,len(p),3))
   if g in ['iris','glint','lash']:
    d[0,:,1]=-(e+10)*.91
    d[2,:,1]=-(e+10)*.81+9*(1-((abs(x)-74)/25)**2)
    d[3,:,1]=(e+10)*.16
    d[1,:,1]=-(e+10)*.12
   if g=='brow':
    d[1,:,1]=5;d[2,:,1]=9;d[3,:,1]=16;d[4,:,1]=(78-abs(x))*.39
   if g=='lips':
    C=(1-sat((x/48)**2));h=(e+81-14*(x/48)**2)
    d[1,:,1]=11*(1-C);d[2,:,1]=h*2.7*C+10*(1-C)
    d[3,:,0]=-x*.65;d[3,:,1]=h*2.6*C-9*(1-C)
    d[4,:,1]=C*24-15;d[5,:,1]=h*2.2*C-7*(1-C)
   lst[j]=p,f,u,w,d
 for j in range(32):
  rng.uniform(13,140);rng.uniform(-138,-105)
 # collar
 for j in range(2 if not male else 1):
  lat('scarf',2,[(S+dy+j*50,0,8,rx-j*14,rz-j*10) for dy,rx,rz in [(-50,174,151),(-42,216,190),(-19,236,210),(20,230,206),(38,208,186),(45,150,143)]],'Chest',40,lambda p,u:p+A(0,(14 if male else 26)*sin(u+j*2)-20*cos(u),0))
 if not male:
  patch('scarf',2,[[A(-140+xx+16*sin(t*5),S+17-t*374,235+9*cos(t*5)+6*sin(xx*.08)-42*sat((.12-t)/.12)) for xx in np.linspace(-59,59,13)] for t in np.linspace(1,0,17)],torso)
  for i in range(14):
   xx=-59+9*i;p=A(-140+xx+16*sin(5),S-355,235+9*cos(5)+6*sin(xx*.08))
   cord('fringe',2,[p,p+A(-1,-17,0),p+A(5,-rng.uniform(32,54),-6)],4,torso,6)
  lat('hat',2,[(Y+y,0,-7,rx,rx*.97) for y,rx in [(97,217),(129,229),(169,223),(204,203),(236,167),(251,109),(260,41),(262,2)]],hd,48)
  lat('brim',2,[(Y+y,0,-7,rx,rx*.97) for y,rx in [(87,204),(90,233),(98,240),(145,240),(155,231),(157,209)]],hd,48,lambda p,u:p+A(0,7*cos(u),0))
  egg('pom',2,(0,1584,-21),(56,46,56),hd,20,11)
  for i in range(25):
   u=i*2*pi/25
   egg('tuft',2,(43*sin(u),1584+rng.uniform(-16,16),-21+43*cos(u)),(16,19,16),hd,8,5)
  # brass snowflake pin
  for i in range(6):
   u=i*pi/3; c=A(101,Y+126,205)
   line('pin',7,[c,c+A(24*cos(u),24*sin(u),-11*cos(u))],3.6,hd)
  egg('pin',7,c,(8,8,8),hd,10,6)
 from groom import style
 style(male,Y,S,A,groups,hd,lat,blend,add)
 if male:
  from hood import tailor
  tailor(A,Y,S,grid,cord,egg,blend)
character()
top=max(p[:,1].max() for lst in groups.values() for p,*_ in lst)
for lst in groups.values():
 for p,*_ in lst:p[:,1]+=sat((p[:,1]-Y-144)/(top-Y-144))*(height-top)
for lst in groups.values():
 for p,*_ in lst:p[:,1]=np.minimum(p[:,1],height)



from math import pi,sin,cos
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
def unit(a):return a/np.maximum(1.e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def style(male,Y,S,A,groups,hd,lat,blend,add):
 rng=np.random.default_rng(133 if male else 320)
 rand=rng.uniform
 def sw(p):return blend(p[1],[(S-65,'Chest'),(S+134,'Head')])
 def lock(path,width,normal,depth=.54,n=15,k=7,fine=0,twist=.2):
  pts=np.array(path);pts[:,1]+=Y
  ts=np.linspace(0,1,n)
  q=CubicSpline(np.linspace(0,1,len(pts)),pts)(ts)
  q=gaussian_filter1d(q,.94,axis=0,mode="nearest")
  tangent=unit(np.gradient(q,axis=0))
  sideways=unit(np.cross(normal,tangent));out=unit(np.cross(tangent,sideways))
  angle=np.sin(ts*4.3+.2)*twist
  u=sideways*np.cos(angle[:,None])+out*np.sin(angle[:,None]);r=np.cross(tangent,u)
  rad=width*np.interp(ts,[0,.12,.32,.58,.76,.92,1],[.26,.81,1,.94,.73,.31,.012])
  def tube(g,p,wide,thick,count):
   # Close on the hidden side so the visible half has continuous grain.
   angles=np.arange(count)*(2*pi/count)-pi*.5
   surface=p[:,None,:]+wide[:,None,None]*(u[:,None,:]*np.cos(angles)[None,:,None]+thick*r[:,None,:]*np.sin(angles)[None,:,None])
   offset=rand(.005,.64)
   coords=[(offset+.33*j/count,t) for t in ts for j in range(count)]
   faces=[]
   for i in range(n-1):
    for j in range(count):
     a=i*count+j;b=i*count+(j+1)%count
     faces.extend([(a,b,b+count),(b+count,a+count,a)])
   add(g,3,surface.reshape(-1,3),faces,coords,hd if male else sw)
  tube('locks',q,rad,depth,k)
  if fine:
   for i in range(fine):
    bias=rand(-.8,.8)
    near=bias+rand(-.21,.21)*np.sin(8*ts)
    sep=rad*near+rand(-19,19)*ts**3
    rise=depth*rad*np.sqrt(np.maximum(0,1-near*near))+rand(4,14)*np.sin(pi*ts)**2
    p=q+sep[:,None]*u+rise[:,None]*r
    tube('locksFine',p,rand(1.05,2.6)*np.sin(pi*ts*.99)**.52,.65,3)
 if not male:
  # Cascading back layers and underlayer below the brim
  for i,t in enumerate(np.linspace(1.38,2*pi-1.38,19)):
   side=sin(t);back=cos(t)
   h=rand(375,565)-100*abs(side);phase=rand(-1,1)
   points=[]
   for s in np.linspace(0,1,10):
    y=125-(h+125)*s
    x=side*(176+87*min(1,2.1*s))+sin(10*s+phase+i*.6)*s*27
    z=back*(174+84*min(1,2.1*s))+23*sin(11*s+phase)*s
    if abs(side)>.69:z-=min(1,s*3)*112
    points.append([x,y,z])
   lock(points,rand(39,56),[side,0,back],.73,18,7,1 if i%2 else 0,.36)
  # Separate face-framing waves, tucked under the rolled knit brim
  for a in [-1,1]:
   for j in range(6):
    b=j/5;h=rand(328,487)
    path=[[a*(12+124*b),126,156-36*b],[a*(83+86*b),87+23*b,180-59*b],
          [a*(146+63*b),45,149-69*b],[a*(157+68*b),-23,154-62*b],
          [a*(186+57*b),-94,197-63*b],[a*(227+45*b),-163,223-61*b],
          [a*(207+53*b),-240,254-54*b],[a*(169+62*b),-310,264-40*b],
          [a*(197+53*b),-h+18,249-22*b],[a*(174+61*b),-h-27,259-42*b]]
    for k,p in enumerate(path):
     p[0]+=rand(-5,5)+9*sin(j*2+k*.6);p[1]+=a*13*sin(k*.65)+rand(-5,5);p[2]+=rand(-4,4)
    lock(path,rand(30,43),[a*.35,0,1],.59,21,8,2,.6)
   for j in range(3):
    x=10*j
    lock([[a*67,114,181],[a*125,55,160],[a*(143+x),-13,147],[a*(134+x),-82,191],[a*(162+x),-140,229],[a*(184+x),-198,263],[a*(165+x),-262,274],[a*rand(110,169),-303-j*30,278]],8+j*3,[0,0,1],.56,17,5,0)
 else:
  lat('locksBase',3,[(Y+y,0,-12,rx,rz) for y,rx,rz in [(64,158,153),(96,195,179),(155,174,162),(198,118,121),(211,4,4)]],hd,40,lambda p,u:p+A(0,(32+19*cos(2*u)+5*sin(9*u))*max(0,1-(p[1]-Y-64)/89),0))

  for j in range(3):
   for i in range(15):
    x=(i-7)*24+rand(-9,8)
    reach=rand(15,64)+j*30-79*(abs(x)/175)**3
    lean=rand(-71,-26)+x*.095
    path=[]
    for t in np.linspace(0,1,7):
     xx=x*(.72+.28*t)+30+lean*t-26*sin(pi*t)+15*sin(t*6+i*.53)
     if abs(xx)>134:xx=np.sign(xx)*(134+.4*(abs(xx)-134))
     path.append([xx,(245-abs(x)*.395)*(1-t)+reach*t,157+12*j+41*sin(t*2.28)-.00164*xx*xx-31*(1-t)**3])
    lock(path,rand(15,26),[0,.07,1],.6,13,7,j==2,.42)
  for a in (-1,1):
   for i in range(4):
    lock([[a*108,157,101],[a*165,84,137],[a*(167+i*6),39,127],[a*(174+i*6),-15,111],[a*rand(143,190),rand(-110,-31),116]],rand(18,27),[a*.48,.1,1],.6,12,7,i%2)



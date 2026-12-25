from math import pi,sin,cos
import numpy as np
def tailor(A,Y,S,grid,cord,egg,blend):
 def bind(p):return blend(p[1],[(S-55,'Chest'),(S+96,'Head')])
 def point(a,t,offset=0):
  c=cos(a);s=sin(a)
  pinch=max(0,c)**12
  ry=246+14*c+23*pinch+56*sin(t*pi)**1.35*max(c,0)
  scale=np.sqrt(max(.0001,1-t**3.5))
  fold=(.30+.7*sin(t*pi))*(8*sin(10*a+6*t)+5*sin(18*a-7*t)+9*sin(6*a+t))
  x=(s*(282+22*sin(pi*t)+fold+offset)+12*pinch-9*t)*scale
  y=(c*(ry+fold+offset)-10*s+23*sin(pi*t)+18*max(0,-c))*scale
  z=253-69*s*s-31*(1-c)+28*pinch-541*t+15*sin(4*a+2*t)*s*s
  z=z*(1-t**4)-304*t**4
  return A(x,Y+y,z)
 angles=np.linspace(0,2*pi,60,endpoint=False)
 # Displaced outer cloth, rolled edge and dark fleece lining.
 grid('hood',1,[[point(a,t) for a in angles] for t in np.linspace(0,1,21)],bind)
 grid('lining',8,[[point(a,t,-14) for a in angles] for t in [.49,.36,.21,.12,.05,0]],bind)
 grid('binding',4,[[point(a,0,d) for a in angles] for d in [-14,-7,0]],bind)
 for t,r,mat in [(0,13,1),(.028,6,4),(.092,3,1),(.55,3,1)]:
  cord('hoodedge',mat,[point(a,t,1) for a in np.linspace(0,2*pi,75)],r,bind,6)
 for a in np.linspace(-2.27,2.27,64):
  cord('sew',9,[point(a,.062,2),point(a+.043,.062,2)],2.25,bind,4)
 for a in [0,1.93,-1.93]:
  cord('hoodedge',1,[point(a,t,2) for t in np.linspace(.1,.994,26)],4,bind,5)
 for a in [-1,1]:
  # Drawcord anchored in the rolled edge
  p=point(2.23*a,0)+A(0,0,9)
  egg('button',7,p,(20,20,9),bind,14,7)
  q=A(159*a,S-187+(23 if a==1 else 0),238)
  cord('tie',2,[p,p+A(-14*a,-12,36),A(a*170,S+5,247),A(a*148,S-39,254),A(a*164,S-92,242),q],6,bind,8)
  cord('tie',7,[q+A(0,6,0),q-A(0,22,0)],9,bind,9)
  egg('stud',7,q-A(0,21,0),(9,4,9),bind,8,4)
 # Embroidered star
 p=point(.63,.012,4)+A(0,0,10)
 for a in np.arange(6)*pi/3:
  cord('pin',7,[p,p+A(20*cos(a),21*sin(a),-9*cos(a))],3,bind,5)
 egg('stud',7,p,(7,7,6),bind,9,5)




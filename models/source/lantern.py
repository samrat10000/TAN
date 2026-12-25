import numpy as np, math, json, struct, random
from pathlib import Path
from math import sin,cos,pi
V=lambda *p:np.array(p,float)
def unit(v):return v/np.linalg.norm(v)
def uv(t,u,v):
 n=512 if t<2 else 256
 X,Y=(t*512,0) if t<2 else ((t-2)%4*256,512+(t-2)//4*256)
 return [(X+n*(.03+.94*u))/1024,(Y+n*(.03+.94*(1-v)))/1024]
def face(t,p,norm=None,tex=None):
 p=np.array(p,float)
 N=unit(np.cross(p[1]-p[0],p[2]-p[0]))
 if norm is None:norm=[N]*len(p)
 if tex is None and len(p)>4:tex=[(.5+.45*sin(2*pi*i/len(p)),.5+.45*cos(2*pi*i/len(p))) for i in range(len(p))]
 if tex is None:tex=[(0,0),(1,0),(1,1),(0,1)]
 if len(p)==4 and t in [0,2,3,9]:
  w,h=np.linalg.norm(p[1]-p[0]),np.linalg.norm(p[3]-p[0])
  scale=max(w,h,86 if t==0 else 48)
  tex=[(0,0),(w/scale,0),(w/scale,h/scale),(0,h/scale)]
 if t in [4,5] and len(set(p[:,1]))>1:
  tex=[(u, min(1,max(0,(k[1]-240)/59 if t==5 else (k[1]-109)/140))) for (u,v),k in zip(tex,p)]
 for j in range(1,len(p)-1):
  for k in (0,j,j+1):parts[int(t==1)].append([*p[k],*norm[k],*uv(t,*tex[k])])
def join(A,B,t,smooth=False,full=False):
 n=len(A)
 for i in range(n):
  j=(i+1)%n
  a,b=(0,1) if full else (i/n,(i+1)/n)
  ns=None
  if smooth:
   def normal(k):return unit(np.cross(A[(k+1)%n]-A[k-1],B[k]-A[k]))
   m,l=normal(i),normal(j);ns=[m,l,l,m]
  face(t,[A[i],A[j],B[j],B[i]],ns,[(a,0),(b,0),(b,1),(a,1)])
def ring(y,r,n=4,x=0,z=0):
 return [V(x+r*sin((i-.5)*2*pi/n)*(2**.5 if n==4 else 1),y,z+r*cos((i-.5)*2*pi/n)*(2**.5 if n==4 else 1)) for i in range(n)]
def lat(rows,n=4,x=0,z=0,s=False,caps=True):
 A=None
 for y,r,t,*offset in rows:
  B=ring(y,r,n,x+(offset or [0])[0],z)
  if A is None:
   if caps:face(t,B[::-1],tex=[(.5+.42*sin(2*pi*i/n),.5+.42*cos(2*pi*i/n)) for i in range(n)])
  else:join(A,B,t,s,n==4)
  A=B
 if caps:face(t,A,tex=[(.5+.42*sin(2*pi*i/n),.5+.42*cos(2*pi*i/n)) for i in range(n)])
def tube(path,r,t=0,n=4,caps=True):
 P=np.array(path,float)
 D=unit(P[1]-P[0]);U=unit(np.cross(D,np.eye(3)[np.argmin(abs(D))]))
 for i,p in enumerate(P):
  D=unit(P[min(i+1,len(P)-1)]-P[max(i-1,0)])
  W=unit(np.cross(D,U));U=np.cross(W,D)
  R=r[i] if isinstance(r,list) else r
  B=[p+R*(U*cos((j+.5)*2*pi/n)+W*sin((j+.5)*2*pi/n)) for j in range(n)]
  if i:join(A,B,t,n>4)
  elif caps:face(t,B[::-1])
  A=B
 if caps:face(t,A)
def count(msg):print(msg,sum(map(len,parts))//3)
def model(L):
 global parts
 parts=[[],[]];hi=L==0;lo=L==2
 random.seed(18)
 lat([[(42,76,0),(50,88,0),(58,88,0),(76,112,0),(79,119,3),(86,119,0),(91,108,0),(103,108,0),(107,101,3)],[(42,79,0),(78,118,0),(90,118,3),(105,102,0)],[(42,78,0),(106,104,3)]][L])
 join(ring(102,93),ring(366,116),1,full=True)
 for a in [-1,1]:
  for b in [-1,1]:
   P=ring(101,10,4,a*95,b*95);Q=ring(368,12,4,a*118,b*118)
   join(P,Q,0,full=True)
   if hi:
    for y,r in [(109,12),(345,14)]:
     c=95+(y-101)*.087
     lat([(y,r,0),(y+6,r,3),(y+11,r-2,0)],4,a*c,b*c,caps=False)
 if not lo:
  for a in [-1,1]:
   tube([(a*95,104,102),(a*112,263,119),(a*91,315,122),(a*54,344,124),(0,359,124)] if hi else [(a*105,227,113),(a*97,311,122),(a*34,361,125)],5,0,caps=False)
 lat([[(355,124,0),(362,133,3),(373,133,0),(379,151,0),(388,151,0),(391,144,3),(444,82,0),(486,56,0),(499,56,0)],[(355,130,0),(379,151,0),(390,151,3),(484,56,0),(499,56,0)],[(355,130,0),(378,145,0),(469,54,0)]][L])
 # scalloped snow skirt
 def snow(y,r,H,R,top,N):
  def square(a):
   x,z=sin(a),cos(a);q=max(abs(x),abs(z))
   return V(x/q,0,z/q)
  vec=[square((i/N-.125)*2*pi) for i in range(N)]
  rnd=random.uniform
  A=[v*(r+rnd(-3,2))+V(0,y+rnd(-9,3),0) for v in vec]
  B=[v*(r+4+rnd(-2,3))+V(0,y+9+rnd(-3,5),0) for v in vec]
  C=[v*(R+rnd(-4,3))+V(0,H+rnd(-3,3),0) for v in vec]
  if not lo:
   join([v*(r-10)+V(0,y+1,0) for v in vec],A,2,True)
   join(A,B,2,True)
  if hi and not top:
   M=[v*(86+rnd(-5,5))+V(0,459+rnd(-6,6),0) for v in vec]
   join(B,M,2,True);join(M,C,2,True)
  else:join(B if not lo else [p-V(0,10 if top else 9,0) for p in B],C,2,True)
  if top:
   for i in range(N):face(2,[C[i-1],C[i],V(3,600,0)])
 snow(390,149,498,44,False,[24,12,4][L])
 lat([[(482,47,0),(504,47,3),(544,47,8),(551,69,0),(559,69,3),(578,32,0)],[(482,46,0),(543,46,8),(556,68,0),(575,36,0)],[(466,53,0),(565,53,8)]][L])
 snow(559,68,590,33,True,[16,8,4][L])
 count('shell')
 # wall mount
 def plate(y,w,h,z,d,t):
  A=[V(-w,y-h,z),V(w,y-h,z),V(w,y+h,z),V(-w,y+h,z)]
  B=[p+V(0,0,d) for p in A]
  join(A,B,t);face(t,A[::-1]);face(t,B)
 plate(192,40,158,-218,17,0)
 tube([(0,68,-208),(0,68,-75)],29,0,caps=not lo)
 if not lo:
  tube([(0,330,-205),(0,366,-106)],19)
  tube([(0,190,-205),(0,129,-178),(0,96,-140),(0,80,-99)],10)
  if hi:
   plate(192,32,149,-203,6,9)
   for y in [116,273]:tube([(0,y,-199),(0,y,-188)],10,3,6)
   for a in [-1,1]:tube([(a*26,347,-208),(a*26,354,-208)],9,2)
 # low foot
 lat([(0,38,0),(13,53,3),(44,66,0)] if not lo else [(0,43,0),(45,64,0)])
 count('mount')
 # candle
 n=[12,8,4][L]
 if not lo:lat([(106,48,3),(119,66,3),(123,66,3)],n,s=True,caps=not lo)
 A=ring(104,41,n);B=ring(241,41,n)
 for p in B:p[1]+=random.uniform(-7,6)
 join(A,B,4,True);C=ring(230,17,n);join(B,C,4,True);face(4,C)
 if hi:
  for i in [0,1,2,4,8,10,11]:
   p=B[i];x,z=p[0],p[2]
   lat([(p[1]-random.randint(27,79),3,4),(p[1]-13,6,4),(p[1]-1,2,4)],4,x*.95,z*.95,True,False)
 if not lo:tube([(0,227,0),(2,249,0)],2.6,0)
 lat([(245,4,5),(257,12,5),(271,8,5,2),(299,1,5,10)] if not lo else [(229,12,5),(301,1,5,9)], [8,6,4][L],s=True,caps=not lo)
 count('candle')

 if not lo:
  for x,y,z,h in [(-137,394,151,63),(122,394,151,85),(140,394,150,37),(151,395,-120,47),(-150,394,-77,55),(49,563,69,34)][:6 if hi else 2]:
   lat([(y-h,.6,2),(y+6,6,2,2)],4,x,z,True,False)
 # festive tie
 O=V(-66,345,152)
 for a in [-1,1]:
  P=O+V(0,0,12)
  pts=[P,P+V(a*20,16,6),P+V(a*42,15,4),P+V(a*43,0,-3),P+V(a*23,-5,-7),P+V(0,0,-5)]
  if lo:face(7,[P,P+V(a*41,18,0),P+V(a*34,-8,0)])
  else:
   if not hi:pts=[pts[i] for i in [0,2,3,5]]
   for i,(p,q) in enumerate(zip(pts,pts[1:])):
    u,v=[V(0,6,4*cos(j*1.2)) for j in [i,i+1]]
    face(7,[p-u,q-v,q+v,p+u])
  path=[P,P+V(a*14,-21,5),P+V(a*21,-44,0),P+V(a*33,-65+a*14,5)]
  if not hi:path=[path[0],path[-1]]
  for p,q in zip(path,path[1:]):
   u=V(9,3*a,1);face(7,[p-u,q-u,q+u,p+u])
  if hi:
   for j in range(7):
    p=q+u*(j/3-1)
    face(7,[p,p+V(2,0,0),p+V(a*3,-random.uniform(2,10),2)])
 if not lo:tube([O+V(-8,0,1),O+V(8,0,2)],21,7,6 if hi else 4)
 for index,d in enumerate([V(112,30,-6),V(-71,-41,0),V(-53,32,-6),V(62,-49,-6)][:4 if hi else 2]):
  P=O+V(0,0,-8);U=unit(d);W=V(-U[1],U[0],0)
  face(6,[P-W*4,P+W*4,P+d])
  for j in range([18,5,1][L]):
   a=(-1)**j
   p=P+d*(j/[23,7,3][L]);q=p+U*random.uniform(24,39)+W*a*random.uniform(10,26)+V(0,0,random.uniform(-9,9))
   w=W*[3.4,7,15][L]
   face(6,[p-w,p+w,q])
 if hi:
  for y in [156,289]:
   x=95+(y-101)*.087
   tube([(x,y-14,x+11),(x,y+14,x+11)],8,3,5)
  tube([(-103,209,110),(-81,209,116)],8,3)
 tube([O+V(0,19,-33),O+V(0,18,0),O],9,7,caps=False) if not lo else tube([O+V(0,19,-33),O],8,7,caps=False)
 if hi:
  for j in range(64):
   d=[V(112,30,-6),V(-71,-41,0),V(-53,32,-6),V(62,-49,-6)][j%4]
   p=O+V(0,0,-8)+d*random.uniform(.05,.86)
   w=unit(V(-d[1],d[0],0))
   face(6,[p-2*w,p+2*w,p+unit(d)*32+w*random.uniform(-25,25)+V(0,0,random.uniform(-14,14))])
 elif not lo:
  tube([(-103,209,110),(-81,209,116)],8,3)
 count('total')
 return parts



buf=bytearray()
g=dict(asset=dict(version='2.0',generator='Winter Lantern Workshop'),scene=0,scenes=[],nodes=[],meshes=[],materials=[],images=[],textures=[],accessors=[],bufferViews=[])
def view(data):
 buf.extend(bytes(-len(buf)%4))
 g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)));buf.extend(data)
 return len(g['bufferViews'])-1
def acc(a):
 a=np.ascontiguousarray(a,dtype='<f4' if a.ndim>1 else '<u2')
 assert np.isfinite(a).all()
 v=view(a.tobytes())
 g["bufferViews"][v]["target"]=34962 if a.ndim>1 else 34963
 g['accessors'].append(dict(bufferView=v,componentType=5126 if a.ndim>1 else 5123,count=len(a),type='VEC'+str(a.shape[1]) if a.ndim>1 else 'SCALAR',min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist()))
 return len(g['accessors'])-1
for i,m in enumerate(['BaseColor','Normal','ORM','Emission']):
 g['images'].append(dict(name=m,mimeType='image/png',bufferView=view(Path(m+'.png').read_bytes())))
 g['textures'].append(dict(source=i))
for i,m in enumerate(['Iron • wax • winter trim','Frosted glass']):
 mat=dict(name=m,doubleSided=True,alphaMode=['OPAQUE','BLEND'][i],pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2)),normalTexture=dict(index=1),occlusionTexture=dict(index=2))
 if not i:
  mat.update(emissiveTexture=dict(index=3),emissiveFactor=[1,1,1],extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=4)))
  g['extensionsUsed']=['KHR_materials_emissive_strength']
 g['materials'].append(mat)
for L in range(3):
 name='prop_lantern_wall_LOD'+str(L)
 g['scenes'].append(dict(name=name,nodes=[L]));g['nodes'].append(dict(name=name,mesh=L))
 prim=[]
 for i,part in enumerate(model(L)):
  a=np.array(part)
  a[:,:3]/=1000
  triangles=a.reshape(-1,3,8)
  b,c=(triangles[:,1:]-triangles[:,:1]).transpose(1,0,2)
  det=b[:,6]*c[:,7]-c[:,6]*b[:,7]
  T=np.repeat((b[:,:3]*c[:,7,None]-c[:,:3]*b[:,7,None])/det[:,None],3,axis=0)
  N=a[:,3:6];T-=N*(T*N).sum(1)[:,None];T/=np.linalg.norm(T,axis=1)[:,None]
  a,idx=np.unique(np.round(np.c_[a,T,np.repeat(np.sign(det),3)],7),axis=0,return_inverse=True)
  prim.append(dict(attributes=dict(POSITION=acc(a[:,:3]),NORMAL=acc(a[:,3:6]),TEXCOORD_0=acc(a[:,6:8]),TANGENT=acc(a[:,8:])),indices=acc(idx.flatten()),material=i))
 g['meshes'].append(dict(name=name,primitives=prim))
buf.extend(bytes(-len(buf)%4));g['buffers']=[dict(byteLength=len(buf))]
j=json.dumps(g).encode();j+=b' '*(-len(j)%4)
Path('../prop_lantern_wall.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)



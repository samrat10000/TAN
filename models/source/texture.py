from block import male,name,np
from scipy.ndimage import gaussian_filter as blur
from PIL import Image
rng=np.random.default_rng(423)
def sat(x):return np.clip(x,0,1)
def blend(a,b,w):return a+(np.array(b)-a)*np.array(w)[...,None]
def noise(s):
 a=blur(rng.normal(size=(n,n)),s)
 return a/a.std()
def g(x):return np.exp(-x*x)
maps=[Image.new('RGB',(2048,2048)) for _ in range(3)]
for i in range(10):
 n=1024 if i<2 else 512
 y,x=(np.indices((n,n))+.5)/n
 r=.72+0*x;metal=0*x;ao=1+0*x
 f,h,k,q=noise(0),noise(1.3),noise(6),noise(34)
 z=.1*f+.045*h
 if i==0:
  C=np.array([163,97,62] if male else [180,106,72])*(1+.016*f+.018*k)[...,None]
  r=.64+.015*f;z=.036*f
 if i==1:
  wool=.056*f+.044*h+.026*k+.035*q+.012*np.sin(2200*(x-y))
  C=np.array([24,69,53] if male else [134,20,36])*(1+wool[...,None])
  z=.258*f+.12*h+.052*np.cos(1900*(x+y));r=.83+.047*f
 if i==2:
  # chevron loops and twisted yarn
  u=x*68;w=y*21+.48*abs((u%1)-.5)*2
  loop=np.cos(2*np.pi*u)*.45+np.cos(2*np.pi*w)*.41+.15*np.sin(2*np.pi*w*3)
  z=.91*loop+.16*f+.19*np.cos(2*np.pi*u/3)
  C=np.array([129,131,126] if male else [244,217,174])*(.94+.095*loop[...,None]+.045*f[...,None]+.018*h[...,None])
  ao-=.16*sat(-loop);r+=.14
 if i==3:
  # Long fibres follow the length of each lock. Different bundles sample different strips.
  from scipy.ndimage import map_coordinates
  fibres=noise((74,.58));bundle=noise((110,4.3))
  coords=[y*n,x*n+2.4*np.sin(10*y+7*x)+.68*np.sin(16*y+23*x)]
  strand=map_coordinates(fibres,coords,mode='wrap')
  flow=map_coordinates(bundle,coords,mode='wrap')
  factor=np.exp(.29*strand+.16*flow+.04*f)*(.77+.24*np.sin(np.pi*y))
  C=np.array([35,23,18] if male else [43,25,19])*factor[...,None]
  z=.19*strand+.24*flow;r=.58+.037*strand+.018*flow
 if i==4:
  C=np.array([96,49,29])*(1+.07*k+.064*h+.08*q+.043*f)[...,None]
  z=.16*h+.09*f+.16*k;r=.48+.057*h+.04*q
 if i==5:
  C=np.array([36,47,59] if male else [37,29,35])*(1+.05*f+.05*h+.06*q+.04*np.sin(913*(x+y)))[...,None]
  z=.08*f+.075*np.sin(913*(x+y));r+=.10
 if i==6:
  C=np.array([255,248,226])*(1+.01*k)[...,None];r=.2+0*x;z*=0
 if i==7:
  C=np.array([190,131,60])*(1+.036*f+.041*h+.075*k)[...,None]
  metal+=.87;r=.37+.07*h;z=.078*f+.053*h
 if i==8:
  C=np.array([20,13,12])*(1+.04*f+.06*h)[...,None];r+=.04
 if i==9:
  C=np.array([204,168,110])*(1+.06*f+.04*h)[...,None];z=.17*np.sin(420*(x-y))+.08*f
 dy,dx=np.gradient(z);N=np.stack([-dx,dy,1+0*x],2);N/=np.linalg.norm(N,axis=2,keepdims=True)
 pos=(i*1024,0) if i<2 else ((i-2)%4*512,1024+(i-2)//4*512)
 for im,data in zip(maps,[C,(1+N)*127.5,255*np.dstack([ao,sat(r),metal])]):
  im.paste(Image.fromarray(np.clip(data,0,255).astype('uint8')),pos)
for im,t in zip(maps,['albedo','normal','orm']):im.save(name+t+'.png',compress_level=2)

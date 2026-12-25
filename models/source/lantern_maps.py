import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
rng=np.random.default_rng(137)
maps=[Image.new(m,(1024,1024)) for m in ['RGBA','RGB','RGB','RGB']]
for i,(col,rough,metal) in enumerate([
((69,67,63),.55,.88),((167,196,201),.21,0),((223,233,240),.86,0),((188,126,56),.4,.85),((245,193,116),.54,0),((255,214,109),.5,0),((27,84,54),.72,0),((169,21,30),.77,0),((38,32,29),.85,.15),((86,75,61),.5,.8)]):
 n=512 if i<2 else 256
 y,x=(np.indices((n,n))+0.5)/n
 def noise(s):
  a=gaussian_filter(rng.normal(size=x.shape),s)
  return a/a.std()
 def sat(t):return np.clip(t,0,1)
 def mix(a,b,t):return a+(np.array(b)-a)*np.asarray(t)[...,None]
 f,g,h,k=noise(0),noise(1),noise(5),noise(18)
 d=np.minimum.reduce([x,y,1-x,1-y])-.03
 e=sat(1-d*14)
 a=1+0*x; ao=a.copy();em=np.zeros((*x.shape,3))
 c=np.array(col)*(1+(.065*f+.06*g+.05*h+.06*k)[...,None])
 r=rough+.042*f+.05*h;m=metal+0*x
 z=.08*f+.14*g+.34*h
 if i in [0,3,9]:
  rust=sat(2.12*e+.47*k+.36*h+.22*g+.12*f-1.21)
  wear=sat(1.3-87*d+.27*h+.25*g)
  c=mix(c,(147,69,32),rust*.92)*(1+.1*f[...,None])
  c=mix(c,(168,150,119) if i!=3 else (245,189,101),wear*.83)
  r+=.3*rust-.24*wear;m*=1-.85*rust
  ao-=.24*rust
  z+=.45*noise(9)-rust*.45-.85*wear
 if i==1:
  soot=sat((.29-y)*3.9+.1*h+.08*k)*sat(1.3-2*abs(x-.5))
  ice=sat((.18-d)*5+abs(x-.5)*abs(y-.5)*4.7+.14*h+.14*g+.07*f-.86)
  c=mix(mix(c,(48,32,25),soot),(228,238,248),ice)
  a=.072+.025*g+.015*h+.64*ice+.62*soot+.025*noise((15,1))
  r+=.48*ice+.32*soot;z=.38*k+.09*h+ice*.25*g
 if i==2:
  c=col*(1+(.024*f+.022*g+.017*h)[...,None]);z=.10*f+.11*g+.2*h
 if i==4:
  c=mix(c,(255,230,179),.85+.025*h);z*=.15;em=mix(em,(145,58,9),sat(1-2*y)**2)
 if i==5:
  c=mix(c,(255,92,13),y);em=mix(np.array([255,99,8]),[255,239,143],1-y**1.4)
 if i==7:z=.13*np.sin(x*690)+.09*np.sin(y*579)+.05*f
 if i==8:
  hole=sat((.31-abs((x*5)%1-.5))*45)*sat((.31-abs(y-.5))*36)
  c=mix(c,(9,6,4),hole); z-=hole*2;em=mix(em,(95,31,4),hole)
 dy,dx=np.gradient(z);N=np.stack([-dx,dy,np.ones_like(x)],2);N/=np.linalg.norm(N,axis=2,keepdims=True)
 for img,data in zip(maps,[np.dstack([c,255*sat(a)]),127.5*(1+N),255*np.dstack([ao,sat(r),sat(m)]),em]):
  img.paste(Image.fromarray(np.clip(data,0,255).astype('uint8')),((i*512,0) if i<2 else ((i-2)%4*256,512+(i-2)//4*256)))
for img,name in zip(maps,['BaseColor','Normal','ORM','Emission']):img.save(name+'.png')

from block import *
def animate(g,acc):
 g['animations']=[]
 for clip,N in [('Idle',120),('ColdIdle',90),('Walk',30),('Run',22),('Wave',72),('PickUp',72),('OpenPresent',96),('Laugh',66),('Hug',108),('Sit',60),('WarmHands',84)]:
  frames=[];pos=[];face=[]
  for i in range(N+1):
   t=i/N;c=cos(2*pi*t);s=sin(2*pi*t);pulse=sin(t*pi)**2
   def ease(z):
    z=max(0,min(z,1));return z*z*(3-2*z)
   def reach(a,b=1):return ease(t/a)*ease((1-t)/(1-b)) if b<1 else ease(t/a)
   m=reach(.32,.71);w=reach(.27,.77)
   R={};dx=dy=dz=0
   blink=max(0,1-abs(t-.74)*18);smile=laugh=surprise=sad=op=0
   R['Chest']=[1.3*s,1.7*c,0];R['Head']=[-s,4*s,1.5*c]
   if clip in ['Walk','Run']:
    run=clip=='Run';dy=(36 if run else 18)*s*s-9;dx=12*c
    R['Chest']=[12 if run else 3,9*c,2*s];R['Head']=[-7 if run else -2,-6*c,0]
   if clip=='ColdIdle':
    R['Chest']=[7+1.2*sin(32*pi*t),0,1.7*s];R['Head']=[10+1.4*sin(32*pi*t),6*s,0];sad=.5
   if clip=='Wave':R['Head']=[-3*w,-9*w,7*w];smile=w
   if clip=='PickUp':
    R['Chest']=[32*m,0,0];R['Head']=[19*m,0,0];dy=-172*m;dz=-73*m
   if clip=='OpenPresent':
    R['Head']=[23*m-12*pulse,4*s,0];R['Chest']=[12*m,0,0];surprise=reach(.68,.78);op=.2*surprise
   if clip=='Laugh':
    laugh=w;R['Chest']=[(6-6*sin(10*pi*t))*w,0,0];R['Head']=[-16*w+4*w*sin(10*pi*t),0,4*s];dy=-8*w*(1+c)
   if clip=='Sit':
    m=ease(t/.82);dy=-(H-K-14)*m;dz=-(H-K)*m;R['Chest']=[16*sin(m*pi),0,0];R['Head']=[-8*sin(m*pi),0,0]
   if clip=='Hug':R['Head']=[6*m,19*m,9*m];smile=m
   if clip=='WarmHands':R['Chest']=[7*m,0,0];R['Head']=[16*m,0,0];op=m*.46
   for a,b in sides:
    u=-3+s;z=2+.6*c;el=-3;tw=0;fore=0;th=knee=foot=0
    if clip in ['Walk','Run']:
     th=-a*c*(39 if run else 24);knee=(7 if run else 2)+max(0,a*s)*(56 if run else 28)
     foot=-th-knee*.8
     u=a*c*(33 if run else 22);el=-58 if run else -13-6*a*s;z=6
    if clip=='Wave' and a==-1:
     z+=w*(118+10*sin(6*pi*t));u-=22*w;el-=24*w;fore=(34+16*sin(6*pi*t))*w
    if clip=='PickUp':th=-49*m;knee=91*m;foot=-42*m;u=-49*m;el=-17*m;z=6;tw=-a*15*m;fore=-15*m
    if clip=='Sit':th=-90*m;knee=90*m;u=-36*m;el=-23*m;z=7
    if clip=='Laugh':u=-19*w;el=-48*w;tw=-a*24*w;fore=-18*w
    if clip=='Hug':
     u=-83*m;el=-8*m;z=12*m;tw=-a*9*m;fore=-26*m
    if clip in ['ColdIdle','WarmHands','OpenPresent']:
     cold=clip=='ColdIdle';hot=clip=='WarmHands';f=1 if cold else m
     u=(-29 if cold else -43 if hot else -32-19*pulse)*f
     el=(-96 if cold else -87 if hot else -48-15*pulse)*f
     tw=-a*(48 if hot or cold else 30)*f;z=(7 if cold else 4)*f
     fore=(-19 if cold else -24 if hot else -9)*f
     if hot:el+=a*6*f*sin(12*pi*t)
    R['Arm'+b]=[u,tw,z*a];R['Forearm'+b]=[el,0,fore*a]
    R['Thigh'+b]=[th,0,0];R['Shin'+b]=[knee,0,0];R['Foot'+b]=[foot,0,0]
    R['Hand'+b]=[0,0,(a*8*sin(6*pi*t)*w if clip=='Wave' and a==-1 else 0)]
   frames.append(R);pos.append((P['Hips']+A(dx,dy,dz))/1000);face.extend([blink*(1-laugh),smile,laugh,surprise,sad,op])
  time=acc(np.arange(N+1)/30)
  an=dict(name=clip,samplers=[],channels=[])
  def track(j,k,val):
   an['channels'].append(dict(sampler=len(an['samplers']),target=dict(node=j,path=k)))
   an['samplers'].append(dict(input=time,output=acc(np.array(val)),interpolation='LINEAR'))
  for b in frames[0]:
   angles=np.array([r[b] for r in frames])
   track(bones.index(b),'rotation',Rot.from_euler('xyz',angles,degrees=True).as_quat())
  track(0,'translation',pos);track(len(bones)+1,'weights',face)
  g['animations'].append(an)



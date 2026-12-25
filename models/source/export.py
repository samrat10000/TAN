from block import *
labels=['Blink','Smile','Laugh','Surprise','Sad','OpenMouth']
def pack(path,L,rig=True):
 buf=bytearray()
 g=dict(asset=dict(version='2.0',generator='Winter / atelier'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],images=[],textures=[],accessors=[],bufferViews=[])
 def view(data,t=None):
  buf.extend(bytes(-len(buf)%4))
  g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
  if t:g['bufferViews'][-1]['target']=t
  buf.extend(data)
  return len(g['bufferViews'])-1
 def acc(a,d=5126,t=None):
  a=np.ascontiguousarray(a,dtype={5126:'<f4',5123:'<u2',5121:'u1'}[d])
  assert np.isfinite(a).all()
  v=view(a.tobytes(),t)
  g['accessors'].append(dict(bufferView=v,componentType=d,count=len(a),type=('MAT4' if a.shape[1]==16 else 'VEC'+str(a.shape[1])) if a.ndim>1 else 'SCALAR',min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist()))
  return len(g['accessors'])-1
 for i,m in enumerate(['albedo','normal','orm']):
  g['images'].append(dict(name=m,mimeType='image/jpeg',bufferView=view(Path(name+m+'.jpg').read_bytes())))
  g['textures'].append(dict(source=i))
 for i,m in enumerate(['Winter clothing','Expression','Skin','Hair']):
  mat=dict(name=m,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2)),normalTexture=dict(index=1,scale=[.94,.62,.1,.84][i]),occlusionTexture=dict(index=2))
  g['materials'].append(mat)
 if rig:
  mats=[]
  for b in bones:
   par=parents[b]
   rec=dict(name=b,translation=((P[b]-(P[par] if par else 0))/1000).tolist())
   kids=[bones.index(c) for c in bones if parents[c]==b]
   if kids:rec['children']=kids
   g['nodes'].append(rec)
   mat=np.eye(4);mat[3,:3]=-P[b]/1000;mats.append(mat.flatten())
  g['skins']=[dict(name='WinterHumanoid',joints=list(range(len(bones))),inverseBindMatrices=acc(np.array(mats)),skeleton=0)]
  g['scenes'][0]['nodes'].append(0)
 total=0
 for mat in range(4):
  pts=[];uvs=[];tris=[];ws=[];delta=[];start=0
  for (grp,mi),objects in groups.items():
   if mi!=mat:continue
   if L and grp=='locksFine':continue
   if L==2 and grp in ['trim','eyelet','lace','fringe','mouth','pocket']:continue
   for p,f,u,w,m in objects:
    frac=[.91,.385,.134][L]
    if grp=='face':frac=[1,.53,.16][L]
    if grp=='hands':frac=[.54,.18,.06][L]
    if grp=='eyes':frac=[.71,.30,.11][L]
    if grp in ['hair','button','eyelet']:frac=[.76,.29,.08][L]
    if grp in ['scarf','coat','lapel','sleeve','boot','pants','brim'] and not L:frac=1
    if mat==1 and L==0:frac=1
    if L==1:frac*=.93
    if L==2:frac*=1.138 if not male else 1.04
    if L==2 and grp in ('sew','stubble','tuft','fly','stud','tab','pin'):continue
    if mat==3:frac=[1,.44 if male else .52,.183 if male else .16][L]
    if male and L and grp in ['binding','lining','hood']:
     # Keep identical loops at the hood opening, including the lining.
     rings={'hood':([0,1,2,4,6,9,12,15,17,19,20],[0,2,7,13,18,20]),
            'binding':([0,2],[0,2]),'lining':([0,2,4,5],[0,2,5])}[grp][L-1]
     ids=np.array([j*60+i for j in rings for i in range(0,60,2 if L==1 else 3)])
     n=30 if L==1 else 20
     p=p[ids]
     if grp=='hood':p[:,1]+=sat((p[:,1]-Y-150)/(p[:,1].max()-Y-150))*(height-p[:,1].max())
     w=[w[i] for i in ids];u=u[ids]
     f=[]
     for k in range(len(p)-n):
      b=k//n*n+(k+1)%n
      f.extend([(k,b,b+n),(b+n,k+n,k)])
     f=np.array(f);frac=1
    if male and L==2 and grp=='hoodedge':continue
    if male and L==2 and grp=='locksBase':frac=.34
    if frac<1:
     q,t=fs.simplify(p.copy(),f.astype(np.int32),target_count=max(4,int(frac*len(f))),agg=7)
     if len(t):
      ids=cKDTree(p).query(q)[1]
      u=u[ids];w=[w[i] for i in ids]
      if m is not None:m=m[:,ids]
      p,f=q,t
    pts.append(p);tris.append(f+start);uvs.append(u);ws+=w;start+=len(p)
    if m is not None:delta.append(m)
  p=np.vstack(pts);f=np.vstack(tris);u=np.vstack(uvs)
  a,b,c=p[f].transpose(1,0,2);N=np.cross(b-a,c-a)
  norm=np.zeros_like(p)
  for j in range(3): np.add.at(norm,f[:,j],N)
  norm=unit(norm);norm[np.linalg.norm(norm,axis=1)<.99999]=[0,1,0]
  ua,ub,uc=u[f].transpose(1,0,2)
  h=ub-ua;k=uc-ua
  T=(b-a)*k[:,1,None]-(c-a)*h[:,1,None]
  T*=np.sign(h[:,0]*k[:,1]-h[:,1]*k[:,0])[:,None]
  tan=np.zeros_like(p)
  for j in range(3):np.add.at(tan,f[:,j],T)
  tan-=norm*(tan*norm).sum(1)[:,None]
  bad=np.linalg.norm(tan,axis=1)<.00001
  tan[bad]=np.cross(norm[bad],np.eye(3)[abs(norm[bad]).argmin(1)])
  tan=np.c_[unit(tan),-np.ones(len(tan))]
  attr=dict(TANGENT=acc(tan,t=34962),POSITION=acc(p/1000,t=34962),NORMAL=acc(norm,t=34962),TEXCOORD_0=acc(u,t=34962))
  if rig:
   ids=np.zeros((len(ws),4));weights1=ids.copy()
   for ii,d in enumerate(ws):
    for j,(k,val) in enumerate(sorted(d.items(),key=lambda kv:-kv[1])[:4]):
     if val>0:ids[ii,j]=bones.index(k);weights1[ii,j]=val
   weights1/=weights1.sum(1,keepdims=True)
   attr.update(JOINTS_0=acc(ids,5121,34962),WEIGHTS_0=acc(weights1,t=34962))
  total+=len(f)
  pr=dict(attributes=attr,indices=acc(f.flatten(),5123,34963),material=mat)
  nm=name+['_Winter','_Face','_Skin','_Hair'][mat]+'_LOD'+str(L)
  mesh=dict(name=nm,primitives=[pr])
  if delta:
   pr['targets']=[dict(POSITION=acc(a/1000,t=34962)) for a in np.concatenate(delta,axis=1)]
   mesh.update(weights=[0]*6,extras=dict(targetNames=labels))
  g['meshes'].append(mesh)
  node=dict(name=nm,mesh=mat)
  if rig:node['skin']=0
  g['scenes'][0]['nodes'].append(len(g['nodes']));g['nodes'].append(node)
 if rig:
  from motion import animate
  animate(g,acc)
 buf.extend(bytes(-len(buf)%4));g['buffers']=[dict(byteLength=len(buf))]
 j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 Path(path).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
 print(path,total,len(buf))
if 'test' in sys.argv:pack(name+'.glb',0,False)
else:
 for i in range(3):pack('../'+name+'_LOD'+str(i)+'.glb',i)







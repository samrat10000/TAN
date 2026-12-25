from pine import *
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
 for i,m in enumerate(['albedo','normal','orm','emission']):
  g['images'].append(dict(name=m,mimeType='image/jpeg',bufferView=view(Path(name+m+'.jpg').read_bytes())))
  g['textures'].append(dict(source=i))
 for i,m in enumerate(['Twelfth Night']):
  mat=dict(name=m,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2)),normalTexture=dict(index=1,scale=[.94,.62,.1][i]),occlusionTexture=dict(index=2))
  mat.update(emissiveTexture=dict(index=3),emissiveFactor=[1,1,1],extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=5)))
  g['extensionsUsed']=['KHR_materials_emissive_strength']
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
 for mat,target in enumerate(groups):
  pts=[];uvs=[];tris=[];ws=[];delta=[];start=0
  for (grp,mi),objects in groups.items():
   if (grp,mi)!=target:continue
   if L==2 and grp in ['trim','eyelet','lace','fringe','mouth','pocket']:continue
   for number,(p,f,u,w,m) in enumerate(objects):
    if L==2 and ((grp=='Lights' and number%2) or (grp=='Ornaments' and number%4>1)):continue
    frac=[1,.42,.089][L]
    if grp=='COL':frac=1
    if grp=='Lights' and L==2 and len(pts)%2==1:pass
    if grp=='Star':frac=1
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
  norm=unit(norm);norm[np.linalg.norm(norm,axis=1)<.9999]=[0,1,0]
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
  pr=dict(attributes=attr,indices=acc(f.flatten(),5123,34963),material=0)
  nm='square_fir_'+target[0]+'_LOD'+str(L) if target[0]!='COL' else 'square_fir_COL'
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
for i in range(3):pack('../square_fir_LOD'+str(i)+'.glb',i,False)


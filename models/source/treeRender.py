import bpy as b,os,sys
from mathutils import Vector
from pathlib import Path
name=sys.argv[-1];L=sys.argv[-2]
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(Path('../'+name+'_LOD'+L+'.glb').resolve()))
s=next(s for s in b.data.scenes if any('LOD'+L in o.name for o in s.objects))
b.context.window.scene=s
print([(o.name,o.dimensions[:]) for o in s.objects])
s.render.engine='CYCLES'
p=b.context.preferences.addons['cycles'].preferences
p.compute_device_type='OPTIX';p.get_devices()
for d in p.devices:d.use=d.type=='OPTIX'
s.cycles.device='GPU'
s.cycles.denoiser="OPTIX";s.cycles.samples=8;s.cycles.use_denoising=True;s.cycles.transparent_max_bounces=8
s.render.resolution_x=800;s.render.resolution_y=860;s.render.resolution_percentage=100
s.world=b.data.worlds.new('sky');s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background')
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
def aim(o,pos,to):
 o.location=pos;o.rotation_euler=(Vector(to)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
def light(pos,size,kind='AREA'):
 l=b.data.lights.new('studio',kind);o=b.data.objects.new('studio',l);s.collection.objects.link(o);aim(o,pos,(0,0,1.14))
 if kind=='AREA':l.shape='DISK';l.size=size
 else:l.shadow_soft_size=size
 return l
key=light((-.86,-1.2,2.32),.52);fill=light((1.2,-1.35,1.42),.42);rim=light((.7,1.2,2.3),.39);flame=light((0,0,.268),.021,'POINT')
cam=b.data.cameras.new('Portrait');o=b.data.objects.new('Portrait',cam);s.collection.objects.link(o);s.camera=o;cam.type='ORTHO'

male='man' in name and 'woman' not in name
e=1.441 if male else 1.316
H=1.76 if male else 1.63
b.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.001))
floor=b.context.object;mat=b.data.materials.new("Studio")
mat.use_nodes=True;bs=mat.node_tree.nodes.get("Principled BSDF");floor.data.materials.append(mat)
s.render.resolution_x=888;s.render.resolution_y=1000
b.data.objects["square_fir_COL"].hide_render=True
for mood in (['neutral','dusk'] if L=='0' else ['neutral']):

 dark=mood=='dusk'
 bs.inputs['Base Color'].default_value=(.026,.044,.092,1) if dark else (.29,.285,.268,1)
 bs.inputs['Roughness'].default_value=.46
 key.size=1.08;fill.size=1.5;rim.size=.75

 bg.inputs[0].default_value=(.032,.053,.127,1) if dark else (.185,.21,.24,1)
 key.energy=74 if dark else 60;key.color=(1,.49,.21) if dark else (1,.91,.81)
 fill.energy=26 if dark else 19;fill.color=(.34,.5,1) if dark else (.82,.90,1)
 rim.energy=170 if dark else 73;rim.color=(.38,.58,1) if dark else (1,.89,.76)
 for label,pos,target,scale in [('portrait',(.48,-2,e+.04),(0,0,e-.053),.95),('front',(0,-3,1),(0,0,H/2),H*1.08),('side',(3,0,1),(0,0,H/2),H*1.08),('back',(0,3,1),(0,0,H/2),H*1.08)]:
  if label=="portrait":continue
  if L!='0' and label!='front':continue
  if label=='front' and dark:pos=(.84 if male else -.84,-3,1.22)
  cam.ortho_scale=6.65;aim(o,Vector(pos)*3,(0,0,3.05));key.energy=650;fill.energy=200;rim.energy=1200;aim(b.data.objects[key.name],(-3,-5,7),(0,0,3));aim(b.data.objects[fill.name],(4,-4,4),(0,0,3));aim(b.data.objects[rim.name],(1,4,7),(0,0,3))
  s.render.filepath=str(Path('../'+name+'_LOD'+L+'_'+mood+'_'+label+'.png').resolve());b.ops.render.render(write_still=True)




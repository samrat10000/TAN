import bpy as b,os,sys
from mathutils import Vector
from pathlib import Path
name=sys.argv[-1]
b.ops.wm.read_factory_settings(use_empty=True)
b.context.scene.render.fps=30
b.ops.import_scene.gltf(filepath=str(Path('../'+name+'_LOD0.glb').resolve()))
s=next(s for s in b.data.scenes if any('LOD0' in o.name for o in s.objects))
b.context.window.scene=s
print([(o.name,o.dimensions[:]) for o in s.objects])
s.render.engine='CYCLES'
p=b.context.preferences.addons['cycles'].preferences
p.compute_device_type='OPTIX';p.get_devices()
for d in p.devices:d.use=d.type=='OPTIX'
s.cycles.device='GPU'
s.cycles.denoiser="OPTIX";s.cycles.samples=10;s.cycles.use_denoising=True;s.cycles.transparent_max_bounces=8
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

def pose(clip,frame):
 for ob in [b.data.objects['WinterHumanoid'],*b.data.shape_keys]:
  ad=ob.animation_data
  if not ad:continue
  ad.action=None
  for tr in ad.nla_tracks:
   tr.mute=tr.name!=clip
 s.frame_set(frame)
bg.inputs[0].default_value=(.21,.22,.23,1)
key.energy=63;fill.energy=19;rim.energy=94
s.render.resolution_x=360;s.render.resolution_y=360;s.cycles.samples=5
for clip,frame in [('Walk',1),('Run',6),('Wave',38),('WarmHands',44),('ColdIdle',24),('Sit',59),('PickUp',38),('Laugh',34),('OpenPresent',46),('Hug',50),('Idle',1)]:
 pose(clip,frame)
 cam.ortho_scale=2.16;aim(o,(1.5,-3,1.22),(0,0,.91))
 s.render.filepath=str(Path("../../previews/"+name+clip+'.png').resolve());b.ops.render.render(write_still=True)


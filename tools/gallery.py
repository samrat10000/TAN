from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
def sheet(src,n,w,h,out):
 im=Image.new('RGB',(n*w,((len(src)+n-1)//n)*h),'#161f2a')
 for j,f in enumerate(src):
  i=Image.open('previews/'+f+'.png');i.thumbnail((w,h));im.paste(i,(j%n*w+(w-i.width)//2,j//n*h))
 im.save('previews/'+out+'.jpg',quality=95)
sheet([n+'_LOD0_'+v for n in ['woman','man'] for v in ['neutral_front','neutral_side','neutral_back','dusk_front']],4,285,321,'Views')
sheet([n+'_LOD0_neutral_portrait' for n in ['woman','man']],2,490,552,'Portraits')
sheet([n+'_LOD0_dusk_front' for n in ['woman','man']],2,500,563,'Pair')
sheet([n+'_LOD'+str(i)+'_neutral_front' for n in ['woman','man'] for i in range(3)],3,305,344,'Levels')
im=Image.new('RGB',(6*320,4*351),'#192432')
d=ImageDraw.Draw(im);font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',18)
for i,n in enumerate(['woman','man']):
 for j,k in enumerate('Idle ColdIdle Walk Run Wave PickUp OpenPresent Laugh Hug Sit WarmHands'.split()):
  x,y=320*(j%6),351*(2*i+j//6)
  im.paste(Image.open('previews/'+n+k+'.png').resize((320,320)),(x,y))
  d.text((x+15,y+323),k,font=font,fill='white')
im.save('previews/Actions.jpg',quality=95)
im.thumbnail((1040,740));im.save('previews/Motion.jpg')

from PIL import Image
for n in ['woman','man']:
 for m in ['albedo','normal','orm']:
  Image.open(n+m+'.png').save(n+m+'.jpg',quality=94 if m=='normal' else 91,subsampling=0,optimize=True)

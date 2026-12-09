"""Produce small static preview files from the authorized, pinned GIF source.
Run manually (Pillow required); production never downloads the full catalog.
"""
import json,io,urllib.request,concurrent.futures,pathlib
from PIL import Image
base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/'
rows=json.loads(pathlib.Path('src/data/generated/gymGifCatalog.json').read_text(encoding='utf-8'))
root=pathlib.Path('public/demonstracoes/gif-v1')
def convert(row):
 p=root/(row['id']+'.webp')
 for attempt in range(2):
  try:
   if p.exists():
    with Image.open(p) as img:img.verify()
    return row['id'],p.stat().st_size,None
   with urllib.request.urlopen(base+row['id']+'.gif',timeout=22) as res:g=Image.open(io.BytesIO(res.read()))
   g.seek(g.n_frames//3)
   rgba=g.convert('RGBA');bg=Image.new('RGB',rgba.size,'white');bg.paste(rgba,mask=rgba.getchannel('A'))
   bg.thumbnail((160,160))
   p.parent.mkdir(parents=True,exist_ok=True);bg.save(p,format='WEBP',quality=76,method=4)
   return row['id'],p.stat().st_size,None
  except Exception as e:
   if attempt==1:return row['id'],0,str(e)
out=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=14) as pool:
 for result in pool.map(convert,rows):
  out.append(result)
  if len(out)%200==0:print(len(out),'/',len(rows),flush=True)
fail=[x for x in out if x[2]]
print(json.dumps({'total':len(out),'ok':len(out)-len(fail),'bytes':sum(x[1] for x in out),'fail':fail}),flush=True)
if fail:raise SystemExit(1)

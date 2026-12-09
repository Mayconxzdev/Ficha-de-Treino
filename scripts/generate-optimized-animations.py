import json,io,urllib.request,concurrent.futures,pathlib,sys
from PIL import Image
base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/'
root=pathlib.Path('public/demonstracoes/animation-v1')
# Full native resolution, never downscale below the original. Preserve all frame delays.
ids=list(dict.fromkeys(__import__('re').findall(r"'[a-z0-9-]+':'([a-z0-9-]+/[a-z0-9-]+)'",pathlib.Path('src/data/gymGifCatalog.ts').read_text(encoding='utf-8'))))
manifest=pathlib.Path('src/data/generated/optimizedAnimations.json')
if manifest.exists():ids=list(dict.fromkeys(json.loads(manifest.read_text(encoding='utf-8'))+ids))
if '--all' in sys.argv:ids=[r['id'] for r in json.loads(pathlib.Path('src/data/generated/gymGifCatalog.json').read_text(encoding='utf-8'))]
def run(id):
 try:
  p=root/(id+'.webp');p.parent.mkdir(parents=True,exist_ok=True)
  q=root/(id+'-still.webp')
  if p.exists() and q.exists():
   with Image.open(p) as check:
    if check.n_frames>=2:return id,(0,p.stat().st_size),None
  with urllib.request.urlopen(base+id+'.gif',timeout=20) as res:data=res.read()
  g=Image.open(io.BytesIO(data));frames=[];duration=[]
  for i in range(g.n_frames):
   g.seek(i);frames.append(g.convert('RGBA'));duration.append(max(20,g.info.get('duration',100)))
  if len(frames)<2:return id,None,'static'
  frames[0].save(p,save_all=True,append_images=frames[1:],duration=duration,loop=0,format='WEBP',quality=90,method=3)
  q=root/(id+'-still.webp');frames[0].save(q,format='WEBP',quality=95,method=3)
  if p.stat().st_size>=len(data):
   p.unlink();q.unlink();return id,None,'not smaller'
  with Image.open(p) as check:
   if check.n_frames<2 or check.size!=g.size:raise ValueError('bad converted media')
  return id,(len(data),p.stat().st_size),None
 except Exception as e:return id,None,str(e)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool: results=list(pool.map(run,ids))
ok={i:v for i,v,e in results if v}
pathlib.Path('src/data/generated/optimizedAnimations.json').write_text(json.dumps(list(ok),indent=2)+'\n',encoding='utf-8')
print(json.dumps({'total':len(ids),'optimized':len(ok),'originalBytes':sum(v[0] for v in ok.values()),'webpBytes':sum(v[1] for v in ok.values()),'other':[(i,e) for i,v,e in results if not v]}),flush=True)

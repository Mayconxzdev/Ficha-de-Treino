import concurrent.futures, hashlib, json, re, subprocess, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
root=Path('artifacts/cc0-source')
base='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.0.0/'
root.mkdir(parents=True,exist_ok=True)
def fetch_metadata(name,limit,source=None):
 target=root/name
 if not target.exists():
  with urllib.request.urlopen(base+(source or name),timeout=30) as r:data=r.read(limit+1)
  if len(data)>limit:raise ValueError('metadata too large')
  target.write_bytes(data)
fetch_metadata('exercises.json',2_000_000,'data/exercises.json')
fetch_metadata('LICENSE',100_000)
rows=json.loads((root/'exercises.json').read_text(encoding='utf8'))
if not 1<=len(rows)<=100 or len({r['slug'] for r in rows})!=len(rows):raise ValueError('invalid candidate list')
def prepare(row):
 slug=row['slug'];meta=row['video']
 if not re.fullmatch(r'[a-z0-9-]+',slug) or meta['path']!='media/video/'+slug+'.mp4' or not re.fullmatch(r'[a-f0-9]{64}',meta['sha256']) or not 1<=meta['bytes']<=12_000_000:raise ValueError(slug)
 folder=root/slug;folder.mkdir(exist_ok=True)
 video=folder/'original.mp4'
 if not video.exists() or hashlib.sha256(video.read_bytes()).hexdigest()!=meta['sha256']:
  with urllib.request.urlopen(base+meta['path'],timeout=30) as r:data=r.read(meta['bytes']+1)
  if len(data)!=meta['bytes'] or hashlib.sha256(data).hexdigest()!=meta['sha256']:raise ValueError('hash '+slug)
  video.write_bytes(data)
 times=[round(meta['durationSec']*(i+.25)/8,3) for i in range(8)]
 for i,t in enumerate(times):
  out=folder/f'{i}.jpg'
  if not out.exists():
   subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-threads','1','-ss',str(t),'-i',str(video),'-frames:v','1','-vf','scale=320:-2','-q:v','3','-y',str(out)],check=True,timeout=30)
  with Image.open(out) as im: im.verify()
 return slug,times
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 result=dict(pool.map(prepare,rows))
(root/'samples.json').write_text(json.dumps(result,indent=2),encoding='utf8')
for n in range(0,len(rows),5):
 group=rows[n:n+5];sheet=Image.new('RGB',(1600,len(group)*230),'white');d=ImageDraw.Draw(sheet)
 for j,row in enumerate(group):
  slug=row['slug'];d.text((8,j*230+4),slug,fill='black')
  for i,t in enumerate(result[slug]):
   with Image.open(root/slug/f'{i}.jpg') as im:
    thumb=ImageOps.contain(im,(196,174));sheet.paste(thumb,(i*200,j*230+23))
   d.text((i*200+4,j*230+205),f'{i}: {t}s',fill='black')
 sheet.save(root/f'contact-{n//5+1:02}.jpg',quality=88)
print(f'{len(result)} verified source files, {len(result)*8} sample frames, {(len(result)+4)//5} contact sheets',flush=True)

# Candidate provenance is not approval. No public assets or release manifest are modified.
audit=[{'slug':r['slug'],'videoSha256':r['video']['sha256'],'source':base+r['video']['path'],'licenseDeclared':'CC0-1.0','visualReview':'required','professionalReview':'required','publication':'blocked','timestamps':result[r['slug']]} for r in rows]
(root/'candidate-audit.json').write_text(json.dumps(audit,indent=2),encoding='utf8')

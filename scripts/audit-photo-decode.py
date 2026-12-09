import concurrent.futures,io,json,urllib.request,os
from PIL import Image
base='https://raw.githubusercontent.com/yuhonas/free-exercise-db/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/'
items=json.load(open('src/data/generated/photoCatalog.json',encoding='utf-8'))
gifs=json.load(open('src/data/generated/gymGifCatalog.json',encoding='utf-8'))
paths=sorted(set(p for r in items for p in r.get('imagePaths',[]))|set(p for r in gifs for p in r.get('f',[])))
def check(p):
 for attempt in range(2):
    try:
        with urllib.request.urlopen(base+p,timeout=20) as res:
            im=Image.open(io.BytesIO(res.read()));im.load()
            if im.format not in ('JPEG','PNG') or not im.width or not im.height:raise ValueError('invalid image')
            return dict(path=p,ok=True,width=im.width,height=im.height)
    except Exception as e:
        if attempt==1:return dict(path=p,ok=False,error=str(e))
results=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
 for result in pool.map(check,paths):
    results.append(result)
    if len(results)%200==0:print('Photos',len(results),'/',len(paths),flush=True)
summary=dict(total=len(paths),ok=sum(x['ok'] for x in results),failed=sum(not x['ok'] for x in results))
os.makedirs('artifacts',exist_ok=True)
json.dump(dict(summary=summary,results=results),open('artifacts/photo-decode-audit.json','w'),ensure_ascii=False)
print(json.dumps(summary));print([x for x in results if not x['ok']])
if summary['failed']:raise SystemExit(1)

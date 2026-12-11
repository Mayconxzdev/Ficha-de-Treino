"""All ExerciseGymGifsDB lightweight local poster assets, fully decoded.
Never infer biomechanical approval from image availability alone.
"""
import hashlib,json,collections
from pathlib import Path
from PIL import Image,ImageStat
root=Path(__file__).resolve().parent.parent
rows=json.loads((root/"src/data/generated/gymGifCatalog.json").read_text("utf8"))
base=root/"public/demonstracoes/gif-v1"
if len(rows)!=1323:raise ValueError("Expected exactly 1323 source GIF IDs")
expected={x["id"]+".webp" for x in rows}
actual={f.relative_to(base).as_posix() for f in base.rglob("*.webp")}
if expected!=actual:raise ValueError("Poster inventory has missing/orphan assets: "+str(sorted(expected^actual)[:12]))
byhash=collections.defaultdict(list)
bytes_=0
errors=[]
for id in sorted(expected):
 file=base/id
 try:
  data=file.read_bytes()
  if len(data)<300 or data[:4]!=b"RIFF" or data[8:12]!=b"WEBP":raise ValueError("Invalid RIFF/WebP")
  with Image.open(file) as im:
   im.load()
   if im.format!="WEBP" or im.width<100 or im.height<100:raise ValueError("Invalid dimensions")
   if max(ImageStat.Stat(im.convert("RGB")).stddev)<6:raise ValueError("Blank/flat image")
  byhash[hashlib.sha256(data).hexdigest()].append(id)
  bytes_+=len(data)
 except Exception as e:errors.append((id,str(e)))
duplicates=[v for v in byhash.values() if len(v)>1]
print(json.dumps({"total":len(rows),"decoded":len(rows)-len(errors),"bytes":bytes_,"missing":len(expected-actual),"orphan":len(actual-expected),"duplicateGroups":len(duplicates),"firstDuplicates":duplicates[:10],"errors":errors[:20]},ensure_ascii=False))
if errors or duplicates:raise SystemExit(1)

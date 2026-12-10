"""Strict verification of local public-domain photos and pinning metadata.

No network, no user data. Rejects missing, mismatched, invalid, blank, or orphan images.
Reports visually identical photographs separately (static poses may be legitimate).
"""
import hashlib,json
from collections import defaultdict
from pathlib import Path
from PIL import Image,ImageStat
ROOT=Path(__file__).resolve().parent.parent
SRC=ROOT/"src/data/generated/photoSourcePaths.json"
REPORT=ROOT/"docs/generated/photoMediaProvenance.json"
DEST=ROOT/"public/demonstracoes/photo-v1"
paths=json.loads(SRC.read_text("utf8"))
manifest=json.loads(REPORT.read_text("utf8"))
items=manifest.get("items",[])
if len(paths)!=1596 or len(paths)!=len(set(paths)) or manifest["count"]!=len(paths) or len(items)!=len(paths):
 raise ValueError("Missing or duplicated photo inventory")
if manifest["revision"]!="1932bd844ae839ec2d9bcdc95be43f49636ee0d4":raise ValueError("Wrong revision")
by_source={r["path"]:r for r in items}
if set(by_source)!=set(paths):raise ValueError("Manifest mismatch with compiled catalog")
expected=set()
groups=defaultdict(list)
bytes_total=0
failed=[]
fingerprints={}
for path in paths:
 row=by_source[path]
 local=path.replace(".jpg",".webp")
 if row.get("local")!="/demonstracoes/photo-v1/"+local:failed.append((path,"wrong asset path"));continue
 expected.add(local)
 file=DEST/local
 if not file.is_file():failed.append((path,"missing"));continue
 data=file.read_bytes()
 if hashlib.sha256(data).hexdigest()!=row["webpSha256"]:failed.append((path,"checksum mismatch"));continue
 if len(data)<800 or data[:4]!=b"RIFF" or data[8:12]!=b"WEBP":failed.append((path,"invalid WebP"));continue
 with Image.open(file) as im:
  im.load()
  if im.format!="WEBP" or list(im.size)!=row["size"] or im.width<160 or im.height<160 or im.width>1200 or im.height>1200:
   failed.append((path,"size or encoding mismatch"));continue
  rgb=im.convert("RGB")
  if max(ImageStat.Stat(rgb).stddev)<8:
   failed.append((path,"flat/blank image"));continue
  small=rgb.resize((40,40),Image.Resampling.BILINEAR)
  fingerprints[path]=small.tobytes()
 bytes_total+=len(data)
 groups[path.split("/")[0]].append(path)
actual={p.relative_to(DEST).as_posix() for p in DEST.rglob("*.webp")}
if actual!=expected:failed.append(("inventory","orphan/missing "+str(sorted(actual^expected)[:10])))
if bytes_total!=manifest["webpBytes"]:failed.append(("sizes","manifest bytes mismatch"))
duplicates=[]
for folder,items in groups.items():
 if len(items)>1:
  hashes={hashlib.sha256(fingerprints[x]).hexdigest() for x in items}
  if len(hashes)<len(items):duplicates.append({"folder":folder,"paths":items})
print(json.dumps({"pictures":len(paths),"verified":len(paths)-len(failed),
 "bytes":bytes_total,"folders":len(groups),"identicalSmallImages":duplicates[:15],"identicalGroupCount":len(duplicates),"failures":failed[:20]},ensure_ascii=False))
if failed:raise SystemExit(1)

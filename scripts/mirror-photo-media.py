"""Mirror and validate pinned, public-domain free-exercise-db exercise photographs.

Run from the repository root. This never copies user photos or Supabase data.
Only paths from the exact catalog (src/data/generated/photoSourcePaths.json) are accepted.
"""
from __future__ import annotations
import concurrent.futures
import hashlib
import io
import json
import os
from pathlib import Path
import random
import re
import time
import urllib.error
import urllib.request
from PIL import Image, ImageOps, ImageStat

ROOT=Path(__file__).resolve().parent.parent
PATHS=ROOT/"src/data/generated/photoSourcePaths.json"
REV="1932bd844ae839ec2d9bcdc95be43f49636ee0d4"
BASE=f"https://raw.githubusercontent.com/yuhonas/free-exercise-db/{REV}/exercises/"
DEST=ROOT/"public/demonstracoes/photo-v1"
PROVENANCE=ROOT/"docs/generated/photoMediaProvenance.json"
PATTERN=re.compile(r"^[A-Za-z0-9_-]+/[0-9]+\.jpg$")
MAX_SOURCE=3_000_000
def sha(data: bytes)->str:
    return hashlib.sha256(data).hexdigest()

def local_for(path: str)->Path:
    if not PATTERN.fullmatch(path):
        raise ValueError(f"Rejected unsafe source path: {path}")
    return DEST/path.replace(".jpg",".webp")

def fetch(path: str)->bytes:
    for attempt in range(5):
        try:
            req=urllib.request.Request(BASE+path,headers={"User-Agent":"MeuTreino-Photo-QA/1.0","Accept":"image/jpeg"})
            with urllib.request.urlopen(req,timeout=30) as response:
                if response.status!=200: raise ValueError(f"Source status {response.status}")
                data=response.read(MAX_SOURCE+1)
                if len(data)>MAX_SOURCE:raise ValueError("Unexpectedly large source file")
                return data
        except Exception:
            if attempt==4:raise
            time.sleep(0.7*(attempt+1)+random.random()*0.4)
    raise RuntimeError("Unreachable")

def convert(path: str)->dict:
    output=local_for(path)
    data=fetch(path)
    original=Image.open(io.BytesIO(data))
    source_format=original.format
    image=ImageOps.exif_transpose(original)
    image.load()
    if source_format not in ('JPEG','PNG') or image.width<160 or image.height<160 or image.width>6400 or image.height>6400 or image.width*image.height>23_000_000:
        raise ValueError(f"Malformed image ({source_format},{image.size})")
    image=image.convert("RGB")
    # Two Cable Judo Flip originals have high-resolution 5184x3456 photos.
    # Resize rather than incorrectly declaring their exact images absent.
    image.thumbnail((1200,1200), Image.Resampling.LANCZOS)
    # Retain the original composition. Never replace a photographed movement with another image.
    buf=io.BytesIO()
    image.save(buf,format="WEBP",quality=84,method=5)
    encoded=buf.getvalue()
    verify=Image.open(io.BytesIO(encoded));verify.load()
    if verify.size!=image.size or verify.format!='WEBP' or len(encoded)<800:raise ValueError("Invalid WebP conversion")
    # Image content can have a white background, but must contain a recognizable subject.
    extrema=ImageStat.Stat(verify).stddev
    if max(extrema)<8:raise ValueError("Blank or nearly uniform exercise photo")
    output.parent.mkdir(parents=True,exist_ok=True)
    temp=output.with_suffix(".webp.part")
    temp.write_bytes(encoded)
    os.replace(temp,output)
    return {"path":path,"local":'/'+output.relative_to(ROOT/"public").as_posix(),
      "sourceSha256":sha(data),"webpSha256":sha(encoded),"bytes":len(encoded),
      "size":[image.width,image.height]}

def main():
    files=json.loads(PATHS.read_text(encoding="utf-8"))
    if not isinstance(files,list) or len(files)<1500 or len(files)!=len(set(files)):raise ValueError("Unexpected source inventory")
    results={}
    failures={}
    start=time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futures={pool.submit(convert,path):path for path in files}
        for index, future in enumerate(concurrent.futures.as_completed(futures),1):
            path=futures[future]
            try: results[path]=future.result()
            except Exception as e:failures[path]=str(e)
            if index%150==0:
                print(f"PROGRESS {index}/{len(files)} good={len(results)} failed={len(failures)} elapsed={time.monotonic()-start:.1f}s",flush=True)
    if failures:
        report=ROOT/"artifacts/photoMediaFailures.json"
        report.write_text(json.dumps(failures,indent=2,ensure_ascii=False),encoding="utf-8")
        raise SystemExit(f"{len(failures)} source images unavailable; see {report}; manifest not published.")
    expected={Path(row["local"].removeprefix('/')).as_posix() for row in results.values()}
    actual={str(p.relative_to(ROOT/"public")).replace(chr(92),'/') for p in DEST.rglob("*.webp")}
    extra=actual-expected
    if extra:raise ValueError(f"Unexpected orphan photo media: {sorted(extra)[:8]}")
    report={"source":"yuhonas/free-exercise-db","revision":REV,"license":"Unlicense",
      "count":len(results),"webpBytes":sum(r["bytes"] for r in results.values()),
      "items":[results[p] for p in sorted(results)]}
    PROVENANCE.parent.mkdir(parents=True,exist_ok=True)
    temp=PROVENANCE.with_suffix(".json.tmp")
    temp.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    os.replace(temp,PROVENANCE)
    print(json.dumps({"count":report["count"],"webpMiB":round(report["webpBytes"]/1048576,2),
      "elapsedSeconds":round(time.monotonic()-start,1),"orphans":0}),flush=True)
if __name__=="__main__":main()

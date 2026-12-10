"""Pixel-level QA of exact local stage media; no external APIs or credentials."""
import collections
import hashlib
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent
CAT=json.loads((ROOT/"src/data/generated/gymGifCatalog.json").read_text("utf8"))
PHOTO=json.loads((ROOT/"src/data/generated/reviewedPhotoPairs.json").read_text("utf8"))
PAIRS=json.loads((ROOT/"src/data/generated/stageIllustrations.json").read_text("utf8"))
STILLS=json.loads((ROOT/"src/data/generated/stageStills.json").read_text("utf8"))
IMAGES=ROOT/"public/demonstracoes/stages-v1"
REPORT=ROOT/"artifacts/qa-stages-pixels.json"

def read(id,suffix):
    f=IMAGES/(id+suffix+".webp")
    if not f.is_file():
        raise ValueError("Missing "+str(f))
    with Image.open(f) as im:
        if im.format!="WEBP" or im.size!=(360,360):
            raise ValueError("Bad image format/dimensions: "+str(f))
        arr=np.asarray(im.convert("RGB").resize((80,80)),dtype=np.int16)
    if int(arr.std())<12:
        raise ValueError("Blank or very low-detail image: "+str(f))
    size=f.stat().st_size
    if not 650<=size<=150_000:
        raise ValueError("Bad size: "+str(f)+" bytes="+str(size))
    return arr,size,hashlib.sha256(f.read_bytes()).hexdigest()

def main():
    photographic={x["id"] for x in CAT if x["id"] in PHOTO or len(x.get("f",[]))>=2}
    pairset=set(PAIRS);stillset=set(STILLS)
    ids={x["id"] for x in CAT}
    if len(PAIRS)!=len(pairset) or len(STILLS)!=len(stillset):
        raise ValueError("Duplicate generated ID")
    if photographic&pairset or photographic&stillset or pairset&stillset:
        raise ValueError("Mixed pair and still identities")
    if photographic|pairset|stillset !=ids:
        raise ValueError("Catalog not completely classified")
    provenance=json.loads((ROOT/"docs/generated/stageIllustrationProvenance.json").read_text("utf8"))
    expected_source="https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/"
    if provenance.get("source")!=expected_source or provenance.get("strategy")!="stable-opaque-keyframe-peaks-v3":
        raise ValueError("Stale source version or generation strategy")
    entries=provenance.get("entries",[])
    if len(entries)!=len(pairset|stillset) or {r.get("id") for r in entries}!=pairset|stillset:
        raise ValueError("Provenance missing or mismatched IDs")
    if provenance.get("generated")!=len(pairset) or provenance.get("missingCount")!=len(stillset):
        raise ValueError("Provenance and published manifest counts differ")
    for item in entries:
        id=item["id"]
        expected_status="generated" if id in pairset else "not-distinct"
        if item.get("status")!=expected_status or item.get("sourceRevision")!="v1.1.0":
            raise ValueError("Wrong source identity/status: "+id)
        frames=item.get("totalGifFrames")
        positions=item.get("positions",[])
        if not isinstance(frames,int) or frames<1 or len(positions)!=2 or not all(isinstance(x,int) and 0<=x<frames for x in positions):
            raise ValueError("Invalid GIF frame provenance: "+id)
        if len(item.get("sourceSha256",""))!=64:
            raise ValueError("Missing source checksum: "+id)
        if expected_status=="generated" and (positions[0]==positions[1] or item.get("motionScore",0)<0.8 or item.get("changedFraction",0)<0.020):
            raise ValueError("Low-quality image pair published: "+id)
    expected_files={id+f"-{i}.webp" for id in PAIRS for i in (0,1)} | {id+"-still.webp" for id in STILLS}
    actual_files={file.relative_to(IMAGES).as_posix() for file in IMAGES.rglob("*.webp")}
    if expected_files!=actual_files:
        raise ValueError(f"Media mismatch: absent={sorted(expected_files-actual_files)[:8]}, orphaned={sorted(actual_files-expected_files)[:8]}")
    seen_hash=collections.defaultdict(list)
    low_motion=[]
    low_clarity=[]
    groups=collections.Counter()
    bytes_total=0
    changes=[]
    for id in PAIRS:
        a,ba,sha0=read(id,"-0")
        b,bb,sha1=read(id,"-1")
        if sha0==sha1:raise ValueError("Duplicate frames: "+id)
        d=np.mean(np.abs(a-b),axis=2)
        fraction=float(np.mean(d>24))
        intensity=float(d.mean())
        if fraction<0.010 or intensity<0.6:
            low_motion.append({"id":id,"fraction":round(fraction,4),"intensity":round(intensity,3)})
        # Transparent crossfades have far fewer fully opaque contour pixels
        # than the other pose. Catch obvious ghosts even when pose delta is high.
        ink=lambda img:float(np.mean(np.mean(img,axis=2)<112))
        clarity_a,clarity_b=ink(a),ink(b)
        clarity_ratio=min(clarity_a,clarity_b)/max(clarity_a,clarity_b,1e-6)
        if clarity_ratio<0.40:
            low_clarity.append({"id":id,"ratio":round(clarity_ratio,3)})
        bytes_total+=ba+bb
        seen_hash[sha0].append(id+"-0")
        seen_hash[sha1].append(id+"-1")
        groups[id.split("/")[0]]+=1
        changes.append(round(fraction,4))
    for id in STILLS:
        _,size,sha=read(id,"-still")
        seen_hash[sha].append(id+"-still")
        bytes_total+=size
        groups[id.split("/")[0]]+=1
    dupes={sha:items for sha,items in seen_hash.items() if len(items)>1}
    report={
     "registered":len(CAT),"photographicPairs":len(photographic),
     "illustratedPairs":len(PAIRS),"singleImages":len(STILLS),
     "totalCoverage":len(photographic|pairset|stillset),
     "localWebpCount":2*len(PAIRS)+len(STILLS),
     "totalMediaMiB":round(bytes_total/(1024*1024),2),
     "distinctGroups":len(groups),
     "groupCounts":dict(sorted(groups.items())),
     "minimumMovementDifference":min(changes) if changes else None,
     "duplicateHashes":dupes,
     "lowMotion":low_motion,
     "lowClarity":low_clarity
    }
    REPORT.parent.mkdir(parents=True,exist_ok=True)
    REPORT.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf8")
    print(json.dumps({k:v for k,v in report.items() if k not in ("groupCounts","duplicateHashes","lowMotion")},ensure_ascii=False))
    print("near-duplicate count:",len(dupes),"low-motion count:",len(low_motion),"low-clarity count:",len(low_clarity))
    if low_motion:
        print("Low motion examples:",low_motion[:15])
    if low_clarity:
        print("Possible ghost-frame examples:",low_clarity[:15])
    if dupes or low_motion or low_clarity or bytes_total>95_000_000:
        raise SystemExit(2)

if __name__=="__main__":
    main()

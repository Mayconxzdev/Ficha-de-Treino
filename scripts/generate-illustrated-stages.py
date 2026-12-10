"""Reproducible 2-position illustrations derived from each *exact* pinned exercise GIF.

NOT photographs, NOT a biomechanical approval, NOT a rights clearance.
Only source IDs without an existing free-exercise-db two-photo set are considered.
Requires Pillow, NumPy; network access while generating. Never include the GIF download in the commit.
"""
import argparse
import concurrent.futures
import hashlib
import io
import json
import os
import random
import re
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

BASE = "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/"
ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "src/data/generated/gymGifCatalog.json").read_text("utf-8"))
PAIRS = json.loads((ROOT / "src/data/generated/reviewedPhotoPairs.json").read_text("utf-8"))
DEST = ROOT / "public/demonstracoes/stages-v1"
MANIFEST = ROOT / "src/data/generated/stageIllustrations.json"
RECORD = ROOT / "docs/generated/stageIllustrationProvenance.json"

def select_positions(data):
    """Choose opaque, sharply rendered key poses instead of transparent crossfades.

    ExerciseGymGifsDB GIFs contain transition frames blending two silhouettes.
    Picking the globally most different frames can inadvertently choose a
    translucent pose. Strong silhouette contrast peaks find the clear frames,
    regardless of the movement phase (works for 12 and 30 frame loops).
    """
    gif = Image.open(io.BytesIO(data))
    indices = list(range(gif.n_frames))
    if len(indices) > 36:
        indices = sorted({round(i * (gif.n_frames - 1) / 35) for i in range(36)})
    frames = []
    for k in indices:
        gif.seek(k)
        frame = gif.convert("RGBA")
        back = Image.new("RGBA", frame.size, (255, 255, 255, 255))
        back.alpha_composite(frame)
        rgb = back.convert("RGB")
        if rgb.size != (360, 360):
            rgb.thumbnail((360, 360), Image.Resampling.LANCZOS)
        small = np.asarray(rgb.resize((80, 80), Image.Resampling.BILINEAR), dtype=np.int16)
        frames.append((k, rgb, small))
    if not frames:
        raise ValueError("empty GIF")

    # Fraction of confidently dark pixels: fully rendered muscles, line work,
    # weights and equipment have more opaque details than crossfaded ghosts.
    clarity = [
        float(np.mean(np.mean(row[2], axis=2) < 112))
        for row in frames
    ]
    maximum = max(clarity)
    count = len(frames)
    stable = [
        i for i, contrast in enumerate(clarity)
        if contrast >= max(0.003, maximum * 0.64)
        and contrast + 0.00025 >= clarity[(i - 1) % count]
        and contrast + 0.00025 >= clarity[(i + 1) % count]
    ]
    if len(stable) < 2:
        # Unusual, low-contrast GIF: take only sharpest candidates, not all
        # intermediate translucent frames. If poses are identical, one still
        # frame will be published rather than fabricating a second step.
        stable = sorted(range(count), key=lambda i: (-clarity[i], i))[:max(2, (count + 3) // 4)]
        stable.sort()

    def pose_difference(i, j):
        diff = np.mean(np.abs(frames[i][2] - frames[j][2]), axis=2)
        changed = float(np.count_nonzero(diff > 24) / diff.size)
        score = float(np.mean(diff)) * (0.45 + changed)
        return score, changed

    best = (-1.0, 0.0, 0, 0)
    for position, i in enumerate(stable):
        for j in stable[position + 1:]:
            score, changed = pose_difference(i, j)
            if score > best[0]:
                best = (score, changed, i, j)

    # A clear first frame plus a sharp, distant phase gives an intuitive
    # start/end comparison, unless it loses too much of the available motion.
    if 0 in stable and len(stable) > 1:
        middle = min((i for i in stable if i != 0),
                     key=lambda i: (abs(frames[i][0] - gif.n_frames / 2), i))
        score, changed = pose_difference(0, middle)
        if score >= 1.2 and changed >= 0.012 and score >= 0.58 * best[0]:
            best = (score, changed, 0, middle)
    score, changed, a, b = best
    return frames[a], frames[b], round(score, 3), round(changed, 5), gif.n_frames

def fetch(id):
    url=BASE+id+".gif"
    err=None
    for attempt in range(4):
        try:
            request=urllib.request.Request(url,headers={"User-Agent":"MeuTreino-VisualQA/1.0"})
            with urllib.request.urlopen(request,timeout=25) as result:
                if result.status!=200:
                    raise ValueError("HTTP "+str(result.status))
                data=result.read(2_200_001)
                if len(data)>2_200_000:
                    raise ValueError("source GIF too large")
                if data[:6] not in (b"GIF87a",b"GIF89a"):
                    raise ValueError("response is not GIF")
                return data
        except Exception as exc:
            err=exc
            if attempt<3:
                time.sleep(0.8*(attempt+1))
    raise RuntimeError(str(err))

def produce(id,pilot=False):
    if not re.fullmatch(r"[a-z0-9-]+/[a-z0-9-]+",id):
        raise ValueError("bad catalog ID")
    data=fetch(id)
    x,y,score,changed,n=select_positions(data)
    result={"id":id,"sourceRevision":"v1.1.0","sourceSha256":hashlib.sha256(data).hexdigest(),
            "totalGifFrames":n,"positions":[x[0],y[0]],"motionScore":score,
            "changedFraction":changed,"kind":"illustrated-not-photographic"}
    # No auto-approvals for visually unchanged loops or minimal movement.
    if score < 0.8 or changed < 0.020 or x[0] == y[0]:
        target=(ROOT/"artifacts/stage-pilot" if pilot else DEST)/id.split("/")[0]
        target.mkdir(parents=True,exist_ok=True)
        # Static/low-motion sources still need a sharp (360 px), local illustration,
        # rather than falling back to the old low-resolution 160 px thumbnail.
        still=target/(id.split("/")[1]+"-still.webp")
        tmp=still.with_suffix(".tmp.webp")
        x[1].save(tmp,format="WEBP",quality=83,method=4,exact=True)
        os.replace(tmp,still)
        result["status"]="not-distinct"
        return result
    target=(ROOT/"artifacts/stage-pilot" if pilot else DEST)/id.split("/")[0]
    target.mkdir(parents=True,exist_ok=True)
    for i,frame in enumerate([x[1],y[1]]):
        p=target/(id.split("/")[1]+f"-{i}.webp")
        tmp=p.with_suffix(".tmp.webp")
        frame.save(tmp,format="WEBP",quality=83,method=4,exact=True)
        os.replace(tmp,p)
    result["status"]="generated"
    return result

def contact_sheet(ids):
    root=ROOT/"artifacts/stage-pilot"
    selected=[]
    for id in ids:
        p=root/id.split("/")[0]
        files=[p/(id.split("/")[1]+f"-{k}.webp") for k in (0,1)]
        if all(f.exists() for f in files):
            selected.append((id,files))
    rows=min(18,len(selected))
    canvas=Image.new("RGB",(960,rows*176+10),"#f4f5f6")
    draw=ImageDraw.Draw(canvas)
    for j,(id,files) in enumerate(selected[:rows]):
        for k,f in enumerate(files):
            image=Image.open(f).convert("RGB")
            image.thumbnail((165,165),Image.Resampling.LANCZOS)
            canvas.paste(image,(335+k*172,j*176+5))
        draw.text((7,j*176+45),id[:40],fill="#111111")
    root.mkdir(parents=True,exist_ok=True)
    canvas.save(root/"qa-comparison.jpg",quality=90)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--pilot",action="store_true")
    ap.add_argument("--resume",action="store_true",help="Retain already-generated pairs; retry missing only.")
    ap.add_argument("--limit",type=int,default=0)
    ap.add_argument("--workers",type=int,default=12)
    args=ap.parse_args()
    rows=[r["id"] for r in CATALOG if r["id"] not in PAIRS and len(r.get("f",[]))<2]
    all_rows=rows.copy()
    if args.limit and not args.pilot:
        raise SystemExit("--limit is only allowed for --pilot; it must never truncate the production manifest")
    strategy = "stable-opaque-keyframe-peaks-v3"
    previous = {}
    if args.resume and not args.pilot and RECORD.is_file():
        previous_report = json.loads(RECORD.read_text("utf-8"))
        if previous_report.get("strategy") == strategy:
            previous = {row["id"]: row for row in previous_report.get("entries", [])
                        if row.get("id") in all_rows and row.get("status") in ("generated", "not-distinct")}
    if args.resume and not args.pilot:
        def complete(id):
            record = previous.get(id)
            if not record:
                return False
            suffixes = ("-0", "-1") if record["status"] == "generated" else ("-still",)
            return all((DEST/(id+suffix+".webp")).is_file() for suffix in suffixes)
        rows=[id for id in rows if not complete(id)]
    if args.limit:
        # Pilot spreads evenly across the whole catalog instead of biased first IDs.
        rows=[rows[round(i*(len(rows)-1)/(min(args.limit,len(rows))-1))] for i in range(min(args.limit,len(rows)))] if args.limit>1 else rows[:1]
    results=[]
    started=time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures={executor.submit(produce,id,args.pilot):id for id in rows}
        for future in concurrent.futures.as_completed(futures):
            id=futures[future]
            try:
                result=future.result()
            except Exception as exc:
                result={"id":id,"status":"failed","error":str(exc)[:200]}
            results.append(result)
            if len(results)%50==0:
                bad=sum(r["status"]!="generated" for r in results)
                print(f"PROGRESS {len(results)}/{len(rows)} failed-or-static={bad} seconds={time.monotonic()-started:.1f}",flush=True)
    results.sort(key=lambda r: r["id"])
    if args.pilot:
        success = [r["id"] for r in results if r["status"] == "generated"]
        failed = [r for r in results if r["status"] != "generated"]
        contact_sheet(success)
        output = ROOT / "artifacts/stage-pilot/report.json"
    else:
        merged = {**previous, **{r["id"]: r for r in results}}
        if set(merged) != set(all_rows):
            raise ValueError(f"Incomplete provenance: {len(merged)}/{len(all_rows)}")
        results = sorted(merged.values(), key=lambda r: r["id"])
        success = [r["id"] for r in results if r["status"] == "generated"]
        failed = [r for r in results if r["status"] != "generated"]
        critical = [r for r in failed if r["status"] != "not-distinct"]
        if critical:
            print("Critical media failures; preserving last published manifests:", critical[:12], flush=True)
            raise SystemExit(2)
        if len(success) + len(failed) != len(all_rows):
            raise ValueError("Missing or duplicated exercise coverage")
        # Never publish a partially generated catalog. tmp + replace protects
        # downstream TypeScript/build readers against truncated JSON.
        def publish_json(path, content):
            path.parent.mkdir(parents=True, exist_ok=True)
            temp = path.with_suffix(path.suffix + ".tmp")
            temp.write_text(json.dumps(content, ensure_ascii=False, indent=2 if path == RECORD else None)
                            + "\n", encoding="utf-8")
            os.replace(temp, path)
        publish_json(MANIFEST, sorted(success))
        publish_json(MANIFEST.parent / "stageStills.json", sorted(r["id"] for r in failed))
        output = RECORD

    report = {
        "source": BASE,
        "strategy": strategy,
        "notAPhoto": True,
        "notRightsApproval": True,
        "notBiomechanicalApproval": True,
        "generated": len(success),
        "missingCount": len(failed),
        "failed": failed,
        "publishedIdentifiers": sorted(success),
        "entries": results,
        "resumed": args.resume,
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    temp = output.with_suffix(output.suffix + ".tmp")
    temp.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temp, output)
    # Old -0/-1 files may become obsolete after stricter ghost-frame review.
    # Delete only generated files in our own stages-v1 directory, after all
    # manifests and provenance have been successfully published.
    if not args.pilot:
        expected = {
            f"{id}-{index}.webp" for id in success for index in (0, 1)
        } | {f"{r['id']}-still.webp" for r in failed}
        obsolete = []
        for item in DEST.rglob("*.webp"):
            relative = item.relative_to(DEST).as_posix()
            if not re.fullmatch(r"[a-z0-9-]+/[a-z0-9-]+(?:-[01]|-still)\.webp", relative):
                raise RuntimeError("Unexpected file under generated stages: " + relative)
            if relative not in expected:
                item.unlink()
                obsolete.append(relative)
        print("Pruned obsolete generated stage files:", len(obsolete), flush=True)
    print(json.dumps({"requested": len(rows), "generated": len(success), "failed": len(failed),
        "failedExamples": failed[:15], "source": BASE, "elapsedSeconds": round(time.monotonic()-started, 1)},
        ensure_ascii=False), flush=True)

if __name__=="__main__":
    main()

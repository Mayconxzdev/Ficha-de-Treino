"""Mirror the exact pinned CC BY-SA anatomical SVG sequences, validating every file.

Only public exercise reference media; no user data.
"""
from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import json
import os
from pathlib import Path
import random
import re
import time
import urllib.request
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent.parent
REV="aac599224bb9780305239607ef98540b7e0ce389"
BASE=f"https://raw.githubusercontent.com/bryllim/workout-guide/{REV}/packages/workout-guide/"
DEST=ROOT/"public/demonstracoes/anatomical-v1"
REPORT=ROOT/"docs/generated/anatomicalMediaProvenance.json"
PAT=re.compile(r"^assets/[a-z0-9-]+/frame-[123]\.svg$")
DANGEROUS=re.compile(br"<\s*(?:script|foreignObject|iframe|use)\b|\bon[a-z]+\s*=|\b(?:javascript:|data:text/html)",re.I)
def fetch(name:str)->bytes:
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(BASE+name,headers={"User-Agent":"MeuTreino-QA/1.0"}),timeout=30) as res:
                if res.status!=200:raise ValueError(f"HTTP {res.status}")
                result=res.read(2_000_001)
                if len(result)>2_000_000:raise ValueError("Unbounded SVG")
                return result
        except Exception:
            if attempt==4:raise
            time.sleep(0.6*(attempt+1)+0.4*random.random())
    raise RuntimeError("Unreachable")
def check_svg(name:str,data:bytes):
    if not PAT.fullmatch(name):raise ValueError(f"Unexpected source path {name}")
    if len(data)<200 or DANGEROUS.search(data):raise ValueError(f"Invalid/active SVG: {name}")
    root=ET.fromstring(data)
    if not root.tag.endswith("svg"):raise ValueError("Invalid SVG root")
    if not root.get("viewBox"):raise ValueError("Missing SVG viewBox")
    if not any(c.tag.endswith(("path","rect","circle","polygon","ellipse","polyline","line")) for c in root.iter()):
        raise ValueError(f"SVG lacks visible drawing: {name}")
    return {"path":name,"sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data)}
def convert(name):
    data=fetch(name)
    report=check_svg(name,data)
    out=DEST/name
    out.parent.mkdir(parents=True,exist_ok=True)
    temp=out.with_suffix(".svg.part")
    temp.write_bytes(data)
    os.replace(temp,out)
    return report

def main():
    start=time.monotonic()
    raw=fetch("manifest.json")
    manifest=json.loads(raw)
    if not isinstance(manifest,list) or len(manifest)<250:raise ValueError("Incomplete source manifest")
    ids={};files=set()
    for row in manifest:
        slug=row.get("slug")
        if not isinstance(slug,str) or not re.fullmatch("[a-z0-9-]+",slug) or slug in ids:
            raise ValueError("Invalid/duplicate slug")
        paths=[frame.get("path") for frame in row.get("frames",[])]
        if len(paths)!=3 or paths!=[f"assets/{slug}/frame-{i}.svg" for i in range(1,4)]:
            raise ValueError(f"Invalid source frame list: {slug}")
        ids[slug]=row
        files.update(paths)
    if len(files)!=len(ids)*3:raise ValueError("Duplicate source frames")
    result={};failures={}
    with ThreadPoolExecutor(max_workers=16) as pool:
        fut={pool.submit(convert,p):p for p in sorted(files)}
        for n,x in enumerate(as_completed(fut),1):
            path=fut[x]
            try:result[path]=x.result()
            except Exception as err:failures[path]=str(err)
            if n%150==0:print(f"SVG_PROGRESS {n}/{len(files)} okay={len(result)} failed={len(failures)} elapsed={time.monotonic()-start:.1f}s",flush=True)
    if failures:
        (ROOT/"artifacts/anatomicalMirrorFailures.json").write_text(json.dumps(failures,indent=2,ensure_ascii=False),encoding="utf-8")
        raise SystemExit(f"Failed SVGs: {len(failures)}, manifest not published")
    expected=set(files)|{"manifest.json"}
    actual={p.relative_to(DEST).as_posix() for p in DEST.rglob("*") if p.is_file()}
    orphans=actual-expected
    if orphans:raise ValueError(f"Orphan files {sorted(orphans)[:10]}")
    temp=DEST/"manifest.json.tmp"
    temp.write_bytes(raw);os.replace(temp,DEST/"manifest.json")
    report={"source":"bryllim/workout-guide","revision":REV,
            "license":"CC BY-SA 4.0","exerciseCount":len(ids),"frameCount":len(result),
            "bytes":sum(r["bytes"] for r in result.values())+len(raw),
            "manifestSha256":hashlib.sha256(raw).hexdigest(),
            "items":[result[p] for p in sorted(result)]}
    REPORT.parent.mkdir(parents=True,exist_ok=True)
    tmp=REPORT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    os.replace(tmp,REPORT)
    print(json.dumps({"exercises":len(ids),"frames":len(result),"sizeMiB":round(report["bytes"]/1048576,2),"elapsedSec":round(time.monotonic()-start,1)}),flush=True)
if __name__=="__main__":main()

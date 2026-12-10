"""Validate every pinned CC BY-SA SVG against a local content-hash manifest.
No external requests. Rejects missing, active, invalid, or untracked media.
"""
import hashlib,json,re,xml.etree.ElementTree as ET
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
DIR=ROOT/"public/demonstracoes/anatomical-v1"
REP=ROOT/"docs/generated/anatomicalMediaProvenance.json"
meta=json.loads(REP.read_text("utf8"))
manifest_bytes=(DIR/"manifest.json").read_bytes()
catalog=json.loads(manifest_bytes)
expected=set()
for row in catalog:
 slug=row.get("slug")
 if not isinstance(slug,str) or not re.fullmatch("[a-z0-9-]+",slug):raise ValueError("Invalid anatomical slug")
 frames=row.get("frames",[])
 if [x.get("path") for x in frames]!=[f"assets/{slug}/frame-{i}.svg" for i in (1,2,3)]:
  raise ValueError("Incorrect anatomical frames for "+slug)
 expected.update(x["path"] for x in frames)
if len(catalog)!=302 or len(expected)!=906 or len(meta.get("items",[]))!=906 or meta["manifestSha256"]!=hashlib.sha256(manifest_bytes).hexdigest():
 raise ValueError("Mismatch of pinned anatomical inventory")
indexed={r["path"]:r for r in meta["items"]}
if set(indexed)!=expected:raise ValueError("Manifest entries mismatch")
actual={p.relative_to(DIR).as_posix() for p in DIR.rglob("*") if p.is_file()}
if actual!=(expected|{"manifest.json"}):raise ValueError(f"Orphan/missing assets: {sorted(actual^(expected|{'manifest.json'}))[:10]}")
count=0; bytes_=len(manifest_bytes)
for path in sorted(expected):
 raw=(DIR/path).read_bytes();entry=indexed[path]
 if hashlib.sha256(raw).hexdigest()!=entry["sha256"] or len(raw)!=entry["bytes"]:
  raise ValueError("Checksum mismatch "+path)
 if re.search(br"<\s*(?:script|iframe|foreignObject|use)\b|\bon[a-z]+\s*=|javascript:",raw,re.I):
  raise ValueError("Executable/anomalous SVG "+path)
 xml=ET.fromstring(raw)
 if not xml.tag.endswith("svg") or not any(x.tag.endswith(("path","circle","rect","line","polyline","polygon","ellipse")) for x in xml.iter()):
  raise ValueError("Nonvisual SVG "+path)
 count+=1;bytes_+=len(raw)
if bytes_!=meta["bytes"]:raise ValueError("Size total mismatch")
print(json.dumps({"exercises":len(catalog),"svgFrames":count,"bytes":bytes_,"missing":0,"hashMismatch":0,"orphaned":0}))

// Reproducible inventory, no network, no rights or movement approval inferred.
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(new URL('../src/data/generated/'+name,import.meta.url),'utf8'));
const [catalog,names,pairs,optimized]=await Promise.all(['gymGifCatalog.json','gymNamesPt.json','reviewedPhotoPairs.json','optimizedAnimations.json'].map(read));
const ids=new Set(catalog.map(x=>x.id));
if(ids.size!==catalog.length)throw Error('Duplicate exercise IDs');
for(const id of [...Object.keys(pairs),...optimized])if(!ids.has(id))throw Error('Orphan mapping: '+id);
const exists=async relative=>{try{return (await stat(new URL('../public/'+relative,import.meta.url))).size>0}catch{return false}};
const optimizedSet=new Set(optimized);
const rows=[];
for(const r of catalog){
 const photos=[...new Set(pairs[r.id]??r.f??[])];
 const photoPathsValid=photos.every(p=>typeof p==='string'&&/^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i.test(p)&&!p.includes('..'));
 const sameDirectory=new Set(photos.map(p=>p.slice(0,p.lastIndexOf('/')))).size===1;
 const poster=await exists('demonstracoes/gif-v1/'+r.id+'.webp');
 const optimizedPresent=optimizedSet.has(r.id)&&await exists('demonstracoes/animation-v1/'+r.id+'.webp')&&await exists('demonstracoes/animation-v1/'+r.id+'-still.webp');
 rows.push({id:r.id,namePt:names[r.id]??null,equipment:r.e,category:r.c,photoPaths:photos,photoPair:photos.length>=2&&photoPathsValid&&sameDirectory,photoPathIssue:photos.length>0&&(!photoPathsValid||!sameDirectory),poster,optimizedPresent,rights:'unverified-in-this-inventory',movementReview:'unverified-in-this-inventory'});
}
const report={total:rows.length,pairs:rows.filter(r=>r.photoPair).length,withoutPairs:rows.filter(r=>!r.photoPair).length,pathIssues:rows.filter(r=>r.photoPathIssue).length,posters:rows.filter(r=>r.poster).length,optimized:rows.filter(r=>r.optimizedPresent).length,ptLabels:rows.filter(r=>r.namePt).length,rightsApprovedByInventory:0,notes:'Same directory is a structural check, not proof of same person or permission. Zero approvals by this script does not imply all sources are unlicensed.'};
await mkdir(new URL('../artifacts/',import.meta.url),{recursive:true});
await writeFile(new URL('../artifacts/catalog-audit.json',import.meta.url),JSON.stringify({summary:report,rows},null,2)+'\n');
console.log(JSON.stringify(report,null,2));
if(report.pathIssues||report.posters!==report.total||report.optimized!==optimizedSet.size)process.exitCode=1;

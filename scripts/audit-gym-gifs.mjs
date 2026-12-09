import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const rows=JSON.parse(await readFile(new URL('../src/data/generated/gymGifCatalog.json',import.meta.url),'utf8'));
const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0';
const tree=await fetch('https://api.github.com/repos/JahelCuadrado/ExerciseGymGifsDB/git/trees/v1.1.0?recursive=1').then(r=>{assert.ok(r.ok);return r.json()});
const files=new Map(tree.tree.filter(t=>t.type==='blob'&&t.path.endsWith('.gif')).map(t=>[t.path,t]));
assert.equal(tree.truncated,false);assert.equal(files.size,1323);assert.equal(rows.length,1323);
for(const row of rows){assert.ok(files.has(row.id+'.gif'),row.id);assert.ok(files.get(row.id+'.gif').size>1000,row.id)}
assert.equal(new Set(rows.map(r=>r.id)).size,1323);
let done=0;const result=[];const concurrency=8;
const check=async row=>{
 const url=base+'/'+row.id+'.gif';
 try{const res=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(18000)});
 return {id:row.id,status:res.status,ok:res.ok&&/image\/gif/i.test(res.headers.get('content-type')??''),type:res.headers.get('content-type')};
 }catch(e){return {id:row.id,ok:false,error:String(e)};}
};
async function worker(index){for(let i=index;i<rows.length;i+=concurrency){result[i]=await check(rows[i]);done++;if(done%100===0)console.log('HTTP '+done+'/'+rows.length+'; OK '+result.filter(x=>x?.ok).length)}}
await Promise.all(Array.from({length:concurrency},(_,i)=>worker(i)));
await mkdir('artifacts',{recursive:true});await writeFile('artifacts/gym-gif-http-audit.json',JSON.stringify(result,null,2));
const summary={total:result.length,ok:result.filter(x=>x.ok).length,failed:result.filter(x=>!x.ok).length,photoPairs:rows.filter(r=>r.f?.length>=2).length};
console.log(JSON.stringify(summary));console.log('Failures:',JSON.stringify(result.filter(x=>!x.ok).slice(0,20)));if(summary.failed)process.exitCode=1;

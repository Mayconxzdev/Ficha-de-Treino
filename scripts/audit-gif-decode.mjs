import {parseGIF,decompressFrame} from 'gifuct-js';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const rows=JSON.parse(await readFile(new URL('../src/data/generated/gymGifCatalog.json',import.meta.url),'utf8'));
const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const results=new Array(rows.length);let done=0;
async function check(row){
 for(let retry=0;retry<2;retry++)try{
  const response=await fetch(base+row.id+'.gif',{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=await response.arrayBuffer();
  const parsed=parseGIF(bytes);const {width,height}=parsed.lsd;
  const frames=parsed.frames.filter(f=>f.image);
  if(parsed.header.signature!=='GIF'||!width||!height||!frames.length||width*height>1600000||frames.length>500)throw Error('Invalid GIF structure');
  for(const i of new Set([0,Math.floor(frames.length/2),frames.length-1])){
    const f=decompressFrame(frames[i],parsed.gct,true);
    if(!f||f.patch.length!==f.dims.width*f.dims.height*4||f.dims.left+f.dims.width>width||f.dims.top+f.dims.height>height)throw Error('Invalid frame');
  }
  return {id:row.id,ok:true,width,height,frames:frames.length,bytes:bytes.byteLength,sha256:createHash('sha256').update(Buffer.from(bytes)).digest('hex')};
 }catch(e){if(retry===1)return {id:row.id,ok:false,error:String(e)}}
}
await mkdir('artifacts',{recursive:true});
let next=0;async function worker(){while(next<rows.length){const i=next++;results[i]=await check(rows[i]);done++;if(done%100===0)console.log('Decoded '+done+'/'+rows.length+' OK '+results.filter(x=>x?.ok).length);}}
await Promise.all(Array.from({length:8},worker));
const groups=new Map();for(const x of results)if(x.ok){const list=groups.get(x.sha256)??[];list.push(x.id);groups.set(x.sha256,list)}
const duplicates=[...groups.values()].filter(x=>x.length>1);
const summary={total:rows.length,ok:results.filter(x=>x.ok).length,failed:results.filter(x=>!x.ok).length,static:results.filter(x=>x.ok&&x.frames<2).length,duplicateFileGroups:duplicates.length,duplicateFileIds:duplicates.flat().length,bytes:results.reduce((n,x)=>n+(x.bytes||0),0)};
await writeFile('artifacts/gif-decode-audit.json',JSON.stringify({summary,duplicates,results},null,2));console.log(JSON.stringify(summary));console.log(JSON.stringify(results.filter(x=>!x.ok)));if(summary.failed)process.exitCode=1;

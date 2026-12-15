// Private R2 publication. Run only from one dedicated, access-controlled machine.
// Counters are lifetime reservations (not reset monthly); failure does not refund operations.
import {readFile,writeFile,open,rename,unlink,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {planRelease,verifyFiles,reserveBudget} from './media-release.mjs';

const CONTENT_TYPES = {
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.gz': 'application/gzip',
};

export function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

const args=process.argv.slice(2), apply=args.includes('--apply');
const values=args.filter(a=>a!=='--apply');
if(values.length!==2)throw Error('Usage: node scripts/r2-publish.mjs <manifest.json> <asset-root> [--apply]');
const [manifestFile,root]=values;
const plan=planRelease(JSON.parse(await readFile(manifestFile,'utf8')));
await verifyFiles(root,plan);
console.log(JSON.stringify({exerciseCount:plan.exerciseCount,bytes:plan.bytes,operationsA:plan.classA,operationsB:plan.classB,mode:apply?'private-upload':'dry-run'}));
if(apply){
 const account=process.env.CF_ACCOUNT_ID, token=process.env.CF_R2_PUBLISH_TOKEN, ledger=process.env.TF_R2_LEDGER;
 const bucket=process.env.CF_R2_BUCKET || 'treinoficha-media';
 if(!/^[a-f0-9]{32}$/.test(account??'')||!token||!ledger||!path.isAbsolute(ledger))throw Error('Missing private publisher configuration');
 if(process.env.TF_R2_PRIVATE_ONLY!=='yes')throw Error('Private-only mode must be explicitly confirmed');
 const lock=await open(ledger+'.lock','wx');
 try{
  const next=reserveBudget(JSON.parse(await readFile(ledger,'utf8')),plan);
  const tmp=ledger+'.next';
  await writeFile(tmp,JSON.stringify(next)+'\n',{mode:0o600});
  await rename(tmp,ledger); // reserve before the first network request; fail closed
  const api='https://api.cloudflare.com/client/v4/accounts/'+account+'/r2/buckets/'+encodeURIComponent(bucket)+'/objects/';
  // Sequential by design: bounded memory, no retries and no uncontrolled parallel operations.
  for(const asset of plan.assets){
   const full=await realpath(path.resolve(root,asset.file));
   const bytes=await readFile(full);
   if(bytes.length!==asset.bytes||createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw Error('File changed after validation');
   const url=api+asset.key.split('/').map(encodeURIComponent).join('/');
   const response=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':contentTypeFor(asset.file),'Cache-Control':'public, max-age=31536000, immutable'},body:bytes,signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error('Upload failed (HTTP '+response.status+'); reservation retained');
   const ack=await response.json();if(ack.success!==true)throw Error('Upload not confirmed; reservation retained');
   const verify=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
   if(!verify.ok||createHash('sha256').update(Buffer.from(await verify.arrayBuffer())).digest('hex')!==asset.sha256)throw Error('Remote digest mismatch; reservation retained');
  }
  console.log('Private release verified; no public endpoint was enabled.');
 }finally{await lock.close();await unlink(ledger+'.lock')}
}

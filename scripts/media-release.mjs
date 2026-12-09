// Offline release gate. No provider credentials, user data or network here.
import {createHash} from 'node:crypto';
import {readFile,stat,realpath} from 'node:fs/promises';
import path from 'node:path';
export const LIMITS=Object.freeze({bytes:8_000_000_000,classA:100_000,classB:100_000,objectBytes:12_000_000});
const sha=/^[a-f0-9]{64}$/;
const identity=/^[a-z0-9][a-z0-9:/_-]{1,160}$/;
const filename=/^[a-z0-9][a-z0-9/_-]*\.(mp4|webp|jpg|jpeg|png)$/;
export function planRelease(manifest){
 if(manifest?.schema!==1||!Array.isArray(manifest.sequences))throw Error('Invalid manifest schema');
 const ids=new Set(), keys=new Set(), assets=[];
 for(const s of manifest.sequences){
  if(!identity.test(s.exerciseId)||ids.has(s.exerciseId)||!identity.test(s.captureId))throw Error('Invalid or duplicate exercise/capture identity');
  ids.add(s.exerciseId);
  if(s.rights?.status!=='approved'||typeof s.rights.evidence!=='string'||!s.rights.evidence.trim()||typeof s.rights.license!=='string'||!s.rights.license.trim())throw Error('Missing rights review: '+s.exerciseId);
  if(s.review?.status!=='approved'||typeof s.review.evidence!=='string'||!s.review.evidence.trim())throw Error('Missing movement review: '+s.exerciseId);
  if(s.kind!=='motion'&&s.kind!=='static')throw Error('Invalid movement kind');
  if(!Array.isArray(s.assets))throw Error('Missing media assets');
  const frames=s.assets.filter(a=>a.role==='frame');
  const animations=s.assets.filter(a=>a.role==='animation');
  if(s.kind==='motion'&&(animations.length!==1||frames.length<2))throw Error('Motion requires one animation and at least two frames');
  if(s.kind==='static'&&(animations.length!==0||frames.length<1))throw Error('Static holds require a still, not invented movement');
  const times=frames.map(f=>f.atMs);
  if(times.some((t,i)=>!Number.isFinite(t)||t<0||(i>0&&t<=times[i-1])))throw Error('Frames must be ordered within a capture');
  for(const a of s.assets){
   if(a.captureId!==s.captureId||a.exerciseId!==s.exerciseId)throw Error('Mixed captures or exercise identities');
   if(a.role!=='frame'&&a.role!=='animation')throw Error('Invalid role');
   if(!filename.test(a.file)||a.file.includes('..')||!sha.test(a.sha256)||!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>LIMITS.objectBytes)throw Error('Invalid asset');
   if(a.role==='frame'&&!/\.(jpg|jpeg|png|webp)$/.test(a.file))throw Error('Invalid frame format');
   if(a.role==='animation'&&!/\.(mp4|webp)$/.test(a.file))throw Error('Invalid animation format');
   const key='release/'+a.sha256+'.'+a.file.split('.').at(-1);
   if(keys.has(key))throw Error('Repeated media frame or asset');
   keys.add(key);assets.push({...a,key});
  }
 }
 if(!assets.length)throw Error('No approved assets to publish');
 const bytes=assets.reduce((sum,a)=>sum+a.bytes,0);
 if(bytes>LIMITS.bytes||assets.length>LIMITS.classA)throw Error('Release exceeds reserved budget');
 return {assets,bytes,classA:assets.length,classB:assets.length,exerciseCount:ids.size};
}
export async function verifyFiles(root,plan){
 const base=await realpath(root);
 for(const a of plan.assets){
  const file=await realpath(path.resolve(base,a.file));
  if(!file.startsWith(base+path.sep))throw Error('Asset outside release directory');
  const info=await stat(file);if(!info.isFile()||info.size!==a.bytes)throw Error('File size mismatch: '+a.file);
  const bytes=await readFile(file);if(createHash('sha256').update(bytes).digest('hex')!==a.sha256)throw Error('Digest mismatch: '+a.file);
 }
}
export function reserveBudget(current,plan){
 if(!current||current.schema!==1||!['bytes','classA','classB'].every(k=>Number.isSafeInteger(current[k])&&current[k]>=0))throw Error('Missing or invalid durable budget ledger');
 const next={schema:1,bytes:current.bytes+plan.bytes,classA:current.classA+plan.classA,classB:current.classB+plan.classB};
 for(const k of ['bytes','classA','classB'])if(next[k]>LIMITS[k])throw Error('Blocked before network: '+k+' budget exhausted');
 return next;
}

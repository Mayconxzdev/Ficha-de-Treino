import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const origin='https://treinoficha.test';
const clip=origin+'/demonstracoes/secondary-v2/ez-bar-skullcrusher.mp4';
const gif='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/cardio/run-equipment.gif';
const guide='https://cdn.jsdelivr.net/gh/bryllim/workout-guide@aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/';
const photo='https://raw.githubusercontent.com/yuhonas/free-exercise-db/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/A/0.jpg';
const source=readFileSync('scripts/sw.template.js','utf8').replace('__CACHE_VERSION__','qa').replace('__PRECACHE_URLS__','[]').replace('__ON_DEMAND_URLS__','[]');
function worker(network:(req:Request)=>Promise<Response>){
 const store=new Map<string,Response>();
 const cache={match:async(req:Request|string)=>store.get(typeof req==='string'?req:req.url)?.clone(),put:async(req:Request,res:Response)=>{store.set(req.url,res.clone())},keys:async()=>[...store.keys()].map(s=>new Request(s)),delete:async(req:Request)=>store.delete(req.url)};
 const ctx={self:{location:{origin},addEventListener:()=>{}},Request,Response,Headers,URL,caches:{open:async()=>cache},fetch:network,console};
 const api=runInNewContext(source+';({publicMedia,serveMedia,mediaRange})',ctx) as {publicMedia:(url:URL)=>boolean;serveMedia:(url:URL,req:Request)=>Promise<Response>;mediaRange:(res:Response,range:string)=>Promise<Response>};
 return {...api,store};
}
test('media allowlist covers pinned real photos, animation, guide and poster, rejects private/unpinned URLs',()=>{
 const api=worker(async()=>{throw Error('offline')});
 for(const url of [clip,gif,photo,guide+'manifest.json',guide+'assets/push-up/frame-2.svg',origin+'/demonstracoes/gif-v1/cardio/run-equipment.webp',origin+'/demonstracoes/animation-v1/cardio/run-equipment-still.webp',origin+'/demonstracoes/stages-v1/biceps/cable-curl-0.webp',origin+'/demonstracoes/stages-v1/biceps/cable-curl-1.webp',origin+'/demonstracoes/stages-v1/abs/front-lever-still.webp',origin+'/demonstracoes/photo-v1/Cable_Judo_Flip/0.webp',origin+'/demonstracoes/anatomical-v1/assets/hollow-body-hold/frame-1.svg',origin+'/demonstracoes/anatomical-v1/manifest.json',origin+'/demonstracoes/manual-v1/rosca-scott-barra-h-1.svg'])assert.equal(api.publicMedia(new URL(url)),true,url);
 for(const url of [origin+'/api/user',origin+'/demonstracoes/other.mp4',origin+'/demonstracoes/stages-v1/biceps/cable-curl-2.webp',origin+'/demonstracoes/photo-v1/../../private/0.webp',origin+'/demonstracoes/anatomical-v1/assets/hollow-body-hold/frame-4.svg',origin+'/demonstracoes/manual-v1/foo-3.svg',origin+'/demonstracoes/stages-v1/../../api/users.webp',clip+'?token=secret','https://private.supabase.co/rest/v1/diary',gif.replace('v1.1.0','main'),guide+'assets/a/frame-4.svg','https://example.org/file.jpg'])assert.equal(api.publicMedia(new URL(url)),false,url);
});
test('native video streams uncached range, then serves cached full video and seek ranges without network',async()=>{
 let networkCalls=0;let offline=false;
 const api=worker(async req=>{networkCalls++;if(offline)throw Error('offline');return req.headers.has('range')?new Response('01',{status:206,headers:{'content-type':'video/mp4','content-range':'bytes 0-1/10'}}):new Response('0123456789',{headers:{'content-type':'video/mp4'}})});
 const url=new URL(clip);
 const partial=await api.serveMedia(url,new Request(clip,{headers:{range:'bytes=0-1'}}));
 assert.equal(partial.status,206);assert.equal(api.store.size,0);
 assert.equal(await (await api.serveMedia(url,new Request(clip))).text(),'0123456789');assert.equal(api.store.size,1);
 offline=true;
 for(const [range,expected,contentRange] of [['bytes=2-5','2345','bytes 2-5/10'],['bytes=7-','789','bytes 7-9/10'],['bytes=-3','789','bytes 7-9/10'],['bytes=0-999','0123456789','bytes 0-9/10']]){
  const res=await api.serveMedia(url,new Request(clip,{headers:{range}}));assert.equal(res.status,206);assert.equal(await res.text(),expected);assert.equal(res.headers.get('content-range'),contentRange);assert.equal(res.headers.get('content-length'),String(expected.length));
 }
 for(const range of ['bytes=10-','bytes=8-2','bytes=-0','bytes=0-1,3-4']){
  const res=await api.serveMedia(url,new Request(clip,{headers:{range}}));assert.equal(res.status,416);assert.equal(res.headers.get('content-range'),'bytes */10');
 }
 assert.equal(networkCalls,2);
});
test('offline photo and guide manifest are complete, not cached error pages',async()=>{
 let calls=0;let offline=false;
 const api=worker(async req=>{calls++;if(offline)throw Error('offline');if(req.url===photo)return new Response('photo',{headers:{'content-type':'image/jpeg'}});if(req.url.endsWith('manifest.json'))return new Response('{}',{headers:{'content-type':'application/json'}});return new Response('<html>not media</html>',{headers:{'content-type':'text/html'}})});
 for(const url of [photo,guide+'manifest.json',gif])await api.serveMedia(new URL(url),new Request(url));
 assert.equal(api.store.size,2);offline=true;
 assert.equal(await (await api.serveMedia(new URL(photo),new Request(photo))).text(),'photo');
 assert.equal(await (await api.serveMedia(new URL(guide+'manifest.json'),new Request(guide+'manifest.json'))).text(),'{}');
 await assert.rejects(api.serveMedia(new URL(gif),new Request(gif)),/offline/);
 assert.equal(calls,4);
});
test('media content-length policy rejects oversized responses and non-200 files',async()=>{
 const api=worker(async req=>req.url===clip?new Response('small',{headers:{'content-type':'video/mp4','content-length':'12582913'}}):new Response('no',{status:404,headers:{'content-type':'image/jpeg'}}));
 for(const url of [clip,photo])await api.serveMedia(new URL(url),new Request(url));
 assert.equal(api.store.size,0);
});

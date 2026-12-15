// Real browser, real Service Worker, public media only. No production account.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const BASE=process.env.TF_QA_BASE??'http://127.0.0.1:4173';
const clip='/demonstracoes/secondary-v2/ez-bar-skullcrusher.mp4';
const frame='/demonstracoes/secondary-v2/ez-bar-skullcrusher-0.jpg';
const animation='/demonstracoes/animation-v1/cardio/run-equipment.webp';
const photo='/demonstracoes/photo-v1/Barbell_Bench_Press_-_Medium_Grip/0.webp';
const photo2=photo.replace('/0.webp','/1.webp');
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
try{
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const page=await context.newPage();
 await page.goto(BASE,{waitUntil:'load'});
 await page.evaluate(async()=>{if(!('serviceWorker' in navigator))throw Error('Service Worker indisponível');await navigator.serviceWorker.ready;});
 // First visit installs and activates the worker; reload obtains its controller.
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:45000});
 const assets=[clip,frame,animation,photo];
 const sizes=await page.evaluate(async urls=>{
  const results=[];
  for(const url of urls){
   const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('HTTP '+response.status+' '+url);
   results.push((await response.arrayBuffer()).byteLength);
  }
  const cache=await caches.open('treinoficha-public-media-v1');
  for(const url of urls){if(!(await cache.match(new URL(url,location.origin).href)))throw Error('Not cached: '+url);}
  return results;
 },assets);
 assert.ok(sizes.every(n=>n>1000));
 // Chromium can keep Service Worker network requests online under page emulation.
 // Block the actual outbound media fetch as well, without intercepting cached responses.
 assert.equal(await page.evaluate(async url=>Boolean(await (await caches.open('treinoficha-public-media-v1')).match(url)),photo2),false,'Missing-photo fixture must start uncached');
 const offlineMediaUrls=[...assets,photo2].map(url=>new URL(url,BASE).href);
 const blockMedia=route=>route.abort('internetdisconnected');
 for(const url of offlineMediaUrls)await context.route(url,blockMedia);
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:25000});
 const result=await page.evaluate(async ({clip,frame,animation,photo,photo2})=>{
  const range=await fetch(clip,{headers:{Range:'bytes=0-1023'}});
  const bytes=(await range.arrayBuffer()).byteLength;
  const imageSizes=[];
  for(const url of [frame,animation,photo]){
   const image=new Image();image.crossOrigin='anonymous';image.src=url;
   await image.decode();imageSizes.push([image.naturalWidth,image.naturalHeight]);
  }
  let uncachedFailed=false;
  try{const res=await fetch(photo2,{credentials:'omit'});uncachedFailed=!res.ok;}catch{uncachedFailed=true;}
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.loop=true;video.src=clip;
  document.body.append(video);
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Offline video did not decode')),15000);
   if(video.readyState>=2){clearTimeout(timer);resolve();return;}
   video.addEventListener('loadeddata',()=>{clearTimeout(timer);resolve()},{once:true});
   video.addEventListener('error',()=>{clearTimeout(timer);reject(Error('Offline video error '+video.error?.message))},{once:true});
  });
  await video.play();
  await new Promise(resolve=>setTimeout(resolve,650));
  const current=video.currentTime;
  video.pause();
  const target=Math.min(1.5,video.duration/2);
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Offline seek timed out')),10000);
   video.addEventListener('seeked',()=>{clearTimeout(timer);resolve()},{once:true});
   video.currentTime=target;
  });
  const seeked=video.currentTime;video.remove();
  return {range:range.status,contentRange:range.headers.get('content-range'),bytes,imageSizes,uncachedFailed,current,seeked,target};
 },{clip,frame,animation,photo,photo2});
 assert.equal(result.range,206);assert.equal(result.bytes,1024);assert.match(result.contentRange,/^bytes 0-1023\//);
 assert.ok(result.imageSizes.every(([w,h])=>w>0&&h>0));
 assert.ok(result.uncachedFailed,'Uncached external media must not be reported as offline-ready');
 assert.ok(result.current>0.1,'Video did not actually play offline');
 assert.ok(Math.abs(result.seeked-result.target)<0.15,'Offline native video seek failed');
 await context.setOffline(false);
 for(const url of offlineMediaUrls)await context.unroute(url,blockMedia);
 const recovered=await page.evaluate(async url=>{
  const r=await fetch(url,{credentials:'omit'});if(!r.ok)return false;await r.arrayBuffer();
  return Boolean(await (await caches.open('treinoficha-public-media-v1')).match(url));
 },photo2);
 assert.ok(recovered,'Photo failed to recover after reconnecting');
 console.log('QA media offline OK:',JSON.stringify({sizes,...result,recovered}));
}finally{await browser.close();}

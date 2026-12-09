import {parseGIF,decompressFrame} from 'gifuct-js';

const BASE='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
export function isTrustedGymGif(url:string):boolean{
  return url.startsWith(BASE)&&/^[a-z0-9-]+\/[a-z0-9-]+\.gif$/.test(url.slice(BASE.length));
}
export function sampleFrameIndices(count:number,limit=6):number[]{
  if(count<1)return [];
  return [...new Set(Array.from({length:Math.min(count,limit)},(_,i)=>Math.floor(i*count/Math.min(count,limit))))];
}
export async function decodeGymGif(url:string,limit=6,signal?:AbortSignal):Promise<string[]>{
  if(!isTrustedGymGif(url))throw new Error('Invalid source');
  const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'});
  if(!response.ok)throw new Error('Media unavailable');
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength>12*1024*1024)throw new Error('Media too large');
  const gif=parseGIF(bytes);
  const {width,height}=gif.lsd;
  const frames=gif.frames.filter((f):f is Extract<typeof f,{image:unknown}>=>'image'in f);
  if(gif.header.signature!=='GIF'||!width||!height||width*height>1600000||!frames.length||frames.length>500)throw new Error('Invalid media');
  const selected=new Set(sampleFrameIndices(frames.length,limit));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  const patchCanvas=document.createElement('canvas');const patchCtx=patchCanvas.getContext('2d')!;
  const output=document.createElement('canvas');const scale=Math.min(1,(limit===1?160:640)/Math.max(width,height));output.width=Math.max(1,Math.round(width*scale));output.height=Math.max(1,Math.round(height*scale));
  const out=output.getContext('2d')!;
  const result:string[]=[];
  for(let i=0;i<frames.length;i++){
    if(signal?.aborted)throw new DOMException('Aborted','AbortError');
    const frame=decompressFrame(frames[i],gif.gct,true);
    const {left,top,width:w,height:h}=frame.dims;
    if(w*h>1600000||left+w>width||top+h>height)throw new Error('Invalid frame');
    const restore=frame.disposalType===3?ctx.getImageData(0,0,width,height):null;
    patchCanvas.width=w;patchCanvas.height=h;
    patchCtx.putImageData(new ImageData(new Uint8ClampedArray(frame.patch),w,h),0,0);
    ctx.drawImage(patchCanvas,left,top);
    if(selected.has(i)){
      out.fillStyle='#fff';out.fillRect(0,0,output.width,output.height);
      out.drawImage(canvas,0,0,output.width,output.height);
      result.push(output.toDataURL('image/jpeg',0.85));
      if(result.length===selected.size)break;
    }
    if(frame.disposalType===2)ctx.clearRect(left,top,w,h);
    else if(restore)ctx.putImageData(restore,0,0);
  }
  return result;
}
const cache=new Map<string,Promise<string>>();
let active=0;
const queue:Array<()=>void>=[];
function drain(){while(active<3&&queue.length){active++;queue.shift()!();}}
export function gymGifPoster(url:string):Promise<string>{
  const existing=cache.get(url);if(existing)return existing;
  const promise=new Promise<string>((resolve,reject)=>{
    queue.push(()=>{void decodeGymGif(url,1,AbortSignal.timeout(20000)).then(frames=>resolve(frames[0])).catch(reject).finally(()=>{active--;drain()})});drain();
  });
  cache.set(url,promise);
  if(cache.size>96)cache.delete(cache.keys().next().value!);
  void promise.catch(()=>{if(cache.get(url)===promise)cache.delete(url)});
  return promise;
}

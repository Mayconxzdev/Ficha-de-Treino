import {createWorker,OEM,PSM,type Worker as OcrWorker} from 'tesseract.js';
import {mediaUrl} from '../data/mediaBase';
import {openPdfForImport} from './pdfExtractor';

export const OCR_PAGE_LIMIT=10;
export const OCR_ASSET_PATH='/ocr/v7.0.0-por1.0.0-core7.0.0';
const MAX_TEXT=100000;
function check(signal:AbortSignal){if(signal.aborted)throw new DOMException('Leitura cancelada','AbortError');}
function bounded<T>(promise:Promise<T>,signal:AbortSignal,timeout=90000):Promise<T>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){void promise.catch(()=>{});reject(new DOMException('Leitura cancelada','AbortError'));return;}
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);};
  const abort=()=>{finish();reject(new DOMException('Leitura cancelada','AbortError'));};
  const timer=setTimeout(()=>{finish();reject(new Error('O reconhecimento demorou demais. Tente dividir a ficha ou colar o texto.'));},timeout);
  signal.addEventListener('abort',abort,{once:true});
  promise.then(value=>{finish();resolve(value);},error=>{finish();reject(error);});
 });
}
export function ocrScale(width:number,height:number):number{
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Dimensões inválidas no PDF.');
 return Math.min(3,2500/Math.max(width,height),Math.sqrt(4_000_000/(width*height)));
}
/** Explicit OCR on this device only. PDF bytes are rendered locally, not sent
 * to Supabase, any external OCR API or a third-party inference service. */
export async function recognizeScannedPdf(file:File,onProgress:(value:string)=>void,signal:AbortSignal):Promise<string>{
 check(signal);
 const task=await openPdfForImport(file);
 let worker:OcrWorker|undefined,closed=false;
 let rejectWorker:(reason:Error)=>void=()=>{};
 const failure=new Promise<never>((_r,reject)=>{rejectWorker=reject;});
 void failure.catch(()=>{});
 try{
  const pdf=await bounded(task.promise,signal);
  if(pdf.numPages>OCR_PAGE_LIMIT)throw Error('O reconhecimento de imagens aceita até 10 páginas por vez. Divida o PDF.');
  const base=new URL(mediaUrl(OCR_ASSET_PATH),window.location.origin).href;
  onProgress('Preparando reconhecimento em português…');
  const initializing=createWorker('por',OEM.LSTM_ONLY,{
   workerPath:base+'/worker.min.js',corePath:base+'/tesseract-core-lstm.wasm.js',langPath:base,
   workerBlobURL:false,legacyCore:false,legacyLang:false,gzip:true,
   logger:m=>{if(!closed&&!signal.aborted&&m.status==='recognizing text')onProgress('Reconhecendo texto · '+Math.round(m.progress*100)+'%');},
   errorHandler:(error)=>{console.warn('OCR runtime error:',String(error).slice(0,300));rejectWorker(new Error('Não foi possível carregar ou executar o reconhecimento local. Confira a conexão na primeira utilização.'));},
  });
  void initializing.then(w=>{if(closed||signal.aborted)void w.terminate();},()=>{});
  worker=await bounded(Promise.race([initializing,failure]),signal);
  await bounded(worker.setParameters({tessedit_pageseg_mode:PSM.AUTO,preserve_interword_spaces:'1'}),signal);
  const lines:string[]=[];let chars=0;
  for(let n=1;n<=pdf.numPages;n++){
   check(signal);
   onProgress('Lendo página '+n+' de '+pdf.numPages+'…');
   const page=await bounded(pdf.getPage(n),signal);
   const canvas=document.createElement('canvas');
   try{
    const original=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:ocrScale(original.width,original.height)});
    canvas.width=Math.max(1,Math.ceil(viewport.width));canvas.height=Math.max(1,Math.ceil(viewport.height));
    const render=page.render({canvas,viewport,background:'#fff'});
    try{await bounded(render.promise,signal);}catch(error){render.cancel();throw error;}
    const result=await bounded(Promise.race([worker.recognize(canvas),failure]),signal,90000);
    const text=result.data.text.trim();
    chars+=text.length+1;
    if(chars>MAX_TEXT)throw Error('Texto reconhecido excede o limite de importação. Divida o PDF.');
    lines.push(text);
   }finally{canvas.width=0;canvas.height=0;page.cleanup();}
  }
  check(signal);
  const result=lines.join('\n').trim();
  if(!result)throw Error('Nenhum texto legível foi reconhecido. Use uma imagem mais nítida ou cole o texto.');
  return result;
 }finally{closed=true;if(worker)await worker.terminate().catch(()=>{});await task.destroy().catch(()=>{});}
}

export async function recognizeImageFile(file:File,onProgress:(value:string)=>void,signal:AbortSignal):Promise<string>{
 check(signal);
 if(file.size>20*1024*1024)throw Error('A imagem excede o limite de 20 MB.');
 let worker:OcrWorker|undefined,closed=false;
 let rejectWorker:(reason:Error)=>void=()=>{};
 const failure=new Promise<never>((_r,reject)=>{rejectWorker=reject;});
 void failure.catch(()=>{});
 const canvas=document.createElement('canvas');
 let bitmap:ImageBitmap|undefined;
 try{
  onProgress('Preparando imagem no aparelho…');
  bitmap=await createImageBitmap(file);
  check(signal);
  const scale=ocrScale(bitmap.width,bitmap.height);
  canvas.width=Math.max(1,Math.ceil(bitmap.width*scale));
  canvas.height=Math.max(1,Math.ceil(bitmap.height*scale));
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Não foi possível preparar a imagem para leitura.');
  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();bitmap=undefined;

  const base=new URL(mediaUrl(OCR_ASSET_PATH),window.location.origin).href;
  onProgress('Preparando reconhecimento em português…');
  const initializing=createWorker('por',OEM.LSTM_ONLY,{
   workerPath:base+'/worker.min.js',corePath:base+'/tesseract-core-lstm.wasm.js',langPath:base,
   workerBlobURL:false,legacyCore:false,legacyLang:false,gzip:true,
   logger:m=>{if(!closed&&!signal.aborted&&m.status==='recognizing text')onProgress('Reconhecendo imagem · '+Math.round(m.progress*100)+'%');},
   errorHandler:(error)=>{console.warn('OCR image error:',String(error).slice(0,300));rejectWorker(new Error('Não foi possível carregar ou executar o reconhecimento local.'));},
  });
  void initializing.then(w=>{if(closed||signal.aborted)void w.terminate();},()=>{});
  worker=await bounded(Promise.race([initializing,failure]),signal);
  await bounded(worker.setParameters({tessedit_pageseg_mode:PSM.AUTO,preserve_interword_spaces:'1'}),signal);
  const result=await bounded(Promise.race([worker.recognize(canvas),failure]),signal,90000);
  check(signal);
  const text=result.data.text.trim().slice(0,MAX_TEXT);
  if(!text)throw Error('Nenhum texto legível foi reconhecido na imagem. Tente uma foto mais nítida ou cole o texto.');
  return text;
 }finally{
  closed=true;
  if(bitmap)bitmap.close();
  canvas.width=0;canvas.height=0;
  if(worker)await worker.terminate().catch(()=>{});
 }
}

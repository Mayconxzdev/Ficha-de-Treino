/** Static release acceptance: manifest, icons, SW versioned precache and Netlify shell. */
import assert from 'node:assert/strict';
import {readFile, stat, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../dist/',import.meta.url));
const manifest=JSON.parse(await readFile(join(dir,'manifest.webmanifest'),'utf8'));
assert.equal(manifest.name,'Meu Treino');
assert.equal(manifest.id,'/');
assert.equal(manifest.display,'standalone');
assert.equal(manifest.start_url,'/');
assert.ok(manifest.icons.some(i=>i.sizes==='192x192'&&i.purpose==='maskable'));
assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
async function verifyIcon(src,size,maskable=false){
 const png=await readFile(join(dir,src));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
 if(!maskable)return;
 const blocks=[];
 for(let offset=8;offset<png.length;){
  const n=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8);
  if(type==='IDAT')blocks.push(png.subarray(offset+8,offset+8+n));
  offset+=n+12;
 }
 const pixels=inflateSync(Buffer.concat(blocks));const stride=1+size*4;
 let white=0;
 for(let y=0;y<size;y++){
  assert.equal(pixels[y*stride],0,'Expected unfiltered generated PNG');
  for(let x=0;x<size;x++){
   const at=y*stride+1+x*4;
   assert.equal(pixels[at+3],255,'Maskable icon must have opaque background');
   if(pixels[at]>160&&pixels[at+1]>160&&pixels[at+2]>160){
    white++;
    assert.ok(Math.hypot(x+.5-size/2,y+.5-size/2)<=size*.4,'Symbol exceeds Android maskable safe circle');
   }
  }
 }
 assert.ok(white>size*size*.04,'Brand mark missing');
}
for(const icon of manifest.icons)await verifyIcon(icon.src.slice(1),Number(icon.sizes.split('x')[0]),icon.purpose==='maskable');
await verifyIcon('icon-32.png',32);
await verifyIcon('apple-touch-icon.png',180);
assert.match(await readFile(join(dir,'brand.svg'),'utf8'),/viewBox="0 0 512 512"/);
assert.ok((await stat(join(dir,'apple-touch-icon.png'))).size>400);
const html=await readFile(join(dir,'index.html'),'utf8');
assert.match(html,/rel="manifest"/);
assert.match(html,/apple-touch-icon/);
const sw=await readFile(join(dir,'sw.js'),'utf8');
assert.ok(!sw.includes('__PRECACHE_URLS__'));
assert.ok(!sw.includes('__ON_DEMAND_URLS__'));
const precache=JSON.parse(sw.match(/const PRECACHE = (.*);/)[1]);
assert.ok(!precache.some(url=>/\/assets\/(?:ContinuousMotionStage|body-worker|pdf\.worker\.min|pdfExporter|pdfExtractor|photoCatalog|html2canvas)-/.test(url)), 'Heavy lazy bundles must not download on installation');
assert.ok(precache.some(url=>/^\/assets\/index-/.test(url)), 'Entry JS must be precached');
assert.ok(precache.some(url=>/^\/assets\/App-/.test(url)), 'App shell must be precached');
assert.ok(!sw.includes('__CACHE_VERSION__'));
assert.ok(sw.includes('const MEDIA_ORIGIN = '));
assert.match(sw,/SKIP_WAITING/);
assert.match(sw,/request\.mode === 'navigate'/);
assert.match(sw,/CACHE_PREFIX/);
assert.ok(sw.includes('/brand.svg'),'Brand must be available offline');
assert.ok(!sw.includes('/ocr/'),'Large OCR runtime must not be downloaded with app shell');
assert.ok((await stat(join(dir,'ocr/v7.0.0-por1.0.0-core7.0.0/por.traineddata.gz'))).size>100000);
assert.ok(!sw.includes('supabase.co'));
assert.ok(sw.includes("url.pathname.startsWith('/assets/')"), 'Lazy hashed assets must be cached on demand');
assert.ok(Buffer.byteLength(sw)<20*1024, `sw.js exceeded 20 KiB (${Buffer.byteLength(sw)} bytes)`);
const compiled=await readdir(join(dir,'assets'));
console.log(`PWA validada: ${manifest.icons.length} ícones, ${precache.length} no precache, ${compiled.length} arquivos em assets e worker versionado (${(Buffer.byteLength(sw)/1024).toFixed(1)} KiB).`);

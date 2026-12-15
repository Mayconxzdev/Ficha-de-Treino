/** Generate a lightweight, reproducible SW after Vite bundles hashed assets. */
import {readFile, writeFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const output=fileURLToPath(new URL('../dist/',import.meta.url));
async function files(path){const results=[];for(const name of await readdir(path,{withFileTypes:true})){const abs=join(path,name.name);if(name.isDirectory())results.push(...await files(abs));else results.push(abs);}return results;}
const all=await files(output);
const assets=[];
// Core app shell only: heavy lazy features (PDF, 3D, full photo/GIF catalogs, trainer/guided routes)
// are cached on first use by the SW '/assets/' handler instead of downloaded upfront.
const SHELL_ASSET_PATTERNS=[
  /^\/assets\/index-[\w-]+\.(?:js|css)$/,
  /^\/assets\/App-[\w-]+\.js$/,
  /^\/assets\/ExerciseRow-[\w-]+\.js$/,
  /^\/assets\/ExerciseDetailPanel-[\w-]+\.js$/,
  /^\/assets\/localDiaryStore-[\w-]+\.js$/,
  /^\/assets\/reviewedPhotoPairs-[\w-]+\.js$/,
];
for(const file of all){
  const normalized='/'+relative(output,file).split(sep).join('/');
  if(normalized.startsWith('/demonstracoes/manual-v1/')&&normalized.endsWith('.svg')){
    assets.push(normalized);
  }else if(SHELL_ASSET_PATTERNS.some(re=>re.test(normalized))){
    assets.push(normalized);
  }else if(/^\/(?:icon-[^/]*\.png|apple-touch-icon\.png|brand\.svg|manifest\.webmanifest)$/.test(normalized)){
    assets.push(normalized);
  }
}
assets.push('/');
assets.sort();
const digest=createHash('sha256');
for(const url of assets){const p=join(output,url==='/'?'index.html':url.slice(1));digest.update(url);digest.update(await readFile(p));}
for(const file of all.sort()){
  const normalized='/'+relative(output,file).split(sep).join('/');
  if(normalized.startsWith('/assets/'))digest.update(normalized).update(await readFile(file));
}
const version=digest.digest('hex').slice(0,16);
const mediaBase=(process.env.VITE_MEDIA_BASE_URL||'').trim().replace(/\/+$/,'');
const mediaOrigin=mediaBase?new URL(mediaBase).origin:'';
const source=(await readFile(new URL('./sw.template.js',import.meta.url),'utf8'))
  .replace('__CACHE_VERSION__',version)
  .replace('__PRECACHE_URLS__',JSON.stringify(assets))
  .replace('__ON_DEMAND_URLS__',JSON.stringify([]))
  .replace("const MEDIA_ORIGIN = '';",`const MEDIA_ORIGIN = ${JSON.stringify(mediaOrigin)};`);
await writeFile(join(output,'sw.js'),source,'utf8');
console.log(`PWA: ${assets.length} shell assets precached, SW version ${version} (${Buffer.byteLength(source)} bytes)`);

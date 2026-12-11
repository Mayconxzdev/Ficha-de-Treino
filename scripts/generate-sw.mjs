/** Generate a reproducible SW after Vite bundles all hashed assets. No extra dependencies. */
import {readFile, writeFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const output=fileURLToPath(new URL('../dist/',import.meta.url));
async function files(path){const results=[];for(const name of await readdir(path,{withFileTypes:true})){const abs=join(path,name.name);if(name.isDirectory())results.push(...await files(abs));else results.push(abs);}return results;}
const all=await files(output);
const assets=[];
const posterAssets=[];
for(const file of all){const normalized='/'+relative(output,file).split(sep).join('/');
 if (normalized.startsWith('/demonstracoes/gif-v1/') && normalized.endsWith('.webp')) posterAssets.push(normalized);
 else if (normalized.startsWith('/demonstracoes/anatomical-v1/')) continue; // 906 SVGs are cached only when used, never as the app shell.
 else if (normalized.startsWith('/demonstracoes/') && normalized.endsWith('.svg')) assets.push(normalized);
 else if (/\/(?:assets\/.*\.(?:js|css|mjs)|icon-[^/]*\.png|apple-touch-icon\.png|brand\.svg|manifest\.webmanifest)$/.test(normalized) && !normalized.includes('service-worker')) assets.push(normalized);
}
// WebGL rendering is optional; fetch and cache it only after opening a 3D demo.
const onDemand = [...assets.filter(url => /\/assets\/(?:ContinuousMotionStage|body-worker)-/.test(url)),...posterAssets];
for (const url of onDemand) {const i=assets.indexOf(url);if(i>=0)assets.splice(i,1);}
assets.push('/');
assets.sort();
const digest=createHash('sha256');
for(const url of [...assets,...onDemand].sort()){const p=join(output,url==='/'?'index.html':url.slice(1));digest.update(url);digest.update(await readFile(p));}
const version=digest.digest('hex').slice(0,16);
const source=(await readFile(new URL('./sw.template.js',import.meta.url),'utf8')).replace('__CACHE_VERSION__',version).replace('__PRECACHE_URLS__',JSON.stringify(assets)).replace('__ON_DEMAND_URLS__',JSON.stringify(onDemand.sort()));
await writeFile(join(output,'sw.js'),source,'utf8');
console.log(`PWA: ${assets.length} public assets precached, SW version ${version}`);
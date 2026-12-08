// Build budget: catch accidental heavy libraries on the initial gym screen.
// Thresholds are loose enough for the existing V8 release, but prevent a 2 MB
// parser or all exercise media from being pulled into the initial bundle.
import {readFile,readdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
const files=await readdir(new URL('../dist/assets/',import.meta.url));
const js=files.find(x=>/^index-[\w-]+\.js$/.test(x));
const css=files.find(x=>/^index-[\w-]+\.css$/.test(x));
if(!js || !css)throw new Error('Build sem entradas JavaScript/CSS reconhecidas');
const get=async filename=>new Uint8Array(await readFile(new URL(`../dist/assets/${filename}`,import.meta.url)));
const entry=await get(js);
const stylesheet=await get(css);
const entryGzip=gzipSync(entry).length;
const app=files.find(x=>/^App-[\w-]+\.js$/.test(x));
console.log(`Entrada JS: ${(entry.length/1024).toFixed(1)} KiB, gzip ${(entryGzip/1024).toFixed(1)} KiB. CSS: ${(stylesheet.length/1024).toFixed(1)} KiB. App: ${app??'not found'}.`);
if(entryGzip>200*1024)throw new Error('A entrada do aplicativo ultrapassou 200 KiB gzip: revisar importações e code splitting.');
if(stylesheet.length>85*1024)throw new Error('O CSS principal ultrapassou 85 KiB: revisar estilos e componentes.');
if(!files.some(x=>/^pdfExtractor-[\w-]+\.js$/.test(x)))throw new Error('Leitor de PDF não está isolado em chunk de importação');
if(!files.some(x=>/^pdf\.worker\.min-[\w-]+\.mjs$/.test(x)))throw new Error('Worker de PDF não está separado');

/** Static release acceptance: manifest, icons, SW versioned precache and Netlify shell. */
import assert from 'node:assert/strict';
import {readFile, stat, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=fileURLToPath(new URL('../dist/',import.meta.url));
const manifest=JSON.parse(await readFile(join(dir,'manifest.webmanifest'),'utf8'));
assert.equal(manifest.display,'standalone');
assert.equal(manifest.start_url,'/');
assert.ok(manifest.icons.some(i=>i.sizes==='192x192'&&i.purpose==='maskable'));
assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
for(const icon of manifest.icons){assert.ok((await stat(join(dir,icon.src.slice(1)))).size>400);}
assert.ok((await stat(join(dir,'apple-touch-icon.png'))).size>400);
const html=await readFile(join(dir,'index.html'),'utf8');
assert.match(html,/rel="manifest"/);
assert.match(html,/apple-touch-icon/);
const sw=await readFile(join(dir,'sw.js'),'utf8');
assert.ok(!sw.includes('__PRECACHE_URLS__'));
assert.ok(!sw.includes('__CACHE_VERSION__'));
assert.match(sw,/SKIP_WAITING/);
assert.match(sw,/request.mode === 'navigate'/);
assert.match(sw,/CACHE_PREFIX/);
assert.ok(!sw.includes('supabase.co'));
const compiled=await readdir(join(dir,'assets'));
for(const filename of compiled.filter(x=>/\.(js|css|mjs)$/.test(x))) assert.ok(sw.includes(`/assets/${filename}`),`Asset não incluído no cache offline: ${filename}`);
console.log(`PWA validada: ${manifest.icons.length} ícones, ${compiled.length} arquivos em assets e worker versionado.`);
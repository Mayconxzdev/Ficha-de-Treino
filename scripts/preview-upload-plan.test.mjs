import test from 'node:test';
import assert from 'node:assert/strict';
import {planPreviewUpload} from './preview-upload-plan.mjs';
test('immutable media and build assets publish before manifest, service worker and HTML',()=>{
 const keys=['site/index.html','site/sw.js','media/demonstracoes/a.webp','site/assets/app-123.js','site/manifest.webmanifest'];
 const phases=planPreviewUpload(keys.map(key=>({key}))).map(phase=>phase.map(item=>item.key));
 assert.deepEqual(phases,[['media/demonstracoes/a.webp','site/assets/app-123.js'],['site/manifest.webmanifest'],['site/sw.js'],['site/index.html']]);
});
test('incomplete builds and duplicate keys fail closed before publication',()=>{
 const keys=['site/index.html','site/sw.js','site/manifest.webmanifest'].map(key=>({key}));
 for(const item of keys)assert.throws(()=>planPreviewUpload(keys.filter(x=>x!==item)),/missing/);
 assert.throws(()=>planPreviewUpload([...keys,keys[0]]),/duplicate/);
});

/** Copy only the pinned, browser-local OCR runtime. No CDN requests at runtime. */
import {mkdir,copyFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=join(root,'node_modules');
const target=join(root,'public','ocr','v7.0.0-por1.0.0-core7.0.0');
for(const [name,version] of [['tesseract.js','7.0.0'],['tesseract.js-core','7.0.0'],['@tesseract.js-data/por','1.0.0']]){
 const data=JSON.parse(await readFile(join(pkg,name,'package.json'),'utf8'));
 if(data.version!==version)throw Error('OCR version changed; update asset version and rerun isolated QA: '+name);
}
await mkdir(target,{recursive:true});
for(const file of ['worker.min.js','worker.min.js.LICENSE.txt'])await copyFile(join(pkg,'tesseract.js','dist',file),join(target,file));
for(const variant of ['lstm','simd-lstm','relaxedsimd-lstm']){
 const file='tesseract-core-'+variant+'.wasm.js';
 await copyFile(join(pkg,'tesseract.js-core',file),join(target,file));
}
await copyFile(join(pkg,'@tesseract.js-data','por','4.0.0_best_int','por.traineddata.gz'),join(target,'por.traineddata.gz'));
await copyFile(join(pkg,'tesseract.js','LICENSE.md'),join(target,'LICENSE-tesseract.txt'));
await copyFile(join(pkg,'tesseract.js-core','LICENSE'),join(target,'LICENSE-core.txt'));
console.log('OCR: local pinned runtime and Portuguese model prepared (loaded only on demand).');

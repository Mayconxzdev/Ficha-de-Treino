// Regression: an unavailable CDN must not show an empty exercise demonstration.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.TF_QA_BASE||'http://127.0.0.1:4179';
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
const context=await browser.newContext({viewport:{width:390,height:844}});
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route(/https:\/\/cdn\.jsdelivr\.net\/gh\/JahelCuadrado\/ExerciseGymGifsDB@v1\.1\.0\/.*\.gif/,async route=>{
 await new Promise(resolve=>setTimeout(resolve,12500));
 await route.abort('timedout').catch(()=>{});
});
try{
 await page.goto(base+'/qa-catalog.html',{waitUntil:'domcontentloaded',timeout:40000});
 await page.waitForFunction(()=>window.__qaCatalog?.rows?.length===2227);
 // Unoptimized GIF: a true CDN call, unlike the 87 locally animated WebP.
 const id='gymgif:biceps/cable-curl';
 const target=await page.evaluate(id=>window.__qaCatalog.rows.findIndex(r=>r.id===id),id);
 assert.ok(target>=0,'Source exercise not found');
 await page.evaluate(i=>window.__qaCatalog.go(i),target);
 await page.locator('#qa-current[data-id="'+id+'"]').waitFor();
 const stage=page.locator('#qa-current [data-testid="visual-stage"]');
 const gif=stage.getByTestId('gym-gif-stage');
 await gif.waitFor();
 assert.equal(await gif.getAttribute('data-playing'),'true');
 const poster=gif.getByTestId('gif-local-poster');
 await poster.waitFor({timeout:5000});
 await poster.evaluate(async img=>img.decode());
 assert.ok(await poster.evaluate(img=>img.naturalWidth>0),'Local poster must decode while GIF is pending');
 assert.equal(await poster.getAttribute('src'),'/demonstracoes/gif-v1/biceps/cable-curl.webp');
 // A missing remote image is transparent by default; the local poster must
 // remain visible even if a browser keeps the failed GIF element at opacity 1.
 assert.ok(await poster.isVisible(),'Exact local poster should remain visible during CDN loading');
 assert.equal(await gif.getByRole('status').count(),1);
 await page.waitForTimeout(9200);
 assert.equal(await stage.getByTestId('no-visual-stage').count(),0,'No blank stage after timeout');
 const visual=stage.locator('img[src*="/demonstracoes/"]').first();
 await visual.waitFor();
 await visual.evaluate(async img=>img.decode());
 assert.ok(await visual.evaluate(img=>img.naturalWidth>0),'Fallback must render usable local imagery');
 assert.deepEqual(errors,[]);
 console.log('CDN timeout regression OK: local matching poster is immediate and no stage turns blank');
}finally{await context.close();await browser.close()}

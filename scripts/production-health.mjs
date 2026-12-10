// Non-destructive synthetic health check for the publicly deployed PWA.
// No authentication, project secrets, real-user API calls or data mutations.
import assert from 'node:assert/strict';

const sites=['https://meutreino.cv','https://treinoficha.netlify.app'];
const media=[
 '/demonstracoes/stages-v1/cardio/burpee-0.webp',
 '/demonstracoes/stages-v1/cardio/burpee-1.webp',
 '/demonstracoes/stages-v1/abs/front-lever-still.webp'
];

async function request(url,{binary=false}={}){
  const response=await fetch(url,{
    method:'GET',redirect:'follow',signal:AbortSignal.timeout(20000),
    headers:{'User-Agent':'MeuTreino-PublicHealth/1.0','Cache-Control':'no-cache'}
  });
  assert.equal(response.status,200,'HTTP '+response.status+' for '+url);
  if(binary)return {response,content:Buffer.from(await response.arrayBuffer())};
  return {response,content:await response.text()};
}

for(const site of sites){
  const {response,content:html}=await request(site+'/');
  assert.match(response.headers.get('content-type')??'',/text\/html/,'HTML content type');
  assert.match(html,/<title>.*Meu Treino.*<\/title>/i,'HTML application title');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff','MIME sniffing protection');
  assert.equal(response.headers.get('x-frame-options'),'DENY','Clickjacking protection');
  const entry=html.match(/\/(?:assets)\/index-[A-Za-z0-9_-]+\.js/)?.[0];
  assert.ok(entry,'Versioned JS asset missing');
  const js=await request(site+entry);
  assert.match(js.response.headers.get('content-type')??'',/javascript|ecmascript/,'JS content type');
  assert.ok(js.content.length>10000,'JS payload suspiciously small');
  const manifest=await request(site+'/manifest.webmanifest');
  const app=JSON.parse(manifest.content);
  assert.match((app.name??'')+' '+(app.short_name??''),/treino/i,'Installable manifest');
  const sw=await request(site+'/sw.js');
  assert.ok(sw.content.length>500,'Service Worker missing');
  for(const file of media){
    const res=await request(site+file,{binary:true});
    assert.match(res.response.headers.get('content-type')??'',/image\/webp/,'Unexpected media MIME: '+file);
    assert.equal(res.content.subarray(0,4).toString('ascii'),'RIFF',file);
    assert.equal(res.content.subarray(8,12).toString('ascii'),'WEBP',file);
    assert.ok(res.content.length>500,'Image empty: '+file);
  }
  console.log('[OK] '+site+' | PWA, assets, 3 exact media files and security headers');
}
console.log('Public release health check passed; no customer records accessed.');

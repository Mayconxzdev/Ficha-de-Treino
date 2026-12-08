// Public, fake-data-only browser release smoke; never use real accounts or production tokens.
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const BASE='http://127.0.0.1:4173';
const ID='00000000-0000-4000-8000-0000000000aa';
const dir='artifacts/qa-browser';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true});
const errors=[];
const logError=err=>errors.push(String(err));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function snapshot(page,name){await page.screenshot({path:`${dir}/${name}.png`,fullPage:false});}
function jwt(){const now=Math.floor(Date.now()/1000);const encode=s=>Buffer.from(JSON.stringify(s)).toString('base64url');return `${encode({alg:'HS256',typ:'JWT'})}.${encode({sub:ID,email:'qa-user@example.test',aud:'authenticated',role:'authenticated',iat:now,exp:now+36000})}.testsignature`}
const user={id:ID,email:'qa-user@example.test',app_metadata:{provider:'google',providers:['google']},user_metadata:{},aud:'authenticated',role:'authenticated',created_at:new Date().toISOString()};
const session={access_token:jwt(),token_type:'bearer',expires_in:36000,expires_at:Math.floor(Date.now()/1000)+36000,refresh_token:'fake-refresh-test-only',user};

try {
  // Visitor: Google entry must show, and default PWA install is discoverable.
  const visitor=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  const intro=await visitor.newPage(); intro.on('pageerror',logError);
  await intro.goto(BASE,{waitUntil:'domcontentloaded'});
  await intro.getByRole('button',{name:'Continuar com Google'}).waitFor({timeout:16000});
  await snapshot(intro,'01-entrada-android');
  assert.ok((await intro.locator('body').evaluate(el=>el.scrollWidth))<=420,'Mobile login overflows screen');

  // Shared link with invalid capability: frontend should show a safe error, never private data.
  await visitor.route('**/functions/v1/training-share',async route=>route.fulfill({status:404,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({error:'Este link expirou ou foi revogado.'})}));
  const share=await visitor.newPage();share.on('pageerror',logError);
  await share.goto(`${BASE}/#share=${'a'.repeat(64)}`,{waitUntil:'domcontentloaded'});
  await share.getByText(/expirou|revogado/i).first().waitFor({timeout:16000});
  await snapshot(share,'02-link-expirado');

  // Isolated FAKE Google user: no real Supabase project data is fetched or written.
  const logged=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await logged.addInitScript(({key,session})=>{localStorage.setItem(key,JSON.stringify(session))},{key:'sb-kdjfabewdldvcrharzzp-auth-token',session});
  await logged.route('**/rest/v1/**',async route=>{
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type'}});return;}
    const method=route.request().method();
    await route.fulfill({status:method==='POST'?201:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:method==='GET'?'null':JSON.stringify({revision:1})});
  });
  await logged.route('**/auth/v1/**',async route=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(user)}));
  const app=await logged.newPage();app.on('pageerror',logError);
  await app.goto(BASE,{waitUntil:'domcontentloaded'});
  await app.getByRole('heading',{name:'Vamos montar seu treino?'}).waitFor({timeout:16000});
  await snapshot(app,'03-onboarding-vazio');
  await app.getByRole('button',{name:/Criar minha ficha/}).click();
  await app.getByRole('heading',{name:/Treino A/}).waitFor({timeout:12000});
  await snapshot(app,'04-treino-em-branco');

  // Create a custom exercise (not a real person; no cloud writes reach production).
  await app.getByRole('button',{name:'Exercício',exact:true}).click();
  await app.getByRole('dialog',{name:/Adicionar/}).waitFor({timeout:10000});
  await app.getByRole('searchbox',{name:/Buscar exercício/}).fill('Movimento fictício de QA');
  await app.getByRole('button',{name:/Criar exercício personalizado com este nome/}).click();
  await app.getByText('Movimento fictício de QA').first().waitFor({timeout:10000});
  await snapshot(app,'05-exercicio-criado');

  // Evolution is an overlay with tabs and a truthful, JSON-only backup label.
  await app.getByRole('button',{name:'Abrir evolução e sincronização'}).click();
  await app.getByRole('dialog',{name:'Evolução e dados do treino'}).waitFor({timeout:10000});
  await app.getByRole('button',{name:/Nuvem e backup/}).click();
  await app.getByRole('button',{name:/Exportar ficha e histórico/}).waitFor({timeout:10000});
  await snapshot(app,'06-evolucao-backup');
  await app.getByRole('button',{name:'Fechar evolução'}).click();
  if(errors.length)throw new Error(`Erros de página: ${errors.slice(0,4).join(' | ')}`);
  console.log('QA OK: login, viewer revogado, onboarding vazio, ficha manual, exercício e backup sem fotos.');
}finally{await browser.close();}
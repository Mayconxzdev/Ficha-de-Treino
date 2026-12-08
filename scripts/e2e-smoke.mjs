// Public, fake-data-only browser release smoke; never use real accounts or production tokens.
import {chromium} from 'playwright';
import {mkdir,readFile} from 'node:fs/promises';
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

  // Record an actual set, finalize it and verify the comparison is attached to that same set.
  const exercise='Movimento fictício de QA';
  const load=()=>app.getByRole('textbox',{name:`${exercise}, 1ª série, carga em kg`});
  const reps=()=>app.getByRole('textbox',{name:`${exercise}, 1ª série, repetições realizadas`});
  await load().fill('42,5');await reps().fill('11');
  await app.getByRole('button',{name:`${exercise}, 1ª série pendente`}).click();
  app.on('dialog',d=>void d.accept());
  await app.getByRole('button',{name:'Finalizar',exact:true}).click();
  await app.getByRole('dialog',{name:'Evolução e dados do treino'}).waitFor({timeout:10000});
  await app.getByRole('button',{name:'Fechar evolução'}).click();
  await app.getByLabel('1ª série anterior: 42,5 kg × 11 reps').waitFor({timeout:10000});
  await snapshot(app,'06-ultima-carga-por-serie');

  // Service worker serves only static shell. Force actual browser offline mode, change a
  // set, await a real IndexedDB transaction, remove the localStorage journal, and reload.
  await app.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),{},{timeout:20000});
  await logged.setOffline(true);
  await load().fill('47,5');await reps().fill('9');
  await app.waitForFunction(async ({id,name})=>{
    const record=await new Promise((resolve,reject)=>{
      const request=indexedDB.open('treinoficha-local-v10',1);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{const db=request.result;const tx=db.transaction('diaries','readonly');const q=tx.objectStore('diaries').get(id);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};
    });
    const ex=record?.diary?.plan?.splits?.flatMap(s=>s.exercises).find(e=>e.name===name);
    const entry=ex&&record.diary.progress[ex.id]?.setEntries?.[0];
    return Boolean(record?.diary?.sessions?.length&&entry?.loadKg==='47.5'&&entry?.actualReps==='9');
  },{id:ID,name:exercise},{timeout:15000});
  await app.evaluate(id=>localStorage.removeItem('ficha_user_'+id+'_ficha_diary_snapshot_v10'),ID);
  await app.reload({waitUntil:'domcontentloaded'});
  await load().waitFor({timeout:15000});
  assert.equal((await load().inputValue()).replace(',','.'),'47.5','Offline IndexedDB recovery lost current load');
  assert.equal(await reps().inputValue(),'9','Offline IndexedDB recovery lost actual reps');
  await app.getByLabel('1ª série anterior: 42,5 kg × 11 reps').waitFor({timeout:10000});
  await snapshot(app,'07-offline-indexeddb-recuperado');
  await logged.setOffline(false);

  // Evolution is an overlay with tabs and truthful, distinct JSON and encrypted backup labels.
  await app.getByRole('button',{name:'Abrir evolução e sincronização'}).click();
  await app.getByRole('dialog',{name:'Evolução e dados do treino'}).waitFor({timeout:10000});
  await app.getByRole('button',{name:/Nuvem e backup/}).click();
  await app.getByRole('button',{name:/Exportar ficha e histórico/}).waitFor({timeout:10000});
  await app.getByText('Backup com fotos (cifrado)',{exact:true}).click();
  await app.getByLabel('Senha exclusiva do arquivo').fill('qa-only-backup-passphrase');
  const downloadPromise=app.waitForEvent('download');
  await app.getByRole('button',{name:'Exportar backup completo'}).click();
  const backup=await downloadPromise;
  assert.match(backup.suggestedFilename(),/\.tfbackup$/);
  const bytes=await readFile(await backup.path());
  assert.equal(bytes.subarray(0,4).toString(),'TFB1','Wrong encrypted backup header');
  assert.equal(bytes.includes(Buffer.from(exercise)),false,'Backup contains plaintext exercise name');
  await snapshot(app,'08-evolucao-backup-cifrado');
  await app.getByRole('button',{name:'Fechar evolução'}).click();
  if(errors.length)throw new Error(`Erros de página: ${errors.slice(0,4).join(' | ')}`);
  console.log('QA OK: login, viewer revogado, onboarding, ficha manual, série finalizada, carga anterior, IndexedDB e reload offline, exportação cifrada.');
}finally{await browser.close();}
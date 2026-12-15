// Public, fake-data-only browser release smoke; never use real accounts or production tokens.
import {chromium} from 'playwright';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const BASE=process.env.TF_QA_BASE??'http://127.0.0.1:4173';
const ID='00000000-0000-4000-8000-0000000000aa';
const dir='artifacts/qa-browser';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
const errors=[];
const logError=err=>errors.push(String(err));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function scannedFixture(page){
  const jpeg=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=1400;canvas.height=800;
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1400,800);
    ctx.fillStyle='black';ctx.font='48px Arial';ctx.fillText('TREINO A - PEITO',80,125);
    ctx.font='42px Arial';ctx.fillText('Supino reto barra 4x10 90s',80,230);
    return canvas.toDataURL('image/jpeg',.95).split(',')[1];
  }),'base64');
  const commands='q\n700 0 0 400 0 0 cm\n/Im0 Do\nQ\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 700 400] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>',
    '<< /Length '+Buffer.byteLength(commands)+' >>\nstream\n'+commands+'endstream',
    Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 1400 /Height 800 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,Buffer.from('\nendstream')])
  ];
  const parts=[Buffer.from('%PDF-1.4\n')],offsets=[0];let offset=parts[0].length;
  for(let i=0;i<objects.length;i++){
    offsets.push(offset);const part=Buffer.concat([Buffer.from((i+1)+' 0 obj\n'),Buffer.isBuffer(objects[i])?objects[i]:Buffer.from(objects[i]),Buffer.from('\nendobj\n')]);
    parts.push(part);offset+=part.length;
  }
  parts.push(Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'));
  return Buffer.concat(parts);
}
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

  let assessmentSubmitted=false;
  await visitor.route('**/functions/v1/training-assessment',async route=>{
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
    const body=route.request().postDataJSON();
    assert.equal(body.token,'c'.repeat(64));
    if(body.action==='submit'){assert.equal(body.profile.adult,'yes');assert.equal(body.profile.screening,'review');assert.ok(body.consent);assessmentSubmitted=true;}
    await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({status:assessmentSubmitted?'submitted':'pending'})});
  });
  const questionnaire=await visitor.newPage();questionnaire.on('pageerror',logError);
  await questionnaire.goto(BASE+'/#assessment='+('c'.repeat(64)),{waitUntil:'domcontentloaded'});
  for(let i=0;i<7;i++)await questionnaire.getByRole('button',{name:'Pular',exact:true}).click();
  await questionnaire.getByRole('button',{name:'Sim',exact:true}).click();
  await questionnaire.getByRole('button',{name:'Continuar',exact:true}).click();
  await questionnaire.getByRole('button',{name:/Sim, preciso de orienta/}).click();
  await questionnaire.getByRole('button',{name:'Revisar respostas'}).click();
  assert.ok(await questionnaire.getByRole('button',{name:/Enviar avalia/}).isDisabled());
  await questionnaire.getByRole('checkbox').check();
  await questionnaire.getByRole('button',{name:/Enviar avalia/}).click();
  await questionnaire.getByRole('heading',{name:/Avaliação enviada/}).waitFor();
  assert.ok(assessmentSubmitted);
  await questionnaire.reload();
  await questionnaire.getByRole('heading',{name:/Avaliação enviada/}).waitFor();
  await snapshot(questionnaire,'02b-avaliacao-enviada');
  await questionnaire.close();

  // Isolated FAKE Google user: no real Supabase project data is fetched or written.
  const logged=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await logged.addInitScript(({key,session})=>{localStorage.setItem(key,JSON.stringify(session))},{key:'sb-kdjfabewdldvcrharzzp-auth-token',session});
  let cloud=null,trainerRecord=null;const writes=[],trainerWrites=[];
  await logged.route('**/rest/v1/**',async route=>{
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type'}});return;}
    const method=route.request().method();
    if(route.request().url().includes('/trainer_plans?')){
      if(method==='GET'){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(trainerRecord?[trainerRecord]:[])});return;}
      const body=route.request().postDataJSON();trainerRecord={...trainerRecord,...body,id:'00000000-0000-4000-8000-0000000000cc',coach_id:ID,updated_at:new Date().toISOString()};trainerWrites.push(structuredClone(trainerRecord));
      await route.fulfill({status:method==='POST'?201:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(trainerRecord)});return;
    }
    if(!route.request().url().includes('/treino_diary')){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'[]'});return;}
    if(method==='GET'){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(cloud)});return;}
    const body=route.request().postDataJSON();
    if(body?.diary){cloud={diary:body.diary,revision:body.revision};writes.push(cloud);}
    await route.fulfill({status:method==='POST'?201:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({revision:cloud?.revision??1})});
  });
  await logged.route('**/auth/v1/**',async route=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(user)}));
  const app=await logged.newPage();app.on('pageerror',logError);
  await app.goto(BASE,{waitUntil:'domcontentloaded'});
  await app.getByRole('heading',{name:'Vamos montar seu treino?'}).waitFor({timeout:16000});
  assert.equal(writes.length,0,'Fresh account must not autosave the maintainer sample workout');
  await snapshot(app,'03-onboarding-vazio');
  await app.getByRole('button',{name:/Criar minha ficha/}).click();
  await app.getByRole('button',{name:/Criar treino guiado/}).click();
  // Real choices: two goals, five days, longer duration, three equipment categories and two focus areas.
  const wizard=app.getByRole('dialog',{name:'Criar ficha'});
  const answer=async(...indices)=>{const items=wizard.locator('[role="group"] button');for(const i of indices)await items.nth(i).click();await wizard.getByRole('button',{name:'Continuar',exact:true}).click();};
  await answer(0,2); // Muscle + cardio
  await answer(2); // Regular gym-goer
  await answer(4); // Five days
  await answer(6); // 120 minutes
  await answer(0); // Gym
  await answer(0,1,3); // Machine, cable and dumbbells
  await answer(1,2); // Back and shoulders
  await answer(2); // Conditioning
  await answer(0); // Adult
  await wizard.locator('[role="group"] button').first().click(); // No reported screening restrictions
  await wizard.getByRole('button',{name:/Ver sugest/}).click();
  await wizard.getByRole('heading',{name:/Sua sugest/}).waitFor();
  assert.ok(await wizard.getByRole('button',{name:'Usar e ajustar ficha'}).isDisabled());
  assert.ok(await wizard.locator('details').count()>=5);
  await wizard.getByRole('checkbox').check();
  assert.ok(await wizard.getByRole('button',{name:'Usar e ajustar ficha'}).isEnabled());
  await snapshot(app,'03b-sugestao-guiada');
  await wizard.getByRole('button',{name:'Usar e ajustar ficha'}).click();
  await app.getByRole('dialog',{name:'Criar ficha'}).waitFor({state:'hidden'});
  await app.getByRole('heading',{name:/Treino A/}).waitFor({timeout:12000});
  await app.waitForFunction(id=>{
    const row=JSON.parse(localStorage.getItem('ficha_user_'+id+'_ficha_diary_snapshot_v10')||'null');
    return row?.diary?.plan?.splits?.length===5&&row.diary.plan.splits.every(s=>s.exercises.length>=2);
  },ID);
  await snapshot(app,'03c-ficha-guiada-gravada');
  await app.reload({waitUntil:'domcontentloaded'});
  await app.getByRole('heading',{name:/Treino A/}).waitFor({timeout:12000});
  await app.getByText('Mais',{exact:true}).first().click();
  await app.getByRole('button',{name:'Criar nova ficha'}).click();
  app.once('dialog',d=>void d.dismiss());
  await app.getByRole('button',{name:/Criar manualmente/}).click();
  await app.getByRole('dialog',{name:'Criar ficha'}).waitFor();
  app.once('dialog',d=>void d.accept());
  await app.getByRole('button',{name:/Criar manualmente/}).click();
  await app.getByRole('heading',{name:/Treino A/}).waitFor({timeout:12000});
  await snapshot(app,'04-treino-em-branco');

  // Create a custom exercise via select -> configure -> confirm (not a real person; no cloud writes reach production).
  await app.getByRole('button',{name:'Exercício',exact:true}).click();
  const addModal=app.getByRole('dialog',{name:/Adicionar/});
  await addModal.waitFor({timeout:10000});
  await addModal.getByRole('combobox',{name:/Buscar exercício/}).fill('Movimento fictício de QA');
  await addModal.getByRole('button',{name:/Criar exercício personalizado/}).click();
  assert.equal(await app.locator('[data-testid="exercise-list"]').count(),0,'Draft creation must not persist before confirming');
  await addModal.getByRole('button',{name:'Adicionar exercício',exact:true}).click();
  await app.getByText('Movimento fictício de QA').first().waitFor({timeout:10000});
  await snapshot(app,'05-exercicio-criado');
  await app.setViewportSize({width:320,height:700});
  assert.ok((await app.locator('body').evaluate(el=>el.scrollWidth))<=322,'Workout overflows narrow mobile screen');
  await snapshot(app,'05b-mobile-320');
  await app.setViewportSize({width:390,height:844});

  // Record set 1 (automatically persists partial session to history), complete remaining sets, then start next session cleanly.
  const exercise='Movimento fictício de QA';
  const load=()=>app.getByRole('textbox',{name:`${exercise}, 1ª série, carga em kg`});
  const reps=()=>app.getByRole('textbox',{name:`${exercise}, 1ª série, repetições realizadas`});
  await load().fill('42,5');await reps().fill('11');
  await app.getByRole('button',{name:`${exercise}, 1ª série pendente`}).click();
  await app.getByRole('button',{name:`${exercise}, 2ª série pendente`}).click();
  await app.getByRole('button',{name:`${exercise}, 3ª série pendente`}).click();
  await app.getByText('Treino concluído').waitFor({timeout:10000});
  app.on('dialog',d=>void d.accept(d.type()==='prompt'?'Aluno QA personal':undefined));
  await app.getByRole('button',{name:'Nova sessão',exact:true}).click();
  await app.getByLabel('1ª série anterior: 42,5 kg · 11 reps').waitFor({timeout:10000});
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
  await app.getByLabel('1ª série anterior: 42,5 kg · 11 reps').waitFor({timeout:10000});
  await snapshot(app,'07-offline-indexeddb-recuperado');
  await logged.setOffline(false);

  // Personal area Eu uses stacked list navigation: inspect Minha evolução then export encrypted backup under Backup e sincronização.
  await app.getByRole('button',{name:'Abrir área pessoal Eu'}).click();
  await app.getByRole('dialog',{name:'Área pessoal Eu'}).waitFor({timeout:10000});
  await app.getByRole('button',{name:/Minha evolução/}).click();
  await app.getByText('Concluído',{exact:true}).first().waitFor({timeout:10000});
  await app.getByRole('button',{name:'Voltar para Eu',exact:true}).click();
  await app.getByRole('button',{name:/Backup e sincronização/}).click();
  await app.getByRole('button',{name:/Exportar ficha e histórico/}).waitFor({timeout:10000});
  await app.getByText('Backup com fotos (cifrado)',{exact:true}).click();
  await app.getByLabel('Senha exclusiva do arquivo').fill('qa-only-backup-passphrase');
  await app.getByLabel('Confirmar senha para exportação').fill('qa-only-backup-passphrase');
  const downloadPromise=app.waitForEvent('download');
  await app.getByRole('button',{name:'Exportar backup completo'}).click();
  const backup=await downloadPromise;
  assert.match(backup.suggestedFilename(),/\.tfbackup$/);
  const bytes=await readFile(await backup.path());
  assert.equal(bytes.subarray(0,4).toString(),'TFB1','Wrong encrypted backup header');
  assert.equal(bytes.includes(Buffer.from(exercise)),false,'Backup contains plaintext exercise name');
  await snapshot(app,'08-evolucao-backup-cifrado');
  await app.getByRole('button',{name:'Fechar área pessoal'}).click();
  // Real local OCR of a generated raster-only PDF. No source text layer.
  const outsideOcr=[];
  const track=req=>{if(/tesseract|tessdata|traineddata|\/ocr\//i.test(req.url())&&!req.url().startsWith(BASE))outsideOcr.push(req.url());};
  app.on('request',track);
  app.on('console',msg=>{if(msg.type()==='warning'||msg.type()==='error')console.log('QA browser:',msg.text().slice(0,300));});
  app.on('requestfailed',req=>{if(/\/ocr\//.test(req.url()))console.log('OCR request failed:',req.url(),req.failure());});
  await app.getByRole('button',{name:'Importar ficha',exact:true}).click();
  await app.locator('#pdf-upload-input').setInputFiles({name:'ficha-escaneada-qa.pdf',mimeType:'application/pdf',buffer:await scannedFixture(app)});
  await app.getByText(/parece escaneado/i).waitFor({timeout:20000});
  await app.getByRole('button',{name:'Reconhecer texto de PDF escaneado'}).click();
  try {
    await app.getByText(/Texto reconhecido\. Revise/).waitFor({timeout:120000});
  } catch (e) {
    await snapshot(app,'09-ocr-falha');
    console.error('OCR status:',(await app.locator('body').innerText()).slice(-1800));
    throw e;
  }
  assert.match(await app.locator('#workout-text-input').inputValue(),/supino reto barra/i);
  assert.equal(outsideOcr.length,0,'OCR requested an external service');
  await snapshot(app,'09-ocr-pdf-escaneado');
  await app.getByRole('button',{name:'Fechar janela de importação'}).click();
  app.off('request',track);

  // Accept a trainer offer while local journal contains a more recent unfinished workout.
  const local=await app.evaluate(id=>JSON.parse(localStorage.getItem('ficha_user_'+id+'_ficha_diary_snapshot_v10')).diary,ID);
  const offered=structuredClone(local.plan);
  offered.planTitle='Ficha QA personal';offered.studentName='Aluno QA';
  offered.splits[0].title='Treino recebido';
  offered.splits[0].exercises[0].name='Exercício do personal QA';
  offered.splits[0].exercises.push(
    {id:'qa-stages',name:'Etapas combinadas QA',sets:1,reps:'',restSeconds:0,phase:'warmup',prescription:{fields:[],stages:[{id:'traction',name:'Tração QA',purpose:'work',fields:[{id:'power'}],endCondition:{type:'manual'}},{id:'pause',name:'Recuperar QA',purpose:'recovery',endCondition:{type:'time',seconds:10}}]}},
    {id:'qa-composable',name:'Transporte e potência QA',sets:2,reps:'',restSeconds:0,phase:'workout',prescription:{fields:[{id:'power',goal:{min:'180',max:'220'}},{id:'custom-force'}],customFields:[{id:'custom-force',label:'Força de tração',unit:'N',kind:'decimal',aggregate:'max',direction:'higher'}],targets:[{}, {fields:[{id:'distanceM'}]}]}},
    {id:'qa-hiit',name:'Corrida HIIT QA',sets:4,reps:'1 min',restSeconds:180,equipment:'Esteira',trainingMethod:'interval',phase:'workout'},
    {id:'qa-tabata',name:'Abdominal remador QA',sets:8,reps:'20s',restSeconds:10,equipment:'Peso corporal',trainingMethod:'interval',prescription:{protocol:'tabata'},phase:'workout'},
    {id:'qa-pyramid',name:'Desenvolvimento QA',sets:3,reps:'12-10-8',restSeconds:120,equipment:'Máquina',trainingMethod:'pyramid_up',prescription:{targets:[{load:'15 kg'},{load:'20 kg'},{load:'25 kg'}]},phase:'workout'}
  );
  await logged.route('**/functions/v1/training-offer',async route=>{
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'};
    if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({plan:offered,restricted:true,expiresAt:new Date(Date.now()+86400000).toISOString()})});
  });
  await app.goto(BASE+'/#offer='+('b'.repeat(64)),{waitUntil:'domcontentloaded'});
  await app.getByRole('button',{name:'Usar esta ficha na minha conta'}).waitFor({timeout:20000});
  await snapshot(app,'10-convite-personal');
  await app.getByRole('button',{name:'Usar esta ficha na minha conta'}).click();
  await app.waitForURL(url=>url.hash==='',{timeout:20000});
  await app.getByRole('button',{name:'Abrir área pessoal Eu'}).waitFor({timeout:20000});
  await app.getByText('Exercício do personal QA').first().waitFor({timeout:20000});
  const accepted=writes.findLast(row=>row.diary.plan.planTitle==='Ficha QA personal');
  assert.ok(accepted,'No cloud acceptance write');
  assert.ok(accepted.diary.sessions.length>=1,'Acceptance lost existing session');
  assert.ok(accepted.diary.archivedPlans.some(a=>a.plan.splits.flatMap(s=>s.exercises).some(e=>e.name===exercise)),'Acceptance lost old routine');
  const journal=await app.evaluate(id=>JSON.parse(localStorage.getItem('ficha_user_'+id+'_ficha_diary_snapshot_v10')).diary,ID);
  assert.equal(journal.plan.planTitle,'Ficha QA personal');
  assert.ok(journal.sessions.length>=1,'Local journal lost completed workouts');
  await snapshot(app,'11-ficha-personal-adotada');
  // Protocol-specific forms from the accepted coach plan.
  const card=name=>app.locator('article').filter({has:app.getByRole('heading',{name,exact:true})});
  const hiit=card('Corrida HIIT QA'),tabata=card('Abdominal remador QA'),pyramid=card('Desenvolvimento QA');
  await hiit.getByText('13 min total').waitFor();
  assert.equal(await hiit.getByRole('textbox',{name:/tempo em segundos/}).count(),0);
  assert.equal(await hiit.getByRole('textbox',{name:/velocidade em km\/h/}).count(),0);
  assert.equal(await hiit.getByRole('textbox',{name:/distância em km/}).count(),0);
  assert.equal(await hiit.getByRole('button',{name:/tiro \d+ pendente/}).count(),4);
  await hiit.getByRole('button',{name:'Iniciar HIIT'}).click();
  await hiit.getByText(/Tiro 1 de 4 · Esforço/).waitFor();
  await hiit.getByRole('button',{name:'Pausar'}).click();
  await hiit.getByRole('button',{name:'Reiniciar cronômetro de intervalos'}).click();
  await hiit.getByRole('button',{name:/Registrar métricas opcionais/}).click();
  assert.equal(await hiit.getByRole('textbox',{name:/tempo em segundos/}).count(),4);
  await hiit.getByRole('textbox',{name:/1ª série, tempo em segundos/}).fill('55');
  await hiit.getByRole('textbox',{name:/1ª série, velocidade em km\/h/}).fill('9,5');
  await hiit.getByRole('textbox',{name:/1ª série, distância em km/}).fill('0,14');
  await hiit.getByRole('button',{name:/1ª série pendente/}).click();
  await tabata.getByText('4 min total').waitFor();
  assert.equal(await tabata.getByRole('button',{name:/rodada \d+ pendente/}).count(),8);
  assert.equal(await tabata.getByRole('textbox',{name:/carga em kg/}).count(),0);
  assert.equal(await pyramid.getByRole('textbox',{name:/carga em kg/}).count(),3);
  await pyramid.getByText('Alvo: 20 kg',{exact:true}).waitFor();
  assert.equal(await pyramid.getByRole('textbox',{name:/2ª série, carga em kg/}).inputValue(),'');
  const composed=card('Transporte e potência QA');
  await composed.getByRole('textbox',{name:/1ª série, Potência/}).fill('200');
  await composed.getByRole('textbox',{name:/1ª série, Força de tração/}).fill('12,5');
  await composed.getByRole('textbox',{name:/2ª série, Distância/}).fill('400');
  assert.equal(await composed.getByRole('textbox',{name:/2ª série, Potência/}).count(),0);
  assert.equal(await composed.getByRole('textbox',{name:/carga em kg/}).count(),0);
  await composed.getByRole('button',{name:/1ª série pendente/}).click();
  await composed.getByText('Dentro da meta',{exact:true}).waitFor();
  const stagesCard=card('Etapas combinadas QA');
  await stagesCard.getByRole('textbox',{name:'Tração QA, Potência (W)'}).fill('180');
  await stagesCard.getByRole('button',{name:'Tração QA pendente'}).click();
  await stagesCard.getByRole('button',{name:'Recuperar QA pendente'}).click();
  await stagesCard.getByRole('button',{name:'Tração QA concluída'}).waitFor();
  await stagesCard.getByRole('button',{name:'Recuperar QA concluída'}).waitFor();
  assert.equal(await stagesCard.getByRole('textbox',{name:'Tração QA, Potência (W)'}).inputValue(),'180');
  await app.setViewportSize({width:320,height:700});
  await composed.scrollIntoViewIfNeeded();await snapshot(app,'17-composable-mobile');
  assert.ok((await app.locator('body').evaluate(el=>el.scrollWidth))<=322,'Protocols overflow narrow mobile');
  await hiit.scrollIntoViewIfNeeded();await snapshot(app,'13-hiit-mobile');
  await tabata.scrollIntoViewIfNeeded();await snapshot(app,'14-tabata-mobile');
  await pyramid.scrollIntoViewIfNeeded();await snapshot(app,'15-piramide-mobile');

  // Real browser coach editor, with isolated in-memory REST responses.
  await app.getByRole('button',{name:'Espaço do personal'}).click();
  const workspace=app.getByRole('dialog',{name:'Espaço do personal'});
  await workspace.getByRole('button',{name:'Nova ficha / aluno'}).click();
  await workspace.getByLabel('Nome do aluno').fill('Aluno QA personal');
  await workspace.getByRole('button',{name:'Criar',exact:true}).click();
  try {await workspace.getByText('Ficha de Aluno QA personal',{exact:true}).waitFor({timeout:10000});} catch(e){console.error('Personal QA:',(await workspace.innerText()).slice(0,1800));await snapshot(app,'personal-qa-falha');throw e;}
  await workspace.getByRole('button',{name:'Adicionar exercício',exact:true}).click();
  const add=app.getByRole('dialog',{name:/Adicionar ao/});
  await add.getByRole('combobox',{name:/Buscar exercício/}).fill('Abdominal QA personalizado');
  await add.getByRole('button',{name:/Criar exercício personalizado/}).click();
  await add.getByRole('button',{name:/Técnica, variáveis e etapas/}).click();
  await add.getByLabel('Método de treino').selectOption('tabata');
  await add.getByLabel('Execução (s)').fill('25');
  await add.getByLabel('Recuperação (s)').fill('15');
  await add.getByRole('button',{name:'Adicionar exercício',exact:true}).click();
  await workspace.getByText('1. Abdominal QA personalizado',{exact:true}).waitFor();
  await workspace.getByRole('button',{name:'Editar exercício'}).click();
  const editor=app.getByRole('dialog',{name:'Editar Abdominal QA personalizado'});
  assert.equal(await editor.getByLabel('Método de treino').inputValue(),'tabata');
  assert.equal(await editor.getByLabel('Execução (s)').inputValue(),'25');
  assert.equal(await editor.getByLabel('Recuperação (s)').inputValue(),'15');
  await editor.getByRole('button',{name:/Personalizar alvos de cada rodada/}).click();
  await editor.getByLabel('Tempo alvo (s)',{exact:true}).first().fill('30');
  await editor.getByRole('button',{name:'Configurar variáveis'}).click();
  await editor.getByLabel('Modo de registro').selectOption('custom');
  await editor.getByLabel('Adicionar variável do exercício').selectOption('heartRate');
  await editor.getByRole('button',{name:'Criar variável própria'}).click();
  await editor.getByLabel('Nome da variável').fill('Tensão do elástico');
  await editor.getByLabel('Unidade',{exact:true}).fill('N');
  await editor.getByRole('button',{name:'Criar e adicionar'}).click();
  await editor.getByRole('button',{name:'Recolher',exact:true}).click();
  await snapshot(app,'16-personal-editor');
  // Simulate the real hosting badge in local CI; do not replace the production iframe.
  await app.evaluate(()=>{if(!document.querySelector('#nl-badge-frame')){const f=document.createElement('iframe');f.id='nl-badge-frame';f.title='Hosting badge fixture';f.style.cssText='position:fixed;right:0;bottom:0;width:197px;height:64px;z-index:2147483645;border:0';document.body.append(f);}});
  await editor.getByRole('button',{name:'Salvar alteração'}).click();
  await workspace.getByText('Salva na nuvem',{exact:true}).waitFor({timeout:15000});
  const coach=trainerWrites.at(-1).plan.splits[0].exercises[0];
  assert.equal(coach.prescription.protocol,'tabata');assert.equal(coach.prescription.workSeconds,25);assert.equal(coach.prescription.targets[0].durationSeconds,30);assert.ok(coach.prescription.fields.some(f=>f.id==='heartRate'));assert.ok(coach.prescription.customFields.some(f=>f.label==='Tensão do elástico'&&f.unit==='N'));

  // Test professional A4 PDF download from TrainerWorkspace
  await workspace.getByRole('button',{name:'Baixar PDF'}).click();
  const pdfModal=app.getByRole('dialog',{name:'Exportar ficha em PDF'});
  await pdfModal.waitFor({timeout:10000});
  const pdfDownloadPromise=app.waitForEvent('download');
  await pdfModal.getByRole('button',{name:'Baixar PDF'}).click();
  const pdfDownload=await pdfDownloadPromise;
  assert.match(pdfDownload.suggestedFilename(),/^meu-treino-.*\.pdf$/);
  const pdfBytes=await readFile(await pdfDownload.path());
  assert.equal(pdfBytes.subarray(0,5).toString(),'%PDF-');
  await pdfModal.getByRole('button',{name:'Fechar',exact:true}).click();

  await workspace.getByRole('button',{name:'Minha ficha',exact:true}).click();
  await app.setViewportSize({width:768,height:1024});
  await delay(300);
  assert.ok((await app.locator('body').evaluate(el=>el.scrollWidth))<=770,'Tablet 768 overflows');
  await snapshot(app,'18-tablet-768');

  await app.setViewportSize({width:1440,height:900});
  await delay(300);
  assert.ok((await app.locator('body').evaluate(el=>el.scrollWidth))<=1442,'Desktop 1440 overflows');
  await snapshot(app,'12-desktop');

  await app.getByRole('button',{name:/Ativar modo escuro/}).click();
  await delay(200);
  await snapshot(app,'19-desktop-dark');

  // Audit every personal-area menu and exact movement media in actual browser UI.
  await app.getByRole('button',{name:'Abrir área pessoal Eu'}).click();
  const eu=app.getByRole('dialog',{name:'Área pessoal Eu'});
  for(const [i,name] of ['Medidas e fotos','Minha ficha','Instalar aplicativo','Preferências'].entries()){
    await eu.getByRole('button',{name:new RegExp(name)}).click();
    await eu.getByRole('button',{name:'Voltar para Eu'}).waitFor();
    await snapshot(app,'20-eu-'+i);
    await eu.getByRole('button',{name:'Voltar para Eu'}).click();
  }
  await eu.getByRole('button',{name:'Fechar área pessoal'}).click();
  // Optional inputs remain collapsible even after a value was entered.
  await hiit.getByRole('button',{name:'Ocultar métricas opcionais'}).click();
  assert.equal(await hiit.getByRole('textbox',{name:/distância em km/}).count(),0);
  await hiit.getByRole('button',{name:/Registrar métricas opcionais/}).click();
  assert.equal(await hiit.getByRole('textbox',{name:/1ª série, distância em km/}).inputValue(),'0.14');
  async function addCatalog(query,id){
    await app.getByRole('button',{name:'Exercício',exact:true}).click();
    const dialog=app.getByRole('dialog',{name:/Adicionar ao/});
    await dialog.getByRole('combobox',{name:/Buscar exercício/}).fill(query);
    await dialog.locator('[id="picker-opt-'+id+'"]').click();
    await dialog.getByRole('button',{name:'Adicionar exercício',exact:true}).click();
  }
  await addCatalog('desenvolvimento máquina','desenvolvimento-maquina');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Desenvolvimento.*máquina/i}).last().click();
  let stage=app.getByTestId('visual-stage').last();
  const activeGif=stage.getByTestId('gym-gif-stage').locator('img[alt^="Demonstração de "]');
  await activeGif.waitFor({timeout:25000});
  assert.match(await activeGif.getAttribute('src'),/lever-shoulder-press-v-2\.(?:gif|webp)$/);
  assert.equal(await stage.getByTestId('gym-gif-stage').getAttribute('data-playing'),'true');
  await stage.getByRole('button',{name:'Passo a passo',exact:true}).click();
  await stage.getByTestId('photo-stage').waitFor();
  await app.waitForFunction(()=>Array.from(document.querySelectorAll('[data-testid="photo-stage"] img')).every(i=>i.complete&&i.naturalWidth>0),{},{timeout:60000});
  await snapshot(app,'21-fotos-exatas-desktop');
  await app.waitForFunction(async()=>{const cache=await caches.open('treinoficha-public-media-v1');const urls=[...document.querySelectorAll('[data-testid="photo-stage"] img')].map(i=>i.src);return urls.length>0&&(await Promise.all(urls.map(u=>cache.match(u)))).every(Boolean)},{},{timeout:30000});
  await logged.setOffline(true);
  try{
    await app.reload({waitUntil:'domcontentloaded'});
    await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Desenvolvimento.*máquina/i}).last().click({timeout:20000});
    stage=app.getByTestId('visual-stage').last();
    await stage.locator('[data-testid="gym-gif-stage"][data-ready="true"]').waitFor({timeout:20000});
    await stage.getByRole('button',{name:'Passo a passo',exact:true}).click();
    await stage.getByTestId('photo-stage').locator('img').first().waitFor({timeout:20000});
    await app.waitForFunction(()=>[...document.querySelectorAll('[data-testid="photo-stage"] img')].every(i=>i.complete&&i.naturalWidth>0),{},{timeout:20000});
    await snapshot(app,'21b-fotos-apos-reload-offline');
  }finally{await logged.setOffline(false);}
  await addCatalog('burpee','burpee');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Burpee/i}).last().click();
  stage=app.getByTestId('visual-stage').last();
  // Local frames replace expensive on-device GIF decoding when the source is known.
  await stage.getByRole('button',{name:'Quadros ilustrados',exact:true}).click();
  const burpeePair=stage.getByTestId('photo-stage');
  await burpeePair.waitFor({timeout:30000});
  assert.equal(await burpeePair.getAttribute('data-total-frames'),'2');
  const burpeeFrames=await burpeePair.locator('img').evaluateAll(nodes=>nodes.map(img=>img.getAttribute('src')));
  assert.deepEqual(burpeeFrames,[
    '/demonstracoes/stages-v1/cardio/burpee-0.webp',
    '/demonstracoes/stages-v1/cardio/burpee-1.webp'
  ]);
  await app.waitForFunction(()=>[...document.querySelectorAll('[data-testid="photo-stage"] img')].every(img=>img.complete&&img.naturalWidth>0),{},{timeout:30000});
  await stage.getByRole('group',{name:'Etapas da demonstração'}).getByRole('button').nth(1).click();
  assert.equal(await burpeePair.getAttribute('data-frame'),'1');
  await snapshot(app,'22-posicoes-ilustradas-desktop');
  await app.setViewportSize({width:390,height:844});
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Burpee/i}).last().click();
  await app.getByRole('button',{name:'Fechar detalhes do exercício'}).waitFor();
  await app.getByTestId('gym-gif-stage').last().locator('img[alt^="Demonstração de "]').waitFor({timeout:25000});
  await app.waitForFunction(()=>Array.from(document.querySelectorAll('[data-testid="gym-gif-stage"] img')).some(i=>i.complete&&i.naturalWidth>0),{},{timeout:25000});
  await snapshot(app,'23-demonstracao-mobile');
  await app.getByRole('button',{name:'Fechar detalhes do exercício'}).click();
  assert.ok((await app.locator('body').evaluate(el=>el.scrollWidth))<=392);
  // Exact neutral-grip H-bar external demonstration; never substitute.
  await addCatalog('Rosca Scott barra H','rosca-scott-barra-h');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Rosca Scott.*barra H/i}).last().click();
  const scott=app.getByTestId('visual-stage').last();
  const scottFrames=scott.getByTestId('photo-stage');
  await scottFrames.waitFor();
  assert.equal(await scottFrames.getAttribute('data-total-frames'),'2');
  assert.deepEqual(await scottFrames.locator('img').evaluateAll(nodes=>nodes.map(img=>img.getAttribute('src'))),[
    '/demonstracoes/manual-v1/rosca-scott-barra-h-0.svg',
    '/demonstracoes/manual-v1/rosca-scott-barra-h-1.svg'
  ]);
  await app.waitForFunction(()=>[...document.querySelectorAll('[data-testid="photo-stage"] img')].every(img=>img.complete&&img.naturalWidth>0),{},{timeout:15000});
  await scott.getByRole('link',{name:'Ver execução real com barra H'}).waitFor();
  await snapshot(app,'24-scott-h-exato');
  await app.getByRole('button',{name:'Fechar detalhes do exercício'}).click();
  // Correct three position shoulder mobility with a real dowel, not a cable or dumbbell.
  await addCatalog('Mobilidade de ombro com bastão','mobilidade-ombro-bastao');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de Mobilidade de ombro com bastão/i}).last().click();
  const dowel=app.getByTestId('visual-stage').last();
  await dowel.getByTestId('photo-stage').waitFor();
  assert.equal(await dowel.getByTestId('photo-stage').getAttribute('data-total-frames'),'3');
  assert.deepEqual(await dowel.getByTestId('photo-stage').locator('img').evaluateAll(nodes=>nodes.map(img=>img.getAttribute('src'))),[
    '/demonstracoes/manual-v1/mobilidade-ombro-bastao-0.svg',
    '/demonstracoes/manual-v1/mobilidade-ombro-bastao-1.svg',
    '/demonstracoes/manual-v1/mobilidade-ombro-bastao-2.svg'
  ]);
  await app.getByRole('button',{name:'Fechar detalhes do exercício'}).click();
  // New GIF/photo crosswalk and local poster, available independent of remote GIF requests.
  await addCatalog('Barbell Drag Curl','gymgif:biceps/barbell-drag-curl');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execução de .*rosca/i}).last().click();
  const newPair=app.getByTestId('visual-stage').last();
  await newPair.getByRole('button',{name:'Passo a passo',exact:true}).click();
  await newPair.getByTestId('photo-stage').locator('img').first().waitFor();
  assert.match(await newPair.getByTestId('photo-stage').locator('img').first().getAttribute('src'),/Drag_Curl\/0\.webp$/);
  await app.getByRole('button',{name:'Fechar detalhes do exercício'}).click();
  // V18: real browser must display two SAME-exercise local positions, not photos from a surrogate.
  await addCatalog('Cable Curl','gymgif:biceps/cable-curl');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execu/i}).last().click();
  const illustrated=app.getByTestId('visual-stage').last();
  await illustrated.getByRole('group').first().getByRole('button').nth(1).click();
  const two=illustrated.getByTestId('photo-stage');
  await two.waitFor({timeout:10000});
  assert.equal(await two.getAttribute('data-total-frames'),'2');
  const sources=await two.locator('img').evaluateAll(items=>items.map(x=>x.getAttribute('src')));
  assert.deepEqual(sources,[
    '/demonstracoes/stages-v1/biceps/cable-curl-0.webp',
    '/demonstracoes/stages-v1/biceps/cable-curl-1.webp'
  ]);
  for(const src of sources){
    const res=await app.request.get(BASE+src);
    assert.equal(res.status(),200,src);
    assert.match(res.headers()['content-type']??'',/image\/webp/,src);
  }
  // Stage images must remain legible after a true network cut and reload.
  await app.waitForFunction(async()=>{
    const images=[...document.querySelectorAll('[data-testid="photo-stage"] img')];
    if(images.length!==2||images.some(img=>!img.complete||img.naturalWidth===0))return false;
    const media=await caches.open('treinoficha-public-media-v1');
    return (await Promise.all(images.map(img=>media.match(img.src)))).every(Boolean);
  },{},{timeout:30000});
  await logged.setOffline(true);
  try{
    await app.reload({waitUntil:'domcontentloaded'});
    await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execu/i}).last().click();
    const offlineStage=app.getByTestId('visual-stage').last();
    await offlineStage.getByRole('button',{name:'Quadros ilustrados'}).click();
    await offlineStage.getByTestId('photo-stage').waitFor();
    await app.waitForFunction(()=>[...document.querySelectorAll('[data-testid="photo-stage"] img')].every(img=>img.complete&&img.naturalWidth>0),{},{timeout:20000});
    assert.equal(await offlineStage.getByTestId('photo-stage').getAttribute('data-total-frames'),'2');
  }finally{await logged.setOffline(false)}
  await snapshot(app,'25-v18-two-illustrated-poses');
  await app.getByRole('button',{name:/Fechar detalhes do exerc/i}).click();

  // V18: a low-motion hold has ONE high-resolution frame, not two invented poses.
  await addCatalog('Front Lever','gymgif:abs/front-lever');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execu/i}).last().click();
  const held=app.getByTestId('visual-stage').last();
  await held.getByRole('group').first().getByRole('button').nth(1).click();
  const still=held.getByTestId('photo-stage');
  await still.waitFor({timeout:10000});
  assert.equal(await still.getAttribute('data-total-frames'),'1');
  assert.match(await still.locator('img').first().getAttribute('src'),/\/stages-v1\/abs\/front-lever-still\.webp$/);
  assert.equal((await app.request.get(BASE+'/demonstracoes/stages-v1/abs/front-lever-still.webp')).status(),200);
  await snapshot(app,'26-v18-static-still');
  await app.getByRole('button',{name:/Fechar detalhes do exerc/i}).click();

  // A dynamic movement with insufficient distinct source frames is NOT an isometric hold.
  await addCatalog('Skin the Cat','gymgif:upper-back/skin-the-cat');
  await app.getByRole('button',{name:/(?:Abrir|Ver —|Em foco —) execu/i}).last().click();
  const dynamicStill=app.getByTestId('visual-stage').last();
  await dynamicStill.getByRole('group').first().getByRole('button').nth(1).click();
  const oneFrame=dynamicStill.getByTestId('photo-stage');
  await oneFrame.waitFor({timeout:10000});
  assert.equal(await oneFrame.getAttribute('data-total-frames'),'1');
  await dynamicStill.getByText('Uma posição ilustrada',{exact:true}).waitFor();
  await dynamicStill.getByText(/fonte original oferece apenas uma posição nítida/i).waitFor();
  assert.equal((await app.request.get(BASE+'/demonstracoes/stages-v1/upper-back/skin-the-cat-still.webp')).status(),200);
  await app.getByRole('button',{name:/Fechar detalhes do exerc/i}).click();

  const poster=await app.request.get(BASE+'/demonstracoes/gif-v1/cardio/burpee.webp');
  assert.equal(poster.status(),200);
  assert.match(poster.headers()['content-type']??'',/image\/webp/);
  console.log('QA ampliado: menu Eu, campos opcionais, GIF exato, foto, posições, Scott H, fotos adicionais e poster local.');
  if(errors.length)throw new Error(`Erros de página: ${errors.slice(0,4).join(' | ')}`);
  console.log('QA OK: login, viewer revogado, onboarding, ficha manual, série finalizada, carga anterior, IndexedDB e reload offline, exportação cifrada, OCR local, convite preservando histórico, HIIT simplificado, Tabata, pirâmide, edição de técnica, PDF A4 e responsividade claro/escuro.');
}finally{await browser.close();}

// Isolated browser QA. Uses synthetic identity and REST stubs; never touches a real diary.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const BASE=process.env.TF_QA_BASE??'http://127.0.0.1:4173';
const ID='00000000-0000-4000-8000-0000000000db';
const tokenPart=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const stamp=Math.floor(Date.now()/1000);
const jwt=[tokenPart({alg:'HS256',typ:'JWT'}),tokenPart({sub:ID,aud:'authenticated',role:'authenticated',email:'qa-cycle@example.test',iat:stamp,exp:stamp+36000}),'qa-only-signature'].join('.');
const user={id:ID,aud:'authenticated',role:'authenticated',email:'qa-cycle@example.test',app_metadata:{provider:'google',providers:['google']},user_metadata:{},created_at:new Date().toISOString()};
const session={access_token:jwt,refresh_token:'qa-dummy',token_type:'bearer',expires_in:36000,expires_at:stamp+36000,user};
const plan={id:'plan-legacy-user',studentName:'Aluno QA',planTitle:'Minha ficha real',source:'custom',goal:'Hipertrofia',cycle:'Ciclo atual',updatedAt:'2026-12-01T12:00:00Z',splits:[{id:'split-qa',code:'Treino A',title:'Peito e costas',focus:'Superior',exercises:[{id:'ex-qa',templateId:'supino-reto-barra',name:'Supino reto com barra',equipment:'Barra',sets:3,reps:'8-12',restSeconds:90,weightKg:''}]}]};
const logged={exerciseId:'ex-qa',templateId:'supino-reto-barra',name:'Supino reto com barra',equipment:'Barra',setsPlanned:3,setsCompleted:2,completedSets:[true,true,false],reps:'8-12',weightKg:'42',setEntries:[{completed:true,loadKg:'40',actualReps:'10'},{completed:true,loadKg:'42',actualReps:'9'},{completed:false,loadKg:'',actualReps:''}]};
const document={schemaVersion:3,plan,progress:{},sessions:[{id:'session-qa',date:'2026-12-01',finishedAt:'2026-12-01T20:00:00Z',planId:plan.id,splitId:'split-qa',splitLabel:'Treino A · Peito e costas',exercises:[logged],completedSets:2,totalSets:3}],measurements:[{id:'measure-qa',date:'2026-12-02',weightKg:68,waistCm:80,photoPaths:[ID+'/qa-before.jpg',ID+'/qa-before-side.jpg']},{id:'measure-qa-new',date:'2026-12-08',weightKg:67,waistCm:78,photoPaths:[ID+'/qa-after.jpg',ID+'/qa-after-side.jpg']}],archivedPlans:Array.from({length:6},(_,i)=>({id:'legacy-revision-'+i,archivedAt:'2026-12-02T10:00:00Z',plan:structuredClone(plan)})),sessionDates:{},activeSplitId:'split-qa'};
await mkdir('artifacts/qa-browser',{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
const pageErrors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
 await context.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key:'sb-kdjfabewdldvcrharzzp-auth-token',session});
 let cloud={diary:structuredClone(document),revision:1},writes=0;
 // All private-photo requests remain inside this test. No real Storage access.
 await context.route('**/storage/v1/**',async route=>{
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type'}});return;}
  if(route.request().method()==='POST'){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({signedURL:'/object/sign/body-progress-private/qa-photo.svg?token=test'})});return;}
  await route.fulfill({status:200,contentType:'image/svg+xml',headers:{'Access-Control-Allow-Origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="#ddd"/><text x="40" y="150">QA FOTO</text></svg>'});
 });
 await context.route('**/rest/v1/**',async route=>{
  const url=route.request().url(),method=route.request().method();
  if(method==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type'}});return;}
  if(!url.includes('/treino_diary')){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'[]'});return;}
  if(method==='GET'){await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(cloud)});return;}
  const body=route.request().postDataJSON();
  if(body?.diary){cloud={diary:body.diary,revision:Number(body.revision??cloud.revision+1)};writes++;}
  await route.fulfill({status:method==='POST'?201:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({revision:cloud.revision})});
 });
 await context.route('**/auth/v1/**',async route=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(user)}));
 const page=await context.newPage();
 page.on('dialog',d=>void d.accept());
 page.on('pageerror',e=>pageErrors.push(e.message));
 await page.goto(BASE,{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Abrir área pessoal Eu'}).waitFor({timeout:15000});
 const openEu=()=>page.getByRole('button',{name:'Abrir área pessoal Eu'}).click();
 await openEu();
 let eu=page.getByRole('dialog',{name:'Área pessoal Eu'});
 await eu.getByRole('button',{name:/Minha ficha/}).click();
 assert.equal(await eu.getByText('Nenhum ciclo anterior identificado.').count(),1);
 const revision=eu.getByText(/Versões antigas de edição e recuperação \(6\)/);
 await revision.click();
 assert.equal(await eu.getByRole('button',{name:/Minha ficha real/}).count(),6);
 await eu.getByRole('button',{name:/Minha ficha real/}).first().click();
 await eu.getByText('Registros relacionados a esta ficha (1)').waitFor();
 await page.screenshot({path:'artifacts/qa-browser/30-revisoes-antigas-v15.png'});
 await eu.getByRole('button',{name:/Excluir cópia/}).click();
 assert.equal(await eu.getByRole('button',{name:/Minha ficha real/}).count(),5);
 await page.waitForFunction(id=>Boolean(JSON.parse(localStorage.getItem('ficha_user_'+id+'_ficha_diary_snapshot_v10')||'null')?.diary?.deletedArchiveIds?.length),ID,{timeout:12000});
 assert.equal(cloud.diary.sessions.length,1,'Deleting archive must preserve real workout');
 assert.equal(cloud.diary.measurements.length,2,'Deleting archive must preserve body measurements');
 await eu.getByRole('button',{name:'Voltar para Eu'}).click();
 await eu.getByRole('button',{name:/Medidas e fotos/}).click();
 await eu.getByRole('heading',{name:/minhas medidas/}).waitFor();
 assert.ok(await eu.getByText('-2 cm').first().isVisible(),'Waist comparison must use real dates');
 assert.ok(await eu.getByText('-1 kg').first().isVisible(),'Weight comparison must use real dates');
 await eu.getByText('Comparar fotos (duas datas)').click();
 await eu.getByLabel('Foto anterior',{exact:true}).waitFor();
 await eu.getByLabel('Foto posterior',{exact:true}).waitFor();
 await eu.locator('select[aria-label^="Posi"]').nth(0).selectOption('1');
 await eu.locator('select[aria-label^="Posi"]').nth(1).selectOption('1');
 assert.equal(await eu.locator('select[aria-label^="Posi"]').nth(0).inputValue(),'1');
 assert.equal(await eu.locator('select[aria-label^="Posi"]').nth(1).inputValue(),'1');

 await page.screenshot({path:'artifacts/qa-browser/30b-fotos-compare-v15.png'});
 await eu.getByRole('button',{name:'Voltar para Eu'}).click();
 await eu.getByRole('button',{name:/Minha ficha/}).click();
 await eu.getByRole('button',{name:/Criar próxima ficha/}).click();
 const wizard=page.getByRole('dialog',{name:'Criar ficha'});
 await wizard.getByRole('button',{name:'Partir de um modelo'}).click();
 await wizard.getByRole('button',{name:/Primeiros passos/}).click();
 for(let i=0;i<8;i++)await wizard.getByRole('button',{name:'Continuar',exact:true}).click();
 await wizard.getByRole('button',{name:'Sim',exact:true}).click();
 await wizard.getByRole('button',{name:'Continuar',exact:true}).click();
 await wizard.getByRole('button',{name:/Não tenho conhecimento/}).click();
 await wizard.getByRole('button',{name:/Ver sugestão/}).click();
 await wizard.getByText(/Comparação com sua ficha anterior/).waitFor();
 await page.screenshot({path:'artifacts/qa-browser/31-segundo-ciclo-guiado-v15.png'});
 await wizard.getByRole('checkbox').check();
 await wizard.getByRole('button',{name:/Usar e ajustar ficha/}).click();
 await wizard.waitFor({state:'hidden'});
 await page.waitForFunction(()=>Boolean(document.querySelector('button[title*="Área pessoal Eu"]')),null,{timeout:10000}).catch(()=>{});
 await openEu();
 eu=page.getByRole('dialog',{name:'Área pessoal Eu'});
 await eu.getByRole('button',{name:/Minha ficha/}).click();
 await eu.getByText(/Minhas fichas anteriores/).waitFor();
 await eu.getByRole('button',{name:/Minha ficha real/}).first().click();
 await eu.getByText(/Registros relacionados a esta ficha \(1\)/).waitFor();
 assert.equal(cloud.diary.sessions.length,1,'Switching cycles must not erase training history');
 assert.equal(cloud.diary.measurements.length,2,'Switching cycles must not erase measurements');
 await page.screenshot({path:'artifacts/qa-browser/32-ciclo-arquivado-v15.png'});
 // The fake cloud must have the new current plan, one archived former cycle,
 // the deletion tombstone, AND the complete unchanged records.
 for(let i=0;i<45&&cloud.diary.plan.id===plan.id;i++)await new Promise(r=>setTimeout(r,100));
 assert.notEqual(cloud.diary.plan.id,plan.id,'New cycle did not synchronize');
 assert.ok(cloud.diary.archivedPlans.some(a=>a.kind==='cycle'&&a.plan.id===plan.id),'Former cycle not archived in cloud');
 assert.ok(cloud.diary.deletedArchiveIds?.includes('legacy-revision-0'),'Deleted revision returned in cloud');
 assert.equal(cloud.diary.sessions.length,1);
 assert.equal(cloud.diary.measurements.length,2);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Abrir área pessoal Eu'}).waitFor({timeout:12000});
 await openEu();
 await page.getByRole('dialog',{name:'Área pessoal Eu'}).getByRole('button',{name:/Minha ficha/}).click();
 assert.equal(await page.getByText(/Versões antigas de edição e recuperação \(5\)/).count(),1,'Deleted revision resurrected after remote reload');
 assert.equal(pageErrors.length,0,pageErrors.join('\n'));
 assert.ok(writes>=1,'At least one diary mutation must sync to cloud stub');
 console.log('QA V15 OK: 6 legacy edits classified as revisions, copy-only deletion, preserved real sessions, new guided cycle with historical context, mobile 390px.');
}finally{await browser.close();}

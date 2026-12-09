import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchQaBrowser,openPersonaContext,QA_BASE} from './qa-lab/harness.mjs';
const dir=process.argv[2]??process.env.PDF_CORPUS_DIR;
if(!dir)throw Error('Informe a pasta dos PDFs de teste');
const cases=[
 ['01_Ficha_ABC_CLASSICO_HIPERTROFIA.pdf',21,3,false],
 ['02_Ficha_UPPER_LOWER_RIR.pdf',28,4,true],
 ['05_Ficha_BI_SET_ANTAGONISTA.pdf',32,4,false],
 ['07_Ficha_GIANT_SET_DENSIDADE.pdf',30,4,true],
 ['09_Ficha_REST_PAUSE_CONTROLE.pdf',21,3,true],
 ['11_Ficha_CLUSTER_SETS_FORCA.pdf',21,3,true],
 ['13_Ficha_AMRAP_CIRCUITOS.pdf',18,3,true],
 ['20_Ficha_POWERBUILDING_HIBRIDO_AVANCADO.pdf',30,5,true],
 // Extra local document can be supplied through environment variables.
];
if(process.env.PDF_TEST_EXTRA_FILE){
 cases.push([process.env.PDF_TEST_EXTRA_FILE,Number(process.env.PDF_TEST_EXTRA_EXERCISES),Number(process.env.PDF_TEST_EXTRA_SPLITS),process.env.PDF_TEST_EXTRA_REVIEW==='true']);
}
const browser=await launchQaBrowser();
const results=[];await mkdir('artifacts/pdf-import-matrix',{recursive:true});
try{
 const session=await openPersonaContext(browser,'iniciante-absoluto',{reset:true,viewport:{width:390,height:844}});
 const page=session.page;
 await page.goto(QA_BASE,{waitUntil:'domcontentloaded'});
 await page.getByRole('heading',{name:'Vamos montar seu treino?'}).waitFor({timeout:16000});
 for(const [name,expected,expectedSplits,reviewExpected] of cases){
  const record={name,expected,expectedSplits};
  try{
   await page.getByRole('dialog',{name:'Comece sua ficha de treino'}).getByRole('button',{name:/Importar ficha/i}).click();
   const modal=page.getByRole('dialog',{name:'Importar ficha do personal'});
   await modal.waitFor();
   await modal.locator('#pdf-upload-input').setInputFiles(join(dir,name));
   await modal.getByText('Arquivo carregado: '+name).waitFor({timeout:45000});
   const detected=modal.getByText(/^Detectados \d+ /);
   await detected.waitFor({timeout:20000});
   const text=await detected.innerText();
   const m=text.match(/Detectados\s+(\d+)\s+treinos?\s+·\s+(\d+)\s+exerc/);
   record.summary=text;record.splits=Number(m?.[1]);record.exercises=Number(m?.[2]);
   if(record.exercises!==expected||record.splits!==expectedSplits)throw Error('Contagem do documento divergente: '+text);
   const review=modal.getByRole('checkbox',{name:'Confirmei a leitura com o PDF original'});
   record.review=await review.count()>0;
   if(record.review!==reviewExpected)throw Error('Revisao '+record.review+' esperada '+reviewExpected);
   if(record.review){
    assert.equal(await modal.getByRole('button',{name:'Aplicar ficha'}).isDisabled(),true);
    await review.check();
    assert.equal(await modal.getByRole('button',{name:'Aplicar ficha'}).isEnabled(),true);
   }
   record.ok=true;
   await modal.getByRole('button',{name:'Cancelar'}).click();
  }catch(e){record.ok=false;record.error=e instanceof Error?e.message:String(e);
   await page.screenshot({path:'artifacts/pdf-import-matrix/browser-error-'+results.length+'.png'}).catch(()=>{});
   await page.reload(); await page.getByRole('heading',{name:'Vamos montar seu treino?'}).waitFor({timeout:20000}).catch(()=>{});
  }
  results.push(record);console.log(JSON.stringify(record));
 }
 assert.equal(session.stats.pageErrors.length,0,JSON.stringify(session.stats.pageErrors));
 await session.context.close();
}finally{await browser.close();await writeFile('artifacts/pdf-import-matrix/browser-cases.json',JSON.stringify(results,null,2),'utf8');}
if(results.some(x=>!x.ok))process.exitCode=1;

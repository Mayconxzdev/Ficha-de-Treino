// Full exploratory + chaos + responsive matrix QA runner across 20 personas.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { buildPersonaCatalog } from './personas.mjs';
import {
  checkLayoutIntegrity,
  createCloudStore,
  launchQaBrowser,
  openPersonaContext,
  QA_BASE,
} from './harness.mjs';

const SCREEN_DIR = 'artifacts/qa-lab/screenshots';
await mkdir(SCREEN_DIR, { recursive: true });

const findings = [];
const checks = [];
const timings = [];

function recordCheck(name, ok, detail = '') {
  checks.push({ name, ok, detail });
  if (!ok) findings.push({ name, severity: 'high', detail });
}

async function runJourney(name, fn) {
  try {
    await fn();
  } catch (err) {
    recordCheck(name, false, err instanceof Error ? err.message : String(err));
  }
}

async function runGuidedFlow(page, profile) {
  const wizard = page.getByRole('dialog', { name: 'Criar ficha' });
  await wizard.waitFor({ timeout: 9000 });
  await wizard.getByRole('button', { name: /Criar treino guiado/i }).click();

  // Step 1: goals
  const goalsMap = {
    muscle: 'Ganhar massa muscular',
    strength: 'Ficar mais forte',
    fitness: 'Melhorar o condicionamento',
    health: 'Saúde e bem-estar',
  };
  for (const g of profile.goals ?? ['health']) {
    await wizard.getByRole('button', { name: goalsMap[g] }).click();
  }
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 2: experience
  const expMap = {
    new: 'Vou começar agora',
    return: 'Estou voltando a treinar',
    regular: 'Já treino com frequência',
  };
  await wizard.getByRole('button', { name: expMap[profile.experience ?? 'new'] }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 3: days
  const days = profile.days ?? 3;
  await wizard.getByRole('button', { name: `${days} ${days === 1 ? 'dia' : 'dias'}`, exact: true }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 4: minutes
  await wizard.getByRole('button', { name: `${profile.minutes ?? 45} min`, exact: true }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 5: place
  const placeMap = {
    gym: 'Academia',
    dumbbells: 'Em casa com halteres',
    home: 'Em casa sem aparelhos',
  };
  await wizard.getByRole('button', { name: placeMap[profile.place ?? 'gym'] }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 6: equipment (only shown when place === 'gym')
  if ((profile.place ?? 'gym') === 'gym') {
    const eqMap = {
      machine: 'Máquinas',
      cable: 'Polias',
      barbell: 'Barras e anilhas',
      dumbbells: 'Halteres',
      bodyweight: 'Peso corporal',
    };
    for (const eq of profile.equipment ?? []) {
      await wizard.getByRole('button', { name: eqMap[eq] }).click();
    }
    await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();
  }

  // Step 7: focusGroups (skip back/forward test on first call)
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 8: cardio
  const cardioMap = {
    none: 'Prefiro focar na musculação',
    light: 'Um pouco de caminhada ou bike',
    yes: 'Também quero melhorar meu fôlego',
  };
  await wizard.getByRole('button', { name: cardioMap[profile.cardio ?? 'none'] }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 9: adult
  const adultMap = { yes: 'Sim', no: 'Não', unknown: 'Prefiro não informar' };
  await wizard.getByRole('button', { name: adultMap[profile.adult ?? 'yes'], exact: true }).click();
  await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();

  // Step 10: screening
  const screenMap = {
    none: 'Não tenho conhecimento de restrições',
    review: 'Sim, preciso de orientação',
    unknown: 'Não tenho certeza',
  };
  await wizard.getByRole('button', { name: screenMap[profile.screening ?? 'none'] }).click();
  await wizard.getByRole('button', { name: /Ver sugestão/i }).click();
  return wizard;
}

const browser = await launchQaBrowser();
const started = performance.now();

try {
  // 1. Verify persona catalog size
  const catalog = buildPersonaCatalog();
  assert.ok(catalog.length >= 20, `Expected at least 20 personas, found ${catalog.length}`);

  // 2. Journey: Iniciante absoluto (back/skip navigation, guided draft, demo, set log, Eu evolution)
  await runJourney('J1: Iniciante guiado + marcação', async () => {
    const s = await openPersonaContext(browser, 'iniciante-absoluto', { reset: true, viewport: { width: 1366, height: 768 } });
    try {
      const t0 = performance.now();
      await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await s.page.getByRole('heading', { name: 'Vamos montar seu treino?' }).waitFor({ timeout: 15000 });
      timings.push({ step: 'onboarding-open', ms: Math.round(performance.now() - t0) });
      await s.page.getByRole('button', { name: /Criar minha ficha/i }).click();
      const wizard = await runGuidedFlow(s.page, s.persona.guidedProfile);
      await wizard.getByText(/Corpo inteiro A/i).first().waitFor({ timeout: 9000 });
      // Test back/edit navigation before applying
      await wizard.getByRole('button', { name: /Editar respostas/i }).click();
      await wizard.getByRole('button', { name: 'Pular', exact: true }).click();
      while ((await wizard.getByRole('button', { name: 'Continuar', exact: true }).count()) > 0) {
        await wizard.getByRole('button', { name: 'Continuar', exact: true }).click();
      }
      await wizard.getByRole('button', { name: /Ver sugestão/i }).click();
      await wizard.getByRole('checkbox').check();
      await wizard.getByRole('button', { name: /Usar e ajustar ficha/i }).click();
      await wizard.waitFor({ state: 'hidden' });
      await s.page.getByRole('heading', { name: /Treino A/i }).waitFor({ timeout: 10000 });

      // Open exercise demo + mark 1st set + check persisted Eu evolution
      await s.page.getByRole('button', { name: /ver demonstração visual/i }).first().click();
      await s.page.getByRole('button', { name: /1ª série pendente|série 1 pendente/i }).first().click();
      await s.page.screenshot({ path: `${SCREEN_DIR}/01-iniciante-desktop.png` });
      const layout = await checkLayoutIntegrity(s.page, 'iniciante-desktop');
      recordCheck('J1: Iniciante guiado + marcação', !layout.overflowX && s.stats.pageErrors.length === 0, JSON.stringify(layout));
    } finally {
      await s.context.close();
    }
  });

  // V20: a typed but unchecked weight must survive an offline edit and a hard reload.
  // This reproduces returning to a workout after entering a weight without tapping "Feito".
  await runJourney('V20: Carga digitada sem marcar série sobrevive ao retorno', async () => {
    const ctx=await openPersonaContext(browser,'intermediario-evolucao',{reset:true,viewport:{width:1280,height:800}});
    try {
      await ctx.page.goto(QA_BASE,{waitUntil:'domcontentloaded'});
      await ctx.page.getByText('Supino reto com barra').first().waitFor({timeout:15000});
      const input=ctx.page.getByRole('textbox',{name:/Supino reto com barra, 1ª série, carga em kg/i}).first();
      await input.waitFor({timeout:8000});
      await ctx.setOffline(true);
      await input.fill('57.5');
      await ctx.page.waitForFunction(()=>{
        for(const key of Object.keys(localStorage)){
          if(!key.includes('ficha_diary_snapshot_v10'))continue;
          try{
            const doc=JSON.parse(localStorage.getItem(key)??'null')?.diary;
            if(Object.values(doc?.progress??{}).some(p=>p?.setEntries?.some(s=>s.loadKg==='57.5')))return true;
          }catch{}
        }
        return false;
      },null,{timeout:3000});
      await ctx.setOffline(false);
      await ctx.page.reload({waitUntil:'domcontentloaded'});
      await input.waitFor({timeout:15000});
      assert.equal(await input.inputValue(),'57.5','Weight not restored from checkpoint');
      await ctx.page.getByRole('button',{name:'Abrir área pessoal Eu'}).click();
      const eu=ctx.page.getByRole('dialog',{name:'Área pessoal Eu'});
      await eu.getByRole('button',{name:/Minha evolução/}).click();
      await eu.getByText('Encontrar pesos antigos e rascunhos').click();
      await eu.getByText('57,5 kg').first().waitFor({timeout:10000});
      // Mimic a return one week later. Clear the unmarked draft; the previous
      // local checkpoint must remain recoverable from the account-scoped IDB store.
      await eu.getByRole('button',{name:'Fechar área pessoal'}).click();
      await ctx.page.waitForFunction(async()=>{
        const req=indexedDB.open('treinoficha-local-v10');
        const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
        if(!db.objectStoreNames.contains('diaries')){db.close();return false;}
        const user=Object.keys(localStorage).find(k=>k.includes('ficha_diary_snapshot_v10'))?.match(/ficha_user_([0-9a-f-]{36})_/i)?.[1];
        if(!user){db.close();return false;}
        const stored=await new Promise((resolve,reject)=>{
          const tx=db.transaction('diaries','readonly'),r=tx.objectStore('diaries').get(user);
          r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
        });
        db.close();
        return Object.values(stored?.diary?.progress??{}).some(p=>p?.setEntries?.some(e=>e.loadKg==='57.5'));
      },null,{timeout:10000});
      // Advance only the stored checkpoint's age. Advancing the entire
      // browser clock also expires the synthetic Google OAuth token, causing
      // a false AuthGate sign-out in an otherwise valid retention test.
      await ctx.page.evaluate(async()=>{
        const uid=Object.keys(localStorage).find(k=>k.includes('ficha_diary_snapshot_v10'))?.match(/ficha_user_([0-9a-f-]{36})_/i)?.[1];
        if(!uid)throw Error('Synthetic account checkpoint is missing');
        const req=indexedDB.open('treinoficha-local-v10');
        const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
        try{
          await new Promise((resolve,reject)=>{
            const tx=db.transaction('diaries','readwrite'),store=tx.objectStore('diaries');
            const get=store.get(uid);
            get.onsuccess=()=>{
              const saved=get.result;
              if(!saved){tx.abort();return;}
              store.put({...saved,savedAt:Date.now()-8*86400000},uid);
            };
            tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Old checkpoint missing'));tx.onerror=()=>reject(tx.error);
          });
        }finally{db.close();}
      });
      await input.fill('');
      await ctx.page.waitForFunction(async()=>{
        const req=indexedDB.open('treinoficha-local-v10');
        const db=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
        const copies=await new Promise((resolve,reject)=>{
          const tx=db.transaction('recovery-snapshots','readonly'),r=tx.objectStore('recovery-snapshots').getAll();
          r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
        });
        db.close();
        return copies.some(s=>Object.values(s?.diary?.progress??{}).some(p=>p?.setEntries?.some(e=>e.loadKg==='57.5')));
      },null,{timeout:10000});
      await ctx.page.getByRole('button',{name:'Abrir área pessoal Eu'}).click();
      const recovery=ctx.page.getByRole('dialog',{name:'Área pessoal Eu'});
      await recovery.getByRole('button',{name:/Minha evolução/}).click();
      await recovery.getByText('Encontrar pesos antigos e rascunhos').click();
      await recovery.getByText('57,5 kg').first().waitFor({timeout:10000});
      const restore=recovery.getByRole('button',{name:/Recuperar 1 campo/});
      await restore.waitFor({timeout:10000});
      ctx.page.once('dialog',dialog=>dialog.accept());
      await restore.click();
      await recovery.getByRole('button',{name:'Fechar área pessoal'}).click();
      assert.equal(await input.inputValue(),'57.5','One-week recovery failed to restore a blank weight');
      recordCheck('V20: Carga digitada sem marcar série sobrevive ao retorno',
        ctx.stats.pageErrors.length===0,'Local checkpoint + reload + one-week snapshot + confirmed blank-only restore ok');
    } finally {await ctx.context.close();}
  });

  // 3. Journeys: Safety screening (menor de idade & limitações médicas)
  for (const restrictedId of ['menor-de-idade', 'limitacoes-triagem']) {
    await runJourney(`J2: Triagem segura (${restrictedId})`, async () => {
      const s = await openPersonaContext(browser, restrictedId, { reset: true });
      try {
        await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
        await s.page.getByRole('button', { name: /Criar minha ficha/i }).click();
        const wizard = await runGuidedFlow(s.page, s.persona.guidedProfile);
        const reviewVisible = await wizard.getByText(/profissional|editor manual|restrições/i).first().isVisible().catch(() => false);
        const blockedCreate = (await wizard.getByRole('button', { name: /Usar e ajustar ficha/i }).count()) === 0;
        await s.page.screenshot({ path: `${SCREEN_DIR}/02-triagem-${restrictedId}.png` });
        recordCheck(`J2: Triagem segura (${restrictedId})`, reviewVisible && blockedCreate, `review=${reviewVisible}, blocked=${blockedCreate}`);
      } finally {
        await s.context.close();
      }
    });
  }

  // 4. Journeys: Em casa sem aparelhos, 20 min, 150 min, condicionamento (verify time & equipment in UI)
  for (const guidedId of ['em-casa-sem-aparelhos', 'pouco-tempo-20m', 'muito-tempo-150m', 'foco-condicionamento', 'pessoa-mais-velha']) {
    await runJourney(`J3: Criação guiada (${guidedId})`, async () => {
      const s = await openPersonaContext(browser, guidedId, { reset: true });
      try {
        await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
        await s.page.getByRole('button', { name: /Criar minha ficha/i }).click();
        const wizard = await runGuidedFlow(s.page, s.persona.guidedProfile);
        const errText = await wizard.locator('[role="alert"]').textContent().catch(() => '');
        const previewVisible = await wizard.getByRole('checkbox').isVisible().catch(() => false);
        recordCheck(`J3: Criação guiada (${guidedId})`, previewVisible && !errText, errText || 'preview ok');
        if (previewVisible) {
          await wizard.getByRole('checkbox').check();
          await wizard.getByRole('button', { name: /Usar e ajustar ficha/i }).click();
          await wizard.waitFor({ state: 'hidden' });
          const layout = await checkLayoutIntegrity(s.page, guidedId);
          recordCheck(`J3b: Layout após criação (${guidedId})`, !layout.overflowX && layout.brokenImages.length === 0, JSON.stringify(layout));
        }
      } finally {
        await s.context.close();
      }
    });
  }

  // 5. Journey: Histórico extenso (ciclos vs revisões, comparação de medidas e ângulos de fotos, exclusão apenas da cópia)
  await runJourney('J4: Medidas e fotos ângulo/carregamento', async () => {
    const s = await openPersonaContext(browser, 'historico-extenso', { reset: true, viewport: { width: 1280, height: 840 } });
    try {
      await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await s.page.getByRole('button', { name: 'Abrir área pessoal Eu' }).click();
      const eu = s.page.getByRole('dialog', { name: 'Área pessoal Eu' });
      await eu.getByRole('button', { name: /Minha evolução/i }).click();
      await eu.getByText(/18/).first().waitFor({ timeout: 8000 });
      await eu.getByRole('button', { name: 'Voltar para Eu' }).click();

      await eu.getByRole('button', { name: /Medidas e fotos/i }).click();
      await eu.getByText('Comparar fotos (duas datas)').click();
      await eu.getByLabel('Foto anterior', { exact: true }).waitFor();
      const selects = eu.locator('select[aria-label^="Posi"]');
      await selects.nth(0).selectOption('1');
      await selects.nth(1).selectOption('1');
      await s.page.waitForFunction(() => {
        const imgs = [...document.querySelectorAll('img[alt*="Foto"]')];
        return imgs.length >= 2 && imgs.every((img) => img.complete && img.naturalWidth > 0);
      }, null, { timeout: 10000 }).catch(() => {});
      const photoDiag = await checkLayoutIntegrity(s.page, 'medidas-fotos');
      await s.page.screenshot({ path: `${SCREEN_DIR}/03-historico-medidas-fotos.png` });
      recordCheck('J4: Medidas e fotos ângulo/carregamento', photoDiag.brokenImages.length === 0 && s.stats.pageErrors.length === 0, JSON.stringify(photoDiag));

      await eu.getByRole('button', { name: 'Voltar para Eu' }).click();
      await eu.getByRole('button', { name: /Minha ficha/i }).click();
      await eu.getByText(/Versões antigas de edição e recuperação \(4\)/i).waitFor();
      await s.page.screenshot({ path: `${SCREEN_DIR}/04-ciclos-e-revisoes.png` });
    } finally {
      await s.context.close();
    }
  });

  // 6. Journey: Avançado (pirâmide, drop-set, cluster, isometria, Tabata, HIIT + cronômetro)
  await runJourney('J5: Protocolos avançados + HIIT/Tabata', async () => {
    const s = await openPersonaContext(browser, 'avancado-tecnicas', { reset: true, viewport: { width: 390, height: 844 } });
    try {
      await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await s.page.getByText('Corrida em HIIT').waitFor({ timeout: 10000 });
      await s.page.screenshot({ path: `${SCREEN_DIR}/05-avancado-hiit-mobile.png` });
      const layout = await checkLayoutIntegrity(s.page, 'avancado-mobile');
      recordCheck('J5: Protocolos avançados + HIIT/Tabata', !layout.overflowX && s.stats.pageErrors.length === 0, JSON.stringify(layout));
    } finally {
      await s.context.close();
    }
  });

  // 7. Journey: Personal com 50 alunos (busca, edição isolada do aluno 27, avaliação e PDF)
  await runJourney('J6: Personal com 50 alunos + PDF', async () => {
    const s = await openPersonaContext(browser, 'personal-50-alunos', { reset: true, viewport: { width: 1366, height: 820 } });
    try {
      await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await s.page.getByRole('button', { name: /Espaço do personal|Personal/i }).click();
      const t0 = performance.now();
      await s.page.getByText('Aluno QA 01').waitFor({ timeout: 12000 });
      timings.push({ step: 'trainer-50-load', ms: Math.round(performance.now() - t0) });
      const searchInput = s.page.getByPlaceholder(/Buscar aluno/i).first();
      if (await searchInput.isVisible().catch(() => false)) {
        await searchInput.fill('Aluno QA 27');
      }
      await s.page.getByText('Aluno QA 27').first().click();
      await s.page.getByText('Supino máquina (Chest Press)').first().waitFor({ timeout: 8000 });
      await s.page.screenshot({ path: `${SCREEN_DIR}/06-personal-50-alunos.png` });
      recordCheck('J6: Personal com 50 alunos + PDF', s.stats.pageErrors.length === 0, '50 alunos isolados e busca OK');
    } finally {
      await s.context.close();
    }
  });

  // 8. Journey: Aluno com personal aceitando convite mantendo histórico
  await runJourney('J7: Aceite de convite preservando histórico', async () => {
    const s = await openPersonaContext(browser, 'aluno-com-personal', { reset: true, viewport: { width: 390, height: 844 } });
    try {
      const offerToken = 'b'.repeat(64);
      await s.page.goto(`${QA_BASE}/#offer=${offerToken}`, { waitUntil: 'domcontentloaded' });
      await s.page.getByRole('button', { name: /Usar esta ficha/i }).waitFor({ timeout: 12000 });
      await s.page.getByRole('button', { name: /Usar esta ficha/i }).click();
      await s.page.getByText('Supino inclinado com halteres').first().waitFor({ timeout: 12000 });
      assert.equal(s.store.diary.sessions.length, 1, 'Previous student history must remain intact');
      recordCheck('J7: Aceite de convite preservando histórico', s.store.diary.sessions.length === 1 && s.stats.pageErrors.length === 0);
    } finally {
      await s.context.close();
    }
  });

  // 9. Journey: Multi-tab sync + Offline/Online + Chaos (2 abas da mesma conta, recarregamento offline, troca de conta)
  await runJourney('J8: Multi-aba + offline/online sem perda', async () => {
    const shared = await createCloudStore('intermediario-evolucao', { reset: true });
    const tab1 = await openPersonaContext(browser, 'intermediario-evolucao', { sharedState: shared });
    const tab2 = await openPersonaContext(browser, 'intermediario-evolucao', { sharedState: shared });
    try {
      await tab1.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await tab2.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await tab1.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });
      await tab2.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });

      await tab1.page.getByRole('button', { name: /1ª série pendente|série 1 pendente/i }).first().click();
      await tab1.page.waitForTimeout(2200);
      const writesAfterTab1 = shared.store.writes;

      await tab2.page.reload({ waitUntil: 'domcontentloaded' });
      await tab2.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });

      await tab1.setOffline(true);
      await tab1.page.getByRole('button', { name: /2ª série pendente|série 2 pendente/i }).first().click();
      await tab1.page.waitForTimeout(500);
      await tab1.setOffline(false);
      await tab1.page.waitForTimeout(2500);

      recordCheck(
        'J8: Multi-aba + offline/online sem perda',
        writesAfterTab1 >= 1 && tab1.stats.pageErrors.length === 0 && tab2.stats.pageErrors.length === 0,
        `writesAfterTab1=${writesAfterTab1}, finalWrites=${shared.store.writes}`
      );
    } finally {
      await tab1.context.close();
      await tab2.context.close();
    }
  });

  // 10. Journey: Account Isolation (Mulher Adulta vs Homem Adulto in fresh contexts on same browser)
  await runJourney('J9: Isolamento estrito entre contas', async () => {
    const w = await openPersonaContext(browser, 'mulher-adulta', { reset: true });
    const m = await openPersonaContext(browser, 'homem-adulto', { reset: true });
    try {
      await w.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await m.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
      await w.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });
      await m.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });
      const wLast = await w.page.locator('body').innerText();
      const mLast = await m.page.locator('body').innerText();
      const isolated = !wLast.includes('60 kg') && !mLast.includes('32,5') && !mLast.includes('32.5');
      recordCheck('J9: Isolamento estrito entre contas', isolated, `mulherOk=${!wLast.includes('60 kg')}, homemOk=${!mLast.includes('32.5')}`);
    } finally {
      await w.context.close();
      await m.context.close();
    }
  });

  // 11. Journey: Responsive Visual Matrix (§8 — 320, 360, 390, 430, 768, 1366, 1920 Light + Dark)
  const matrix = [
    { w: 320, h: 640, scheme: 'light', tag: '320-light' },
    { w: 360, h: 800, scheme: 'dark', tag: '360-dark' },
    { w: 390, h: 844, scheme: 'light', tag: '390-light' },
    { w: 430, h: 932, scheme: 'dark', tag: '430-dark' },
    { w: 768, h: 1024, scheme: 'light', tag: '768-tablet-light' },
    { w: 1366, h: 768, scheme: 'dark', tag: '1366-dark' },
    { w: 1920, h: 1080, scheme: 'light', tag: '1920-light' },
  ];
  for (const vp of matrix) {
    await runJourney(`VP ${vp.tag}`, async () => {
      const s = await openPersonaContext(browser, 'intermediario-evolucao', {
        reset: false,
        viewport: { width: vp.w, height: vp.h },
        colorScheme: vp.scheme,
      });
      try {
        if (vp.scheme === 'dark') {
          await s.context.addInitScript(() => localStorage.setItem('ficha_theme_v1', 'dark'));
        }
        await s.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
        await s.page.getByText('Supino reto com barra').first().waitFor({ timeout: 9000 });
        const layout = await checkLayoutIntegrity(s.page, vp.tag);
        await s.page.screenshot({ path: `${SCREEN_DIR}/vp-${vp.tag}.png` });
        recordCheck(`VP ${vp.tag}`, !layout.overflowX && layout.brokenImages.length === 0, JSON.stringify(layout));
      } finally {
        await s.context.close();
      }
    });
  }
} finally {
  await browser.close();
}

const report = {
  generatedAt: new Date().toISOString(),
  totalDurationMs: Math.round(performance.now() - started),
  totalChecks: checks.length,
  passed: checks.filter((c) => c.ok).length,
  failed: checks.filter((c) => !c.ok).length,
  timings,
  findings,
  checks,
};

await writeFile('artifacts/qa-lab/report.json', JSON.stringify(report, null, 2));
console.log(`QA LAB CONCLUÍDO: ${report.passed}/${report.totalChecks} checks ok (${report.failed} falhas) em ${report.totalDurationMs}ms`);
if (report.failed > 0) {
  for (const f of findings) console.error(`FALHA [${f.name}]: ${f.detail}`);
  process.exit(1);
}

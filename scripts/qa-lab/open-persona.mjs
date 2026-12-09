// Interactive launcher for opening any QA persona in a real Edge/Chromium window
// keeping isolated cloud/local state between runs (pass --reset to start fresh).
import { buildPersonaCatalog } from './personas.mjs';
import { launchQaBrowser, openPersonaContext, QA_BASE } from './harness.mjs';

const args = process.argv.slice(2);
const listFlag = args.includes('--list');
const resetFlag = args.includes('--reset');
const headedFlag = args.includes('--headed');
const idx = args.indexOf('--persona');
const personaId = idx >= 0 ? args[idx + 1] : 'iniciante-absoluto';

if (listFlag) {
  for (const p of buildPersonaCatalog()) {
    console.log(`${String(p.index).padStart(2, '0')}. ${p.id} — ${p.label} (${p.email})`);
  }
  process.exit(0);
}

const browser = await launchQaBrowser({ headed: headedFlag });
const session = await openPersonaContext(browser, personaId, {
  reset: resetFlag,
  viewport: { width: 1280, height: 840 },
});
await session.page.goto(QA_BASE, { waitUntil: 'domcontentloaded' });
console.log(`Persona "${personaId}" pronta em ${QA_BASE} (reset=${resetFlag}, estado=${session.statePath}).`);

if (headedFlag) {
  console.log('Janela aberta. Pressione Ctrl+C para encerrar mantendo o estado salvo.');
  await new Promise(() => {});
} else {
  await session.page.waitForTimeout(1500);
  await session.page.screenshot({ path: `artifacts/qa-lab/${personaId}.png` });
  await browser.close();
}

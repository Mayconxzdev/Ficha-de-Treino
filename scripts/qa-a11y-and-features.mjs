// Real-browser WCAG 2.2 AA accessibility & V19 feature verification using @axe-core/playwright.
import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';

const BASE = process.env.TF_QA_BASE || 'http://127.0.0.1:4173';
const AUTH_STORAGE_KEY = 'sb-kdjfabewdldvcrharzzp-auth-token';
const USER_ID = '00000000-0000-4000-8000-000000000099';
const SESSION = {
  access_token: 'fake-access-token',
  refresh_token: 'fake-refresh-token',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: 'bearer',
  user: {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'qa-a11y@meutreino.invalid',
    email_confirmed_at: new Date().toISOString(),
  },
};

async function runAxe(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  if (severe.length > 0) {
    console.error(`AXE FAIL [${label}]:`, JSON.stringify(severe, null, 2));
  }
  assert.equal(severe.length, 0, `${label}: expected 0 critical/serious WCAG violations, got ${severe.length}`);
  console.log(`[AXE OK] ${label} (0 critical/serious, ${results.passes.length} passed rules)`);
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
});

try {
  // 1. Public AuthGate check (light)
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guestPage = await guestCtx.newPage();
  const pageErrors = [];
  guestPage.on('pageerror', (e) => pageErrors.push(e.message));
  await guestPage.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await guestPage.getByRole('button', { name: /Continuar com Google/i }).waitFor({ timeout: 20000 });
  await runAxe(guestPage, 'AuthGate mobile 390px');
  await guestCtx.close();

  // 2. Authenticated mobile workout + Web Share Target (?text=) + Plate Calculator + Wake Lock + Evolution
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route('https://kdjfabewdldvcrharzzp.supabase.co/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/user')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SESSION.user) });
      return;
    }
    if (url.includes('/rest/v1/treino_diary')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  await ctx.addInitScript(
    ({ key, session, uid }) => {
      localStorage.setItem(key, JSON.stringify(session));
      localStorage.setItem(`ficha_user_${uid}_ficha_onboarding_v1`, '1');
    },
    { key: AUTH_STORAGE_KEY, session: SESSION, uid: USER_ID }
  );

  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));

  // Verify Android Web Share Target pre-populates ImportModal
  await page.goto(BASE + '/?title=Treino+Compartilhado&text=Supino+reto+barra+4x10+90s', {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('dialog', { name: /Importar ficha/i }).waitFor({ timeout: 20000 });
  const importedVal = await page.locator('#workout-text-input').inputValue();
  assert.match(importedVal, /Supino reto barra 4x10 90s/);
  const acceptAttr = await page.locator('#pdf-upload-input').getAttribute('accept');
  assert.match(acceptAttr ?? '', /image\/png/);
  await runAxe(page, 'ImportModal mobile 390px');
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // Verify Workout view + Plate Calculator
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 20000 });
  await runAxe(page, 'Active Workout mobile 390px (light)');

  // Open mobile exercise detail sheet for first barbell exercise or desktop aside
  await page.setViewportSize({ width: 1280, height: 800 });
  await runAxe(page, 'Active Workout desktop 1280px (light)');

  await page.getByRole('button', { name: /Supino reto.*ver demonstração visual/i }).first().click();
  const calcBtn = page.getByRole('button', { name: /Abrir calculadora de anilhas/i });
  await calcBtn.first().waitFor({ timeout: 5000 });
  await calcBtn.first().click();
  await page.getByRole('dialog', { name: 'Calculadora de anilhas' }).waitFor();
  await page.getByLabel(/Carga total/i).fill('100');
  await page.getByText('1× 25 kg').waitFor();
  await page.getByText('1× 15 kg').waitFor();
  await runAxe(page, 'PlateCalculatorModal desktop');
  await page.getByRole('button', { name: 'Fechar calculadora de anilhas' }).click();

  // Open Eu -> Preferências -> Wake Lock + Dark Mode check
  await page.getByRole('button', { name: 'Abrir área pessoal Eu' }).click();
  await page.getByRole('button', { name: /Preferências/i }).click();
  const wakeSwitch = page.getByRole('switch', { name: 'Manter tela ativa no treino' });
  await wakeSwitch.click();
  assert.equal(await wakeSwitch.getAttribute('aria-checked'), 'true');
  await page.getByRole('button', { name: 'Escuro', exact: true }).click();
  await runAxe(page, 'DiaryModal Preferências (dark)');

  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
  console.log('QA A11Y & V19 FEATURES OK');
} finally {
  await browser.close();
}

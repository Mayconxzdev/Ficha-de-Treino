// Non-destructive public production health & UX check on https://meutreino.cv/
// Strictly visitor-only: zero credentials, zero cloud writes, zero test mutations.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const PROD = 'https://meutreino.cv/';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge';
const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
const pageErrors = [];

try {
  // 1. Mobile 390x844 visitor check
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const mPage = await mobileCtx.newPage();
  mPage.on('pageerror', (e) => pageErrors.push(`mobile: ${e.message}`));
  const mRes = await mPage.goto(PROD, { waitUntil: 'domcontentloaded' });
  assert.equal(mRes?.status(), 200, 'Expected HTTP 200 from https://meutreino.cv/');
  await mPage.getByRole('button', { name: 'Continuar com Google' }).waitFor({ timeout: 15000 });
  const mobileOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  assert.equal(mobileOverflow, false, 'Mobile public entry must not overflow horizontally');
  await mPage.screenshot({ path: 'artifacts/qa-lab/screenshots/prod-mobile-390.png' });
  await mobileCtx.close();

  // 2. Desktop 1366x768 + expired share token safety check
  const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const dPage = await deskCtx.newPage();
  dPage.on('pageerror', (e) => pageErrors.push(`desktop: ${e.message}`));
  await dPage.goto(`${PROD}#share=${'a'.repeat(64)}`, { waitUntil: 'domcontentloaded' });
  await dPage.getByText(/expirou|revogado|inválido|não encontrado/i).first().waitFor({ timeout: 15000 });
  const desktopOverflow = await dPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
  assert.equal(desktopOverflow, false, 'Desktop shared error view must not overflow');
  await dPage.screenshot({ path: 'artifacts/qa-lab/screenshots/prod-share-revoked.png' });
  await deskCtx.close();

  assert.equal(pageErrors.length, 0, `Unexpected production page errors: ${pageErrors.join('; ')}`);
  console.log('PROD CHECK OK: https://meutreino.cv/ HTTP 200, zero pageerrors, no overflow, Google sign-in + revoked share barrier verified.');
} finally {
  await browser.close();
}

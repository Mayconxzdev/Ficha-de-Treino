import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { detectBrowser, identifyInstallPlatform, installInstructions, isStandalone } from './platform.ts';

test('identifica Samsung Android e instruções de instalação', () => {
  const ua='Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 Chrome/158.0 Mobile Safari/537.36';
  assert.equal(identifyInstallPlatform(ua), 'android');
  assert.match(installInstructions('android', 'other').join(' '), /Instalar app/);
});
test('identifica iPhone e iPad em modo desktop', () => {
  assert.equal(identifyInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'ios');
  assert.equal(identifyInstallPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'ios');
  assert.match(installInstructions('ios', 'safari').join(' '), /Compartilhar/);
});
test('desktop, standalone e Safari', () => {
  assert.equal(identifyInstallPlatform('Mozilla/5.0 (Windows NT 10.0) Chrome/158.0'), 'desktop');
  assert.equal(isStandalone(true, false), true);
  assert.equal(isStandalone(false, true), true);
  assert.equal(isStandalone(false, false), false);
  assert.equal(detectBrowser('Mozilla/5.0 Safari/605.1.15'), 'safari');
  assert.equal(detectBrowser('Mozilla/5.0 Chrome/158 Safari/537.36'), 'other');
});
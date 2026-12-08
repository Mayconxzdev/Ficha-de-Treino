import test from 'node:test';
import assert from 'node:assert/strict';
import { userStorageKey } from './scopedStorage';
test('two authenticated accounts never share the same local storage key', () => {
  const a = userStorageKey('4797fd78-5cdb-4a6a-9743-b76c79932a8f','ficha_sessions_v3');
  const b = userStorageKey('8797fd78-5cdb-4a6a-9743-b76c79932a8f','ficha_sessions_v3');
  assert.notEqual(a,b);
  assert.match(a,/ficha_sessions_v3$/);
});
test('reject invalid account IDs', () => {
  assert.throws(()=>userStorageKey('someone_else','ficha_diary_v3'));
});

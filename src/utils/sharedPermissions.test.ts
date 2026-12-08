import assert from 'node:assert/strict';
import test from 'node:test';
import { sharedPermissions } from './sharedPermissions';

test('anonymous viewer cannot edit regardless of forged URL mode', () => {
  assert.equal(sharedPermissions({urlMode:'editor',serverAllowsEdit:false,serverSharedProgress:true,authenticatedUserId:null}).canEdit,false);
  assert.equal(sharedPermissions({urlMode:'viewer',serverAllowsEdit:true,serverSharedProgress:true,authenticatedUserId:'some-user'}).canEdit,false);
});
test('only authorized signed-in coach has plan editing controls', () => {
  assert.equal(sharedPermissions({urlMode:'editor',serverAllowsEdit:true,serverSharedProgress:false,authenticatedUserId:'coach'}).canEdit,true);
  assert.equal(sharedPermissions({urlMode:'editor',serverAllowsEdit:true,serverSharedProgress:false,authenticatedUserId:null}).canEdit,false);
});
test('no loads should be rendered when server strips progress and sessions', () => {
  assert.equal(sharedPermissions({urlMode:'viewer',serverAllowsEdit:false,serverSharedProgress:false}).canSeeSets,false);
});
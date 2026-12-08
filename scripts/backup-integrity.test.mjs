import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeManifest,verifyManifest,findManifest} from './backup-integrity.mjs';

test('manifest verifies an actual SQL and storage fixture, detects tampering, extra and missing files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'tf-backup-test-'));
 try{
  await mkdir(join(root,'database'));await mkdir(join(root,'storage'));
  await writeFile(join(root,'database','data.sql'),'select 42;');
  await writeFile(join(root,'storage','synthetic.jpg'),Buffer.from([255,216,255,217]));
  assert.equal((await writeManifest(root,{synthetic:true})).files,2);
  assert.equal(await findManifest(root),root);
  assert.equal((await verifyManifest(root)).files,2);
  await writeFile(join(root,'storage','synthetic.jpg'),'changed');
  await assert.rejects(verifyManifest(root),/alterados/);
  await writeFile(join(root,'storage','synthetic.jpg'),Buffer.from([255,216,255,217]));
  await writeFile(join(root,'extra'),'unexpected');
  await assert.rejects(verifyManifest(root),/adicionais/);
  await rm(join(root,'extra'));await rm(join(root,'database','data.sql'));
  await assert.rejects(verifyManifest(root),/ausentes/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('manifest refuses symlinks rather than following private paths',{skip:process.platform==='win32'},async()=>{
 const root=await mkdtemp(join(tmpdir(),'tf-backup-test-'));
 try{await writeFile(join(root,'data'),'fixture');await symlink(join(root,'data'),join(root,'link'));await assert.rejects(writeManifest(root),/links simbólicos/);}
 finally{await rm(root,{recursive:true,force:true});}
});

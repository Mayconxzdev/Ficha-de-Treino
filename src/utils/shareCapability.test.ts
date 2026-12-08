import { test } from 'node:test';import {strict as assert} from 'node:assert';
import {freshShareToken,hashShareToken,makeShareUrl,readShareHash} from './shareCapability';
test('cada convite recebe chave imprevisível de 256 bits, não reusada',()=>{
 const a=freshShareToken(),b=freshShareToken();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);
 assert.equal(readShareHash('#share='+a)?.mode,'viewer');assert.equal(readShareHash('#coach='+a)?.mode,'editor');
 assert.equal(readShareHash('#coach=hello'),null);
});
test('links mantêm token no hash e SHA256 é determinístico',async()=>{
 const a=freshShareToken();const h=await hashShareToken(a);assert.match(h,/^[a-f0-9]{64}$/);assert.notEqual(h,a);
 assert.equal(h,await hashShareToken(a));assert.match(makeShareUrl(a,'viewer','https://treinoficha.netlify.app'),/^https:\/\/treinoficha\.netlify\.app\/#share=/);
 assert.throws(()=>makeShareUrl('oops','viewer','https://foo.bar'));
});
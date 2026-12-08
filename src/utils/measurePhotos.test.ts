import { test } from 'node:test';import {strict as assert} from 'node:assert';
import {validateBodyPhoto,bodyPhotoPath} from './measurePhotos';
test('valida tipos e limite de fotos pessoais',()=>{
 assert.doesNotThrow(()=>validateBodyPhoto({type:'image/jpeg',size:2_000_000}));
 assert.throws(()=>validateBodyPhoto({type:'image/svg+xml',size:100}));
 assert.throws(()=>validateBodyPhoto({type:'image/png',size:9_000_000}));
});
test('o caminho da imagem é sempre restrito ao proprietário',()=>{
 const u='1d625806-f538-47d1-9ef8-f65c798c6baa';const ph='86c4f5f7-8052-44dd-a339-877800d67b22';
 assert.equal(bodyPhotoPath(u,'measure-20261208',ph),`${u}/measure-20261208/${ph}.jpg`);
 assert.throws(()=>bodyPhotoPath('../invasion','measure-20261208',ph));
});
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { nextSplitCode } from './splitNaming';
test('nova divisão segue de A a F e G, independente do total',()=>{
  const splits='ABCDE'.split('').map(c=>({code:`Treino ${c}`}));
  assert.equal(nextSplitCode(splits),'Treino F');
  assert.equal(nextSplitCode([...splits,{code:'Treino F'}]),'Treino G');
});
test('uso de nomes próprios não impede próxima letra',()=>{
  assert.equal(nextSplitCode([{code:'Full body'},{code:'Treino A'}]),'Treino B');
});
test('após Z, continua AA',()=>{
  const split='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c=>({code:`Treino ${c}`}));
  assert.equal(nextSplitCode(split),'Treino AA');
});
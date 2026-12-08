import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {secondsRemaining} from './clock.ts';
test('timer uses real elapsed time after a phone wakes up',()=>{
 const deadline=Date.UTC(2026,11,8,10,0,0)+90000;
 assert.equal(secondsRemaining(deadline,deadline-89000),89);
 assert.equal(secondsRemaining(deadline,deadline-1250),2);
 assert.equal(secondsRemaining(deadline,deadline+8000),0);
});
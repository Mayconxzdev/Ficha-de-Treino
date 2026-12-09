import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFrameIndices,isTrustedGymGif} from './gymGifFrames';
test('poster and sequence sampling stay within actual GIF frames',()=>{
 assert.deepEqual(sampleFrameIndices(0),[]);
 assert.deepEqual(sampleFrameIndices(1),[0]);
 assert.deepEqual(sampleFrameIndices(3),[0,1,2]);
 assert.deepEqual(sampleFrameIndices(40,1),[0]);
 const seq=sampleFrameIndices(40);assert.equal(seq.length,6);assert.ok(seq.every((x,i)=>x<40&&(i===0||x>seq[i-1])));
});
test('only pinned GIF paths may be decoded',()=>{
 const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
 assert.equal(isTrustedGymGif(base+'abs/air-bike.gif'),true);
 for(const x of [base+'../bad.gif',base+'abs/a.gif?x=1',base+'abs/a.svg','https://example.org/abs/a.gif'])assert.equal(isTrustedGymGif(x),false);
});

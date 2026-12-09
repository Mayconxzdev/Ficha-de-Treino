import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProfile,canSubmitAssessment,readAssessmentHash} from '../../supabase/functions/_shared/assessmentProfile';
test('assessment schema rejects unknown keys, invalid values, minors and missing screening',()=>{
 assert.equal(parseProfile({goal:'muscle',days:3,screening:'unknown'})?.days,3);
 for(const bad of [null,[],{diagnosis:'private'},{days:0},{days:'3'},{adult:true},{screening:'none',__proto__:null,foo:'bar'}])assert.equal(parseProfile(bad),null);
 assert.equal(canSubmitAssessment({adult:'no',screening:'none'}),false);
 assert.equal(canSubmitAssessment({adult:'yes'}),false);
 assert.equal(canSubmitAssessment({adult:'yes',screening:'unknown'}),true);
 assert.equal(readAssessmentHash('#assessment='+'a'.repeat(64)),'a'.repeat(64));
 assert.equal(readAssessmentHash('#assessment=wrong'),null);
});

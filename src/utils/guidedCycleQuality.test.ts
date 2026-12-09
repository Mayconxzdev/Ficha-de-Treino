import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDraft} from '../features/guidedCreation/engine';
import {getPrescription} from './trainingPrescription';

test('inexperienced lifters receive a compact repeatable plan rather than 30 random movements',async()=>{
 const {plan,minutes}=await generateDraft({adult:'yes',screening:'none',goal:'muscle',experience:'new',days:3,minutes:45,place:'gym'});
 assert.equal(plan.splits.length,3);
 assert.ok(plan.splits.every(s=>s.exercises.length<=7),'Use a compact set of movement patterns');
 assert.ok(minutes<=45);
 const first=new Set(plan.splits[0].exercises.map(e=>e.templateId));
 const second=new Set(plan.splits[1].exercises.map(e=>e.templateId));
 const common=[...first].filter(id=>second.has(id));
 assert.ok(common.length>=4,'Preserve movement familiarity on early training days');
});
test('explicit conditioning preference creates real timed and editable aerobic work only when it fits',async()=>{
 const p={adult:'yes' as const,screening:'none' as const,experience:'regular' as const,goal:'fitness' as const,days:3,minutes:90,place:'gym' as const,cardio:'yes' as const};
 const selected=await generateDraft(p);
 const cardio=selected.plan.splits.flatMap(s=>s.exercises).filter(e=>e.prescription?.metric==='cardio');
 assert.equal(cardio.length,3);
 assert.ok(cardio.every(e=>e.prescription?.endCondition?.type==='time' && e.prescription.endCondition.seconds>=600));
 assert.ok(cardio.every(e=>getPrescription(e).metric==='cardio'));
 assert.ok(selected.minutes<=90);
 const optOut=await generateDraft({...p,cardio:'none'});
 assert.ok(optOut.plan.splits.every(s=>s.exercises.every(e=>e.prescription?.metric!=='cardio')));
 const short=await generateDraft({...p,minutes:20});
 assert.ok(short.minutes<=20,'Never overflow available duration');
});
test('sex and stature are not silently inferred as prescription settings',async()=>{
 const requested={adult:'yes' as const,screening:'none' as const,experience:'new' as const,days:3,minutes:60,place:'gym' as const,goal:'health' as const};
 const draft=await generateDraft(requested);
 assert.ok(draft.plan.splits.every(s=>s.exercises.every(e=>!e.weightKg)));
 assert.equal(draft.reviewRequired,true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDraft,screeningStatus,profileTemplates,type Profile} from '../features/guidedCreation/engine';
import {validateTrainerPlan} from '../trainer/planUtils';
test('missing, minor and restriction screening fail closed',async()=>{
 for(const p of [{},{adult:'no',screening:'none'},{adult:'yes',screening:'review'},{adult:'yes',screening:'unknown'}] as Profile[]){assert.equal(screeningStatus(p),'review');await assert.rejects(generateDraft(p),/triagem/)}
});
test('guided template plans preserve existing plan contract and unique identities',async()=>{
 for(const t of profileTemplates){const {plan}=await generateDraft({...t.profile,adult:'yes',screening:'none'});assert.ok(validateTrainerPlan(plan),t.id);assert.ok(plan.splits.every(s=>s.exercises.length>=3));const ex=plan.splits.flatMap(s=>s.exercises);assert.equal(new Set(ex.map(e=>e.id)).size,ex.length);assert.ok(ex.every(e=>!e.weightKg));}
});
test('all guided profile combinations produce valid conservative plans',async()=>{
 for(const place of ['gym','dumbbells','home'] as const)for(const experience of ['new','return','regular'] as const)for(const days of [1,2,3,4,5,6])for(const minutes of [20,30,45,60])for(const goal of ['muscle','strength','fitness','health'] as const)for(const focus of ['balanced','upper','lower'] as const){
 const d=await generateDraft({adult:'yes',screening:'none',place,experience,days,minutes,goal,focus});assert.ok(validateTrainerPlan(d.plan));assert.ok(d.days<=days);assert.ok(d.minutes<=minutes);assert.ok(d.plan.splits.flatMap(s=>s.exercises).every(e=>!e.weightKg));assert.ok(d.plan.splits.every(s=>s.exercises.length>=3));if(place==='home')assert.ok(d.plan.splits.flatMap(s=>s.exercises).every(e=>e.equipment==='Peso corporal'));if(experience!=='regular')assert.ok(d.days<=3);
 }
});

test('dumbbell drafts do not assume a bench and lower focus starts with lower split',async()=>{
 const d=await generateDraft({adult:'yes',screening:'none',place:'dumbbells',experience:'regular',days:4,minutes:45,focus:'lower'});
 assert.equal(d.plan.splits[0].title,'Inferior');
 const ids=d.plan.splits.flatMap(s=>s.exercises.map(e=>e.templateId));
 assert.ok(!ids.includes('remada-serrote'));
 assert.ok(!ids.includes('desenvolvimento-halteres'));
 assert.ok(ids.includes('gymgif:upper-back/dumbbell-bent-over-row'));
});

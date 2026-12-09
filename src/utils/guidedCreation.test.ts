import test from 'node:test';
import assert from 'node:assert/strict';
import {generateDraft,screeningStatus,profileTemplates,type Profile} from '../features/guidedCreation/engine';
import {validateTrainerPlan} from '../trainer/planUtils';
import {parseProfile} from '../../supabase/functions/_shared/assessmentProfile';

test('screening and malformed profiles always fail closed',async()=>{
 for(const p of [{},{adult:'no',screening:'none'},{adult:'yes',screening:'review'},{adult:'yes',screening:'unknown'}] as Profile[]){assert.equal(screeningStatus(p),'review');await assert.rejects(generateDraft(p),/triagem/);}
 for(const p of [{adult:'yes',screening:'none',goals:['muscle','muscle']},{adult:'yes',screening:'none',focusGroups:['chest','chest']},{adult:'yes',screening:'none',days:9},{adult:'yes',screening:'none',minutes:400},{adult:'yes',screening:'none',diagnosis:'secret'}])assert.equal(parseProfile(p),null);
});
test('guide accepts distinct combinations and long training availability',()=>{
 const p={adult:'yes',screening:'none',goals:['muscle','fitness'],focusGroups:['shoulders','back','chest'],minutes:150,days:6,equipment:['machine','dumbbells','cable']};
 assert.deepEqual(parseProfile(p),p);
 assert.equal(parseProfile({...p,goals:['muscle','fitness','strength']}),null);
 assert.equal(parseProfile({...p,minutes:241}),null);
});
test('templates remain editable, valid and preserve separate IDs',async()=>{
 for(const t of profileTemplates){const {plan,minutes}=await generateDraft({...t.profile,adult:'yes',screening:'none'});assert.ok(validateTrainerPlan(plan),t.id);assert.ok(minutes<=(t.profile.minutes??45));const all=plan.splits.flatMap(s=>s.exercises);assert.equal(new Set(all.map(e=>e.id)).size,all.length);assert.ok(all.every(e=>!e.weightKg));}
});
test('guided profile matrix respects time, equipment and safety across schedules',async()=>{
 let cases=0;
 for(const place of ['gym','dumbbells','home'] as const)for(const experience of ['new','return','regular'] as const)
 for(const days of [1,2,3,4,5,6,7])for(const minutes of [20,30,45,60,75,90,120,180,240])
 for(const goal of ['muscle','strength','fitness','health'] as const)for(const focus of ['balanced','upper','lower'] as const){
  const d=await generateDraft({adult:'yes',screening:'none',place,experience,days,minutes,goal,focus});
  assert.ok(validateTrainerPlan(d.plan),place+' '+experience+' '+days+' '+minutes);
  assert.equal(d.days,days);
  assert.ok(d.minutes<=minutes);
  for(const split of d.plan.splits){assert.ok(split.exercises.length>=1);assert.equal(new Set(split.exercises.map(e=>e.templateId)).size,split.exercises.length);assert.ok(split.exercises.every(e=>!e.weightKg));if(place==='home')assert.ok(split.exercises.every(e=>e.equipment==='Peso corporal'));}
  if(experience==='new'&&days>3)assert.ok(d.plan.splits.some(s=>s.title==='Recuperação ativa'));
  cases++;
 }
 console.log('validated guided profiles:',cases);
});
test('focused 5-day gym and 4-day dumbbell plans reflect answers',async()=>{
 const p:Profile={adult:'yes',screening:'none',experience:'regular',place:'gym',days:5,minutes:100,goals:['muscle','strength'],focusGroups:['shoulders','back']};
 const gym=await generateDraft(p);
 assert.deepEqual(gym.plan.splits.map(s=>s.title),['Push · empurrar','Pull · puxar','Legs · pernas','Parte superior','Parte inferior']);
 assert.ok((gym.plan.goal??'').includes(' + '));
 const dumb=await generateDraft({adult:'yes',screening:'none',experience:'regular',place:'dumbbells',days:4,minutes:75,focusGroups:['legs','glutes']});
 assert.equal(dumb.plan.splits[0].title,'Parte inferior');
 assert.ok(dumb.plan.splits.flatMap(s=>s.exercises).some(e=>e.templateId==='gymgif:upper-back/dumbbell-bent-over-row'));
 assert.ok(dumb.plan.splits.flatMap(s=>s.exercises).every(e=>['Halteres','Peso corporal'].includes(e.equipment??'')));
});
test('restricted gym equipment never silently prescribes unavailable machines',async()=>{
 const d=await generateDraft({adult:'yes',screening:'none',experience:'regular',place:'gym',days:3,minutes:90,equipment:['dumbbells','bodyweight']});
 assert.ok(d.plan.splits.flatMap(s=>s.exercises).every(e=>['Halteres','Peso corporal'].includes(e.equipment??'')));
});


test('skipped optional questions do not invalidate the client-side draft',async()=>{
 const d=await generateDraft({adult:'yes',screening:'none',goal:undefined,goals:undefined,place:undefined,minutes:undefined,focusGroups:undefined});
 assert.ok(validateTrainerPlan(d.plan));
 assert.equal(d.days,3);assert.ok(d.notes.length>=3);
});

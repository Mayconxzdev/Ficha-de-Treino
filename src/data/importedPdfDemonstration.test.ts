import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {parseWorkoutText} from '../utils/workoutParser';
import {resolveDemonstration} from './exerciseDemonstrations';
import {resolveExerciseAnimation} from './exerciseMedia';
import {resolveContinuousMotion} from './exerciseMotion';

// Exact exercise names and prescriptions transcribed from the five-day PDF fixture.
// No personal identifiers are retained in this regression test.
const pdfText=`
Treino A - Push
1 -- Aquecimento --
2 Mobilidade de ombro com bastão 3x15 15"
3 Supino Reto 1x15 + 1x12 15" Leve e progressiva
4 -- Treino --
5 Supino reto 4x5 3'
6 Crucifixo na máq. braços estendidos 3x12 2'
7 Abdução dos ombros HBC 3x8-10 2'
8 Desenvolvimento dos ombros na máq. 3x12-10-8 2'
9 Tríceps testa no banco HBW 3x10-8-6 2'
10 Tríceps francês na polia 3x8 1'
11 Abdominal remador (tabata) 20s - 8x 10s
12 Corrida em HIIT 4 tiros de 1min 3min entre os tiros

Treino B - Pull
1 -- Aquecimento --
2 Pendurada passiva na barra 2x30" 30"
3 Puxada fechada na máq. 1x15 + 1x12 1'
4 -- Treino --
5 Puxada fechada na máq. 4x5 3'
6 Remada curvada pron. aberta na máq. 3x12 2'
7 Pulldown com barra W na polia alta 3x12-10-8 2'
8 Crucifixo invertido tronco fletido HBC 3x8-10 2'
9 Rosca direta HBM 3x8-10 2'
10 Rosca scott HBH 3x8 2'
11 Rosca concentrada 3x8-10 1'
12 Corrida continua 1x25 12 ou 10km/h

Treino C - Legs
1 -- Aquecimento --
2 Mob. de quadril - Along. de psoas semi ajoelhado
3 Agachamento no smith 1x15 + 1x12 1'
4 -- Treino --
5 Agachamento no smith 4x5 3'
6 Cadeira extensora unilateral 3x12 2'
7 Stiff HBL 5x15-12-10-8-6 3'
8 Cadeira adutora 3x12 2'
9 Flexão plantar sentado na máq. 5x12 2'
10 Abdominal canoa isométrico (tabata) 20s - 8x 10s

Treino D - Upper
1 -- Aquecimento --
2 Mob. de ombro c/ bastão 3x15 30"
3 Pendurada passiva na barra 3x20" 30"
4 -- Treino --
5 Barra fixa (Cluster sets) 3x(5+5+5) 10" entre reps e 3'
6 Supino inclinado HBC 4x12-10-8-6 3'
7 Remada alta HBM 3x6 2'
8 Rosca scott na máq. 3x8-10 2'
9 Barras paralelas 3x máx. 3'
10 Corrida em HIIT 4 tiros de 1min 3min entre os tiros

Treino E - Lower
1 -- Aquecimento --
2 Agachamento no Hack 1x15 + 1x12 1'
3 -- Treino --
4 Agachamento no rack 4x5 3'
5 Afundo HBC 3x8 2'
6 Cadeira abdutora 3x8-10 2'
7 Flexão de joelhos em pé na máq. 3x10-12 2'
8 Flexão plantar no smith 4x12 1'
9 Prancha lateral 4x25" 1'
10 Abd. supra curto 4x25 45s
`;

test('the actual five-day PDF exercise list imports with complete, equipment-compatible visual coverage',()=>{
 const parsed=parseWorkoutText(pdfText,{source:'pdf'});
 assert.equal(parsed.plan.splits.length,5,'All five training days must be retained');
 assert.equal(parsed.totalExercises,44,'All 44 exercise rows must be retained');
 const unmatched=parsed.plan.splits.flatMap(s=>s.exercises.filter(e=>!e.templateId).map(e=>({split:s.code,name:e.name,phase:e.phase})));
 console.log('PDF_UNMATCHED_EXERCISES',JSON.stringify(unmatched));
 assert.equal(parsed.matchedVisuals,44,'Every imported exercise must resolve to a catalog item: '+JSON.stringify(unmatched));
 const phases={warmup:0,workout:0,cooldown:0};
 for(const split of parsed.plan.splits){
  assert.ok(split.exercises.length>0,split.code+' is empty');
  for(const exercise of split.exercises){
   const phase=exercise.phase??'workout';
   phases[phase]=(phases[phase]??0)+1;
   const demo=resolveDemonstration(exercise);
   const anatomy=resolveExerciseAnimation(exercise);
   const motion=resolveContinuousMotion(exercise);
   const urls=[demo.singleIllustration,...demo.illustrations,...demo.manualFrames,...demo.photos,...demo.videoFrames,...(anatomy?.frameUrls??[])].filter((x):x is string=>Boolean(x));
   assert.ok(demo.gif||demo.video||urls.length||anatomy||motion,split.code+' / '+exercise.name+' has no visual');
   if(demo.match){
    assert.equal(demo.match.id,exercise.templateId,'Wrong exercise mapping for '+exercise.name);
    if(exercise.equipment){
     const equipmentMatches=demo.match.equipment===exercise.equipment||demo.match.compatibleEquipment?.includes(exercise.equipment);
     assert.ok(equipmentMatches,split.code+' / '+exercise.name+' equipment mismatch: '+exercise.equipment+' vs '+demo.match.equipment);
    }
   }
   for(const url of urls)if(url.startsWith('/'))assert.ok(existsSync('public'+url),split.code+' / '+exercise.name+' missing '+url);
  }
 }
 assert.ok(phases.warmup>0,'Warm-up/mobility exercises must be retained');
 console.log('PDF_FICHA_EXACT_AUDIT',JSON.stringify({splits:parsed.plan.splits.length,exercises:parsed.totalExercises,matchedVisuals:parsed.matchedVisuals,phases}));
});

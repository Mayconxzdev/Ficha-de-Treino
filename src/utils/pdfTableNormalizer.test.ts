import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeStructuredPdfTables} from './pdfTableNormalizer';
import {parseWorkoutText} from './workoutParser';
const pages=[
 'ABC CLÁSSICO — HIPERTROFIA\nCALENDÁRIO / DISTRIBUIÇÃO\nSEG A | Peito + tríceps peito + braços\nLEGENDAS\nFICHAS SINTÉTICAS',
 'TREINO 01 / A | Peito e tríceps\nGrupos: peito, braços\nID Movimento Séries Reps Descanso Método\nA01 Supino reto com barra 3 8–12 75 s Convencional\nA02 Supino inclinado com halteres 3 8–12 75 s Convencional\nTREINO 02 / B | Costas\nID Movimento Séries Reps Descanso Método\nB01 Remada baixa sentada 3 8–12 75 s Convencional',
 'GALERIA VISUAL / POSIÇÕES ILUSTRATIVAS\nSupino reto com barra Supino inclinado com halteres'
];
test('table import preserves splits, exercise count, target sets/reps and skips calendar/gallery',()=>{
 const normalized=normalizeStructuredPdfTables(pages);
 assert.ok(normalized);
 const result=parseWorkoutText(normalized!,{source:'pdf'});
 assert.equal(result.plan.splits.length,2);
 assert.equal(result.totalExercises,3);
 assert.equal(result.warnings.length,0);
 assert.deepEqual(result.plan.splits.map(s=>s.exercises.length),[2,1]);
 assert.equal(result.plan.splits[0].exercises[0].sets,3);
 assert.equal(result.plan.splits[0].exercises[0].reps,'8-12');
 assert.equal(result.plan.splits[0].exercises[0].restSeconds,75);
 assert.ok(!normalized!.includes('GALERIA'));
});
test('unknown table row must prompt manual review instead of inventing a prescription',()=>{
 const txt=normalizeStructuredPdfTables(['TREINO 01 / A | Força\nID Movimento Séries Reps Descanso Método\nA01 Levantamento 1 top + 3 5-10 TOP SET 120-180s']);
 assert.ok(txt?.includes('Conferir:'));
 const p=parseWorkoutText(txt!,{source:'pdf'});
 assert.equal(p.totalExercises,0);
 assert.ok(p.warnings.some(x=>x.includes('Não foi possível interpretar')));
});
test('unrelated PDF text and ordinary pasted workouts retain original behavior',()=>{
 assert.equal(normalizeStructuredPdfTables(['TREINO A - Peito\nSupino reto 3x12 60s']),null);
 assert.equal(parseWorkoutText('TREINO A\nSupino reto 3x12 60s').totalExercises,1);
});
test('RIR upper/lower table keeps the original choice range visible and separates divisions',()=>{
 const text=normalizeStructuredPdfTables([
 'TREINO 01 / Upper 1 | Ênfase horizontal\nExercício Volume Meta RIR Carga Pausa\nFlexão de braços 3–4 6–10 2 ____ kg 90 s',
 'TREINO 02 / Lower 1 | Ênfase anterior\nExercício Volume Meta RIR Carga Pausa\nAgachamento búlgaro 3–4 6–10 2 ____ kg 90 s'
 ]);
 assert.ok(text);
 const result=parseWorkoutText(text!,{source:'pdf'});
 assert.equal(result.plan.splits.length,2);
 assert.equal(result.totalExercises,2);
 assert.equal(result.plan.splits[0].exercises[0].sets,3);
 assert.equal(result.plan.splits[0].exercises[0].reps,'6-10');
 assert.equal(result.plan.splits[0].exercises[0].restSeconds,90);
 assert.equal(result.warnings.length,2);
});
test('advanced protocols retain actionable annotations and mandatory review',()=>{
 const examples=[
 ['TREINO 01 / A | Força','Exercício Mini-sets Séries Pausa Tipo','Cadeira extensora (2+2+2) 4 20 s intra Cluster 2+2+2'],
 ['TREINO 01 / A | Circuito','Ordem Estação Reps Rondas Janela','A01 Dead bug 6 rep Voltas ESTAÇÃO 1'],
 ['TREINO 01 / A | Potência','Ordem Exercício Blocos Reps Protocolo Intervalo','A01 Agachamento livre 1 top + 3 5–10 TOP SET @8 + back-off 120–180 s']
 ];
 for(const [header,cols,exercise] of examples){
  const txt=normalizeStructuredPdfTables([header+'\n'+cols+'\n'+exercise]);
  assert.ok(txt?.includes('Conferir:'),cols);
  const result=parseWorkoutText(txt!,{source:'pdf'});
  assert.equal(result.totalExercises,1);
  assert.ok(result.warnings.length>=1);
 }
});
test('tempo and paired sets retain their technique labels',()=>{
 const txt=normalizeStructuredPdfTables(['TREINO 01 / A | Superior\nRef Exercício Séries Reps Cadência Pausa\nA01 Barra fixa assistida 3 8–12 4-1-2-0 75 s\nTREINO 02 / B | Antagonista\nPar Exercício Rodadas Meta Pausa Agrupamento\nA1 Peck deck 3 10–12 0 s BI-SET A\nA2 Barra fixa assistida 3 10–12 90 s após par BI-SET A']);
 assert.ok(txt);
 const r=parseWorkoutText(txt!,{source:'pdf'});
 assert.equal(r.totalExercises,3);
 assert.equal(r.plan.splits.length,2);
 assert.equal(r.plan.splits[0].exercises[0].prescription?.tempo,'4-1-2-0');
 assert.ok(r.plan.splits[1].exercises.every(x=>x.sets===3));
});

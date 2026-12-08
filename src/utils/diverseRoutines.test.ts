import assert from 'node:assert/strict';
import test from 'node:test';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import { getExerciseGifUrl, PHOTO_ONLY_TEMPLATES } from '../data/exerciseGifs';
import { buildPracticalGuide, inferMovementPattern } from './exerciseInterpreter';
import { decodeSharedPlan, encodeSharedPlan } from './shareLink';
import { parseWorkoutText } from './workoutParser';

test('Ficha 1 — Hipertrofia Feminina (Glúteos/Inferiores/Superiores por dia da semana)', () => {
  const sheet = `
Aluna: Mariana Oliveira
Objetivo: Glúteos e hipertrofia
Ciclo: 6 semanas

SEGUNDA-FEIRA - Glúteos e Posteriores
Aquecimento
Mobilidade de quadril psoas 2x30s 15s
Treino principal
Agachamento sumô com halter 4x12 90s
Elevação pélvica na máquina 4x 15-12-10-8 2 min
Glúteo na polia 4x15 cada lado 45s
Glúteo 4 apoios com caneleira 3x15 45s
Cadeira abdutora 3x15 (Drop-set na última) 60s
Escada simulador 20 min

QUARTA - Superiores e Abdômen
Voador inverso 3x15 60s
Elevação lateral na polia 3x12 60s
Tríceps coice com halter 3x12 60s
Puxada fechada supinada 3x12 75s
Abdominal bicicleta 3x20 45s

SEXTA-FEIRA - Quadríceps e Cardio
Agachamento búlgaro 3x10 cada perna 90s
Subida no banco (Step-up) 3x12/lado 60s
Panturrilha no Leg Press 4x15 45s
Caminhada inclinada na esteira 25 min inclinação 10%
`;

  const result = parseWorkoutText(sheet);
  assert.equal(result.plan.studentName, 'Mariana Oliveira');
  assert.equal(result.plan.goal, 'Glúteos e hipertrofia');
  assert.equal(result.plan.cycle, '6 semanas');
  assert.equal(result.plan.splits.length, 3);
  assert.deepEqual(
    result.plan.splits.map((s) => s.code),
    ['Segunda', 'Quarta', 'Sexta']
  );

  const byName = (needle: string) => {
    const found = result.plan.splits
      .flatMap((s) => s.exercises)
      .find((ex) => ex.name.toLowerCase().includes(needle.toLowerCase()));
    assert.ok(found, `Expected exercise matching "${needle}"`);
    return found;
  };

  assert.equal(byName('sumô').templateId, 'agachamento-sumo');
  // Máquina e barra não são a mesma execução: nunca mostrar vídeo de barra para a máquina.
  assert.equal(byName('pélvica').templateId, undefined);
  assert.equal(byName('Glúteo na polia').templateId, 'gluteo-polia');
  assert.equal(byName('4 apoios').templateId, 'gluteo-quatro-apoios');
  assert.equal(byName('abdutora').templateId, 'cadeira-abdutora');
  assert.equal(byName('Escada').templateId, 'escada-simulador');
  assert.equal(byName('Voador inverso').templateId, 'voador-inverso');
  assert.equal(byName('Elevação lateral na polia').templateId, 'elevacao-lateral-polia');
  assert.equal(byName('Tríceps coice').templateId, 'triceps-coice');
  assert.equal(byName('Abdominal bicicleta').templateId, 'abdominal-bicicleta');
  assert.equal(byName('búlgaro').templateId, 'agachamento-bulgaro');
  assert.equal(byName('Subida no banco').templateId, 'subida-banco');
  assert.equal(byName('Panturrilha no Leg Press').templateId, 'panturrilha-leg-press');
  assert.equal(byName('Caminhada inclinada').templateId, 'caminhada-inclinada');

  // Verify dynamic practical guides (not hardcoded to Maycon's numbers)
  const hipThrust = byName('pélvica');
  assert.equal(hipThrust.name, 'Elevação pélvica na máquina');
  assert.equal(
    (hipThrust.explanations ?? []).some((t) => /cad[eê]ncia/i.test(t.term)),
    false,
    'Pyramid 15-12-10-8 must never falsely trigger Cadência (12-10)'
  );
  const hipThrustGuide = buildPracticalGuide(hipThrust);
  assert.match(hipThrustGuide.whatToDo, /15 → 12 → 10 → 8/);

  const abductor = byName('abdutora');
  assert.match(abductor.notes ?? '', /drop-set/i);
  assert.match(buildPracticalGuide(abductor).whatToDo, /reduza a carga/i);

  const gluteCable = byName('Glúteo na polia');
  assert.match(getExerciseGifUrl(gluteCable) ?? '', /cable-standing-hip-extension\.gif/);
  assert.match(buildPracticalGuide(gluteCable).whatToDo, /unilateral/i);

  const stairs = byName('Escada');
  assert.equal(stairs.name, 'Escada simulador');
  assert.equal(stairs.reps, '20 min');
  assert.match(getExerciseGifUrl(stairs) ?? '', /walking-on-stepmill\.gif/);
  assert.match(buildPracticalGuide(stairs).whatToDo, /20 min/);
});

test('Ficha 2 — Bodybuilding Clássico (Upper/Lower + Pirâmide decrescente, Cluster custom, Rosca 21, FST-7, RPE, RIR, Cadência)', () => {
  const sheet = `
Aluno: Rafael Mendes | Objetivo: Hipertrofia avançada

UPPER A - Peito, Costas e Braços
Aquecimento
Manguito rotador externo na polia 2x15 30s
Supino declinado barra 1x20 + 1x15 + 1x10 30s
Treino principal
Supino declinado com barra 4x 8-10-12-15 2 min
Pullover com halter no banco 3x12 75s
Barra fixa supinada 4x(3+3+3) Cluster 15s entre blocos e 2 min
Remada cavalinho 7x10 FST-7 30s
Desenvolvimento Arnold 3x10 RPE 8 90s
Rosca inclinada no banco 45 3x10 (Rest-pause) 90s
Rosca 21 com barra W 3x21 60s
Rosca inversa barra 3x12 60s
Flexão de punho com halteres 3x15 45s
Tríceps banco 3x máx. 60s

LOWER A - Força e Posterior
Agachamento frontal 4x6 Cadência 3-1-1-0 3 min
Levantamento terra sumô 4x5 RIR 2 3 min
Bom dia com barra 3x10 90s
`;

  const result = parseWorkoutText(sheet);
  assert.equal(result.plan.studentName, 'Rafael Mendes');
  assert.equal(result.plan.goal, 'Hipertrofia avançada');
  assert.equal(result.plan.splits.length, 2);
  assert.deepEqual(
    result.plan.splits.map((s) => s.code),
    ['Upper A', 'Lower A']
  );

  const all = result.plan.splits.flatMap((s) => s.exercises);
  const byName = (needle: string, phase?: 'warmup' | 'workout') => {
    const found = all.find(
      (ex) =>
        ex.name.toLowerCase().includes(needle.toLowerCase()) &&
        (!phase || ex.phase === phase)
    );
    assert.ok(found, `Expected exercise matching "${needle}"`);
    return found;
  };

  assert.equal(byName('Manguito').templateId, 'manguito-externo');
  assert.equal(byName('Pullover').templateId, 'pullover-banco');
  assert.equal(byName('Barra fixa supinada').templateId, 'barra-fixa-supinada');
  assert.equal(byName('cavalinho').templateId, 'remada-cavalinho');
  assert.equal(byName('Arnold').templateId, 'desenvolvimento-arnold');
  assert.equal(byName('Rosca inclinada').templateId, 'rosca-inclinada');
  assert.equal(byName('Rosca inversa').templateId, 'rosca-inversa');
  assert.equal(byName('Flexão de punho').templateId, 'flexao-punho');
  assert.equal(byName('Tríceps banco').templateId, 'triceps-banco');
  assert.equal(byName('Agachamento frontal').templateId, 'agachamento-frontal');
  assert.equal(byName('terra sumô').templateId, 'terra-sumo');
  assert.equal(byName('Bom dia').templateId, 'bom-dia');

  // Dynamic 3-stage warmup (NOT hardcoded 15 + 12)
  const warmupBench = byName('Supino declinado', 'warmup');
  assert.equal(warmupBench.sets, 3);
  assert.equal(warmupBench.prescriptionLabel, '1x20 + 1x15 + 1x10');
  const warmGuide = buildPracticalGuide(warmupBench);
  assert.match(warmGuide.whatToDo, /1×20/);
  assert.match(warmGuide.whatToDo, /1×10/);

  // Descending pyramid (8-10-12-15 -> start heavy, reduce weight)
  const decBench = byName('Supino declinado', 'workout');
  const decGuide = buildPracticalGuide(decBench);
  assert.match(decGuide.whatToDo, /Sequência de repetições/i);
  assert.match(decGuide.whatToDo, /Registre a carga por série/i);

  // Dynamic Cluster 4x(3+3+3) with 15s and 2 min (ZERO mention of 5+5+5 or barra fixa)
  const clusterChin = byName('Barra fixa supinada');
  assert.equal(clusterChin.sets, 4);
  assert.equal(clusterChin.restSeconds, 120);
  const clusterGuide = buildPracticalGuide(clusterChin);
  assert.match(clusterGuide.whatToDo, /3 reps → 15" → 3 reps → 15" → 3 reps/);
  assert.match(clusterGuide.whatToDo, /totalizando 9 reps/);
  assert.doesNotMatch(clusterGuide.whatToDo, /5 reps/);
  assert.doesNotMatch(clusterGuide.intensityCue, /barra fixa/i);

  // FST-7, Rosca 21, RPE 8, Cadência 3-1-1-0, RIR 2
  assert.match(buildPracticalGuide(byName('cavalinho')).whatToDo, /FST-7/i);
  assert.match(buildPracticalGuide(byName('Rosca 21')).whatToDo, /7 reps da metade inferior/i);
  assert.match(buildPracticalGuide(byName('Arnold')).intensityCue, /RPE 8/i);
  assert.match(buildPracticalGuide(byName('Agachamento frontal')).rhythmCue, /3-1-1-0/);
  assert.match(buildPracticalGuide(byName('terra sumô')).intensityCue, /RIR 2/i);
});

test('Ficha 3 — Calistenia, Funcional & Cardio (Full Body sem nome do aluno)', () => {
  const sheet = `
FULL BODY A - Funcional e Condicionamento
Polichinelo 3x45s 15s
Burpee EMOM 10 min
Escalador 4x30s 20s
Kettlebell Swing 4x15 60s
Roda abdominal 3x10 60s
Dead Bug 3x12 cada lado 45s
Abdominal giro russo 3x20 45s
Caminhada do fazendeiro 3x40s 90s
Pular corda 8 tiros de 30s 30s entre tiros HIIT
Flexão de braços AMRAP 5 min

FULL BODY B - Aeróbico
Bicicleta ergométrica 30 min
Elíptico 25 min
`;

  const result = parseWorkoutText(sheet);
  // Must NEVER default to Maycon Ferreira!
  assert.equal(result.plan.studentName, 'Ficha personalizada');
  assert.equal(result.plan.splits.length, 2);

  const all = result.plan.splits.flatMap((s) => s.exercises);
  const byName = (needle: string) => {
    const found = all.find((ex) =>
      ex.name.toLowerCase().includes(needle.toLowerCase())
    );
    assert.ok(found, `Expected exercise matching "${needle}"`);
    return found;
  };

  assert.equal(byName('Polichinelo').templateId, 'polichinelo');
  assert.equal(byName('Burpee').templateId, 'burpee');
  assert.equal(byName('Escalador').templateId, 'escalador');
  assert.equal(byName('Kettlebell Swing').templateId, 'kettlebell-swing');
  assert.equal(byName('Roda abdominal').templateId, 'roda-abdominal');
  assert.equal(byName('Dead Bug').templateId, 'dead-bug');
  assert.equal(byName('giro russo').templateId, 'abdominal-giro-russo');
  assert.equal(byName('fazendeiro').templateId, 'farmers-walk');
  assert.equal(byName('Pular corda').templateId, 'pular-corda');
  assert.equal(byName('Bicicleta ergométrica').templateId, 'bike-ergometrica');
  assert.equal(byName('Elíptico').templateId, 'eliptico');

  // Verify EMOM, AMRAP, and dynamic 30s HIIT (never hardcoded "No minuto do tiro")
  assert.match(buildPracticalGuide(byName('Burpee')).whatToDo, /EMOM/i);
  assert.match(buildPracticalGuide(byName('Flexão')).whatToDo, /AMRAP/i);
  const ropeGuide = buildPracticalGuide(byName('Pular corda'));
  assert.match(ropeGuide.whatToDo, /30s/);
  assert.doesNotMatch(ropeGuide.intensityCue, /No minuto do tiro/i);

  // Verify real cardio machine GIFs
  assert.match(getExerciseGifUrl(byName('Bicicleta ergométrica')) ?? '', /stationary-bike/);
  assert.match(getExerciseGifUrl(byName('Elíptico')) ?? '', /elliptical/);
  assert.match(getExerciseGifUrl(byName('Burpee')) ?? '', /burpee\.gif/);
  assert.match(getExerciseGifUrl(byName('Roda abdominal')) ?? '', /wheel-rollerout\.gif/);
});

test('Ficha 4 — Edge cases, exercícios desconhecidos (sem falso positivo) e round-trip de compartilhamento', () => {
  const sheet = `
Aluno: Lucas Pereira
TREINO A - Misto e Personalizado
Agachamento Goblet 3 séries de 15 repetições Desc: 1'30"
Exercício X99 especial na polia 3x12 60s
Equilíbrio no bosu 3x30s 45s
`;

  const result = parseWorkoutText(sheet);
  assert.equal(result.plan.studentName, 'Lucas Pereira');
  assert.equal(result.totalExercises, 3);

  const [goblet, unknownCable, unknownBosu] = result.plan.splits[0].exercises;
  assert.equal(goblet.templateId, 'agachamento-goblet');
  assert.equal(goblet.sets, 3);
  assert.equal(goblet.reps, '15');
  assert.equal(goblet.restSeconds, 90);

  // CRITICAL: Unrecognized exercises with "polia" or unknown words must NEVER falsely match triceps or show bench press!
  assert.equal(unknownCable.templateId, undefined);
  assert.equal(inferMovementPattern(unknownCable), null);
  assert.equal(getExerciseGifUrl(unknownCable), null);

  assert.equal(unknownBosu.templateId, undefined);
  assert.equal(inferMovementPattern(unknownBosu), null);
  assert.equal(getExerciseGifUrl(unknownBosu), null);

  // Share link round-trip preserves everything cleanly
  const token = encodeSharedPlan(result.plan);
  const decoded = decodeSharedPlan(token);
  assert.ok(decoded);
  assert.equal(decoded.studentName, 'Lucas Pereira');
  assert.equal(decoded.splits[0].exercises.length, 3);
  assert.equal(decoded.splits[0].exercises[0].templateId, 'agachamento-goblet');
  assert.equal(decoded.splits[0].exercises[1].templateId, undefined);
});

test('Every catalog exercise has accurate visuals and zero hardcoded Maycon-specific numbers in steps/tips', () => {
  for (const tpl of EXERCISE_CATALOG) {
    const joined = `${tpl.steps.join(' ')} ${tpl.tip}`;
    assert.doesNotMatch(joined, /10 a 12 km\/h|25 minutos|nos 4 tiros|no ritmo do Tabata|\(4x5\)/i, `Catalog template ${tpl.id} still has hardcoded routine text`);

    const gif = getExerciseGifUrl({
      id: tpl.id,
      templateId: tpl.id,
      name: tpl.name,
      sets: 3,
      reps: '10',
      restSeconds: 60,
      imagePaths: tpl.imagePaths,
      gifPath: tpl.gifPath,
    });
    if (PHOTO_ONLY_TEMPLATES.has(tpl.id)) {
      assert.equal(gif, null);
      assert.ok(tpl.imagePaths && tpl.imagePaths.length === 2);
    } else {
      assert.ok(gif && gif.endsWith('.gif'), `Missing verified GIF for catalog template ${tpl.id}`);
    }
  }
});
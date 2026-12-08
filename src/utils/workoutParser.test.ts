import test from 'node:test';
import assert from 'node:assert/strict';
import { matchCatalogExercise, parseWorkoutText } from './workoutParser';

test('matchCatalogExercise matches accented and abbreviated Brazilian gym names', () => {
  assert.equal(matchCatalogExercise('Supino Reto Barra')?.id, 'supino-reto-barra');
  assert.equal(matchCatalogExercise('Peck Deck')?.id, 'crucifixo-maquina');
  assert.equal(matchCatalogExercise('Puxada Frente Aberta')?.id, 'puxada-aberta');
  assert.equal(matchCatalogExercise('Leg Press 45°')?.id, 'leg-press-45');
  assert.equal(matchCatalogExercise('Elevação Lateral Halter')?.id, 'elevacao-lateral');
  assert.equal(matchCatalogExercise('Rosca Martelo')?.id, 'rosca-martelo');
  assert.equal(matchCatalogExercise('Agachamento Livre')?.id, 'agachamento-livre');
});

test('parseWorkoutText parses multi-split personal trainer text with sets, reps, rest, and weights', () => {
  const raw = `
    TREINO A - Peito e Tríceps
    1. Supino Reto Barra 4x10 90s 25kg
    2. Supino Inclinado Halteres 3x12 1'15"
    3. Tríceps Corda 3 x 12-15 60s

    TREINO B - Costas e Bíceps
    Puxada Frente 4x10 90s
    Remada Baixa Triângulo 3x12 60s
    Rosca Direta Barra 3x10 60s
  `;

  const result = parseWorkoutText(raw, { source: 'text' });
  assert.equal(result.plan.splits.length, 2);
  assert.equal(result.totalExercises, 6);
  assert.equal(result.matchedVisuals, 6);

  const treinoA = result.plan.splits[0];
  assert.equal(treinoA.code, 'Treino A');
  assert.equal(treinoA.title, 'Peito e Tríceps');
  assert.equal(treinoA.exercises[0].sets, 4);
  assert.equal(treinoA.exercises[0].reps, '10');
  assert.equal(treinoA.exercises[0].restSeconds, 90);
  assert.equal(treinoA.exercises[0].weightKg, '');
  assert.equal(treinoA.exercises[0].prescribedLoad, '25 kg');
  assert.equal(treinoA.exercises[1].restSeconds, 75);
  assert.equal(treinoA.exercises[2].reps, '12-15');
});

test('parseWorkoutText handles single-split raw list without explicit Treino header', () => {
  const raw = `
    Agachamento livre 4x8 120s
    Cadeira extensora 3x15 60s
  `;
  const result = parseWorkoutText(raw);
  assert.equal(result.plan.splits.length, 1);
  assert.equal(result.plan.splits[0].code, 'Treino A');
  assert.equal(result.plan.splits[0].exercises.length, 2);
  assert.equal(result.plan.splits[0].exercises[0].restSeconds, 120);
});

test('parseWorkoutText parses complex personal trainer PDF tables with Aquecimento, Pyramids, Cluster sets, Tabata, HIIT, and Drop-set/Bi-set', () => {
  const raw = `
    Ficha de Treino - Carlos Silva
    Objetivo: Hipertrofia Ciclo: 8 semanas
    Treino A - Push
    1 -- Aquecimento --
    2 Supino reto 1x15 + 1x12 1'
    3 -- Treino --
    4 Supino reto 4x5 3'
    5 Tríceps testa HBW 3x10-8-6 1'
    6 Flexão de braços 3x máx. 1'
    7 Cadeira extensora (Drop-set) 4x12-10-8-6 90s

    Treino B - Pull
    1 Barra fixa (Cluster sets) 3x(5+5+5) 10" entre reps e 3' entre séries
    2 Abdominal canoa (Tabata) 20s - 8x 10"
    3 Corrida HIIT 4 tiros de 1min 1' leve 12 ou 10km/h
    4 Remada serrote unilateral (Rest-pause) 3x12 60s
  `;

  const result = parseWorkoutText(raw, { source: 'pdf' });
  assert.equal(result.plan.studentName, 'Carlos Silva');
  assert.equal(result.plan.goal, 'Hipertrofia');
  assert.equal(result.plan.splits.length, 2);

  const splitA = result.plan.splits[0];
  assert.equal(splitA.exercises[0].phase, 'warmup');
  assert.equal(splitA.exercises[0].sets, 2);
  assert.deepEqual(splitA.exercises[0].setLabels, ['15', '12']);

  assert.equal(splitA.exercises[1].phase, 'workout');
  assert.equal(splitA.exercises[1].sets, 4);
  assert.equal(splitA.exercises[1].reps, '5');
  assert.equal(splitA.exercises[1].restSeconds, 180);

  assert.equal(splitA.exercises[2].sets, 3);
  assert.deepEqual(splitA.exercises[2].setLabels, ['10', '8', '6']);
  assert.ok(splitA.exercises[2].explanations?.some((e) => e.term === 'HBW'));

  assert.equal(splitA.exercises[3].sets, 3);
  assert.equal(splitA.exercises[3].reps, 'máx.');

  assert.equal(splitA.exercises[4].sets, 4);
  assert.deepEqual(splitA.exercises[4].setLabels, ['12', '10', '8', '6']);
  assert.ok(splitA.exercises[4].explanations?.some((e) => /Drop-set/i.test(e.term)));

  const splitB = result.plan.splits[1];
  assert.equal(splitB.exercises[0].sets, 3);
  assert.equal(splitB.exercises[0].restSeconds, 180);
  assert.ok(splitB.exercises[0].explanations?.some((e) => /Cluster/i.test(e.term)));

  assert.equal(splitB.exercises[1].sets, 8);
  assert.equal(splitB.exercises[1].restSeconds, 10);
  assert.ok(splitB.exercises[1].explanations?.some((e) => /Tabata/i.test(e.term)));

  assert.equal(splitB.exercises[2].sets, 4);
  assert.match(splitB.exercises[2].prescribedLoad ?? '', /12 ou 10km\/h/i);

  assert.ok(splitB.exercises[3].explanations?.some((e) => /Rest-pause/i.test(e.term)));
  assert.ok(splitB.exercises[3].explanations?.some((e) => /Unilateral/i.test(e.term)));
});


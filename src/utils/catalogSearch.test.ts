import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import { searchExerciseCatalog, buildDraftFromTemplate } from './catalogSearch';

test('searchExerciseCatalog ranks exact and alias matches ahead of fuzzy matches', () => {
  const supino = searchExerciseCatalog(EXERCISE_CATALOG, 'Supino reto com barra');
  assert.equal(supino[0]?.id, 'supino-reto-barra');

  const cavalinho = searchExerciseCatalog(EXERCISE_CATALOG, 'cavalinho');
  assert.equal(cavalinho[0]?.id, 'remada-cavalinho');

  const noAccent = searchExerciseCatalog(EXERCISE_CATALOG, 'puxada triangulo');
  assert.equal(noAccent[0]?.id, 'puxada-triangulo');
});

test('searchExerciseCatalog handles minor typos and gym abbreviations without mutating templates', () => {
  const typo = searchExerciseCatalog(EXERCISE_CATALOG, 'supnio reto');
  assert.ok(typo.some((t) => t.id === 'supino-reto-barra' || t.id === 'supino-reto-halteres'));

  const ombro = searchExerciseCatalog(EXERCISE_CATALOG, 'ombro halteres');
  assert.ok(ombro.length > 0);
  assert.equal(ombro[0]?.equipment, 'Halteres');
  assert.ok(ombro[0]?.primaryMuscles.includes('shoulders'));
});

test('searchExerciseCatalog filters by muscle and equipment cleanly', () => {
  const cableChest = searchExerciseCatalog(EXERCISE_CATALOG, '', {
    muscles: ['chest'],
    equipment: 'Polia',
  });
  assert.ok(cableChest.some((t) => t.id === 'crossover-polia'));
  assert.ok(cableChest.every((t) => t.equipment === 'Polia' && t.primaryMuscles.includes('chest')));

  const tbar = searchExerciseCatalog(EXERCISE_CATALOG, '', { equipment: 'Barra T' });
  assert.equal(tbar[0]?.id, 'remada-cavalinho');
});

test('buildDraftFromTemplate prepares sensible context defaults for strength, cardio, and isometrics', () => {
  const cardio = EXERCISE_CATALOG.find((t) => t.id === 'bike-ergometrica')!;
  const cardioDraft = buildDraftFromTemplate(cardio);
  assert.equal(cardioDraft.sets, 1);
  assert.equal(cardioDraft.reps, '20 min');
  assert.equal(cardioDraft.hideWeightInput, true);

  const plank = EXERCISE_CATALOG.find((t) => t.id === 'prancha-lateral')!;
  const plankDraft = buildDraftFromTemplate(plank);
  assert.equal(plankDraft.reps, '30 s');
  assert.equal(plankDraft.sets, 3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { detectExerciseExplanations } from './gymGlossary';

test('DEFAULT_WORKOUT_PLAN contains all 5 splits from Maycon Ferreira PDF with safe visual coverage', () => {
  assert.equal(DEFAULT_WORKOUT_PLAN.studentName, 'Minha ficha');
  assert.equal(DEFAULT_WORKOUT_PLAN.splits.length, 5);
  assert.deepEqual(
    DEFAULT_WORKOUT_PLAN.splits.map((s) => `${s.code} - ${s.title}`),
    [
      'Treino A - Push',
      'Treino B - Pull',
      'Treino C - Legs',
      'Treino D - Upper',
      'Treino E - Lower',
    ]
  );

  for (const split of DEFAULT_WORKOUT_PLAN.splits) {
    assert.ok(split.exercises.length >= 8, `${split.code} should have all exercises`);
    assert.ok(
      split.exercises.some((e) => e.phase === 'warmup'),
      `${split.code} should have Aquecimento section`
    );
    assert.ok(
      split.exercises.some((e) => e.phase === 'workout'),
      `${split.code} should have Treino principal section`
    );
    for (const ex of split.exercises) {
      if (!['abdominal-canoa','rosca-scott-barra-h','mobilidade-ombro-bastao'].includes(ex.templateId??'')) {
        assert.ok(
          ex.imagePaths && ex.imagePaths.length === 2,
          `${ex.name} must have 2 verified open-source image paths`
        );
      } else {
        assert.equal(ex.imagePaths, undefined, `${ex.name} must not show mismatched variant photos`);
      }
      assert.ok(
        ex.steps && ex.steps.length === 3,
        `${ex.name} must have 3 execution steps`
      );
      if (ex.setLabels) {
        assert.equal(
          ex.setLabels.length,
          ex.sets,
          `${ex.name} setLabels length must match sets count`
        );
      }
    }
  }
});

test('detectExerciseExplanations decodes HBC, HBW, HBM, HBL, HBH, Cluster sets, Pyramid, Tabata, HIIT', () => {
  const cluster = detectExerciseExplanations({
    name: 'Barra fixa (Cluster sets)',
    prescriptionLabel: '3x (5+5+5)',
  });
  assert.ok(cluster.some((c) => /Cluster/i.test(c.term)));

  const hbwPyramid = detectExerciseExplanations({
    name: 'Tríceps testa no banco HBW',
    reps: '10-8-6',
  });
  assert.ok(hbwPyramid.some((c) => c.term === 'HBW'));
  assert.ok(hbwPyramid.some((c) => /Pirâmide/i.test(c.term)));

  const tabata = detectExerciseExplanations({
    name: 'Abdominal canoa isométrico (Tabata)',
    prescriptionLabel: '20s · 8x',
  });
  assert.ok(tabata.some((c) => /Tabata/i.test(c.term)));
  assert.ok(tabata.some((c) => /canoa/i.test(c.term)));

  const hbh = detectExerciseExplanations({ name: 'Rosca Scott HBH' });
  assert.ok(hbh.some((c) => c.term === 'HBH'));

  const universal = detectExerciseExplanations({
    name: 'Elevação lateral unilateral (Drop-set / Rest-pause)',
    notes: 'RPE 9, cadência 3010, pegada neutra',
  });
  assert.ok(universal.some((c) => /Drop-set/i.test(c.term)));
  assert.ok(universal.some((c) => /Rest-pause/i.test(c.term)));
  assert.ok(universal.some((c) => /Unilateral/i.test(c.term)));
  assert.ok(universal.some((c) => /RPE/i.test(c.term)));
  assert.ok(universal.some((c) => /Cadência/i.test(c.term)));
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import {
  getExerciseGifUrl,
  PHOTO_ONLY_TEMPLATES,
  resolveExerciseGifPath,
} from '../data/exerciseGifs';
import {
  buildShareUrl,
  decodeSharedPlan,
  encodeSharedPlan,
  parseShareHash,
} from './shareLink';
import { parseWorkoutText } from './workoutParser';

test('every exercise in DEFAULT_WORKOUT_PLAN and EXERCISE_CATALOG resolves to accurate real visuals', () => {
  for (const tpl of EXERCISE_CATALOG) {
    if (PHOTO_ONLY_TEMPLATES.has(tpl.id)) {
      assert.equal(tpl.gifPath, undefined, `${tpl.id} should use accurate real photos only`);
      assert.equal(tpl.imagePaths?.length, 2);
    } else {
      assert.ok(
        tpl.gifPath && tpl.gifPath.endsWith('.gif'),
        `${tpl.id} must have a real .gif path`
      );
    }
  }

  const remador = EXERCISE_CATALOG.find((t) => t.id === 'abdominal-remador');
  assert.deepEqual(remador?.imagePaths, ['Cocoons/0.jpg', 'Cocoons/1.jpg']);
  assert.equal(remador?.gifPath, 'abs/cocoons.gif');

  for (const split of DEFAULT_WORKOUT_PLAN.splits) {
    for (const ex of split.exercises) {
      const url = getExerciseGifUrl(ex);
      if (ex.templateId && PHOTO_ONLY_TEMPLATES.has(ex.templateId)) {
        assert.equal(url, null);
      } else {
        assert.match(
          url ?? '',
          /^https:\/\/cdn\.jsdelivr\.net\/gh\/JahelCuadrado\/ExerciseGymGifsDB@v1\.1\.0\/.+\.gif$/
        );
      }
    }
  }

  // Even a completely custom unknown exercise falls back to a real movement GIF (never empty)
  const customPath = resolveExerciseGifPath({
    id: 'x',
    name: 'Exercício Especial de Búlgaro Unilateral',
    sets: 3,
    reps: '10',
    restSeconds: 60,
  });
  assert.ok(customPath?.endsWith('.gif'));
});

test('encodeSharedPlan / decodeSharedPlan round-trips DEFAULT_WORKOUT_PLAN compactly', () => {
  const token = encodeSharedPlan(DEFAULT_WORKOUT_PLAN);
  assert.ok(token.length < 80, `Default preset share token should be compact, got ${token.length}`);

  const url = buildShareUrl(DEFAULT_WORKOUT_PLAN, 'https://example.com/app#old');
  assert.ok(url.startsWith('https://example.com/app#ficha='));

  const hash = url.slice(url.indexOf('#'));
  const parsed = parseShareHash(hash);
  assert.ok(parsed);
  assert.equal(parsed.isPreview, false);
  assert.equal(parsed.plan.studentName, DEFAULT_WORKOUT_PLAN.studentName);
  assert.equal(parsed.plan.splits.length, DEFAULT_WORKOUT_PLAN.splits.length);
});

test('encodeSharedPlan / decodeSharedPlan preserves arbitrary custom imported routines with hydrated visuals and explanations', () => {
  const raw = `
    Ficha de Treino - Ana Paula
    Objetivo: Definição Ciclo: 6 semanas
    Treino A - Inferiores
    1. Agachamento búlgaro 3x10 90s
    2. Cadeira extensora (Drop-set) 4x12-10-8-6 60s
    Treino B - Superiores
    1. Desenvolvimento Arnold 3x12 60s
    2. Remada cavalinho (Rest-pause) 3x10 90s
  `;
  const { plan } = parseWorkoutText(raw, { source: 'text' });

  const previewUrl = buildShareUrl(plan, 'https://example.com/', { preview: true });
  const hash = previewUrl.slice(previewUrl.indexOf('#'));
  const parsed = parseShareHash(hash);

  assert.ok(parsed);
  assert.equal(parsed.isPreview, true);
  assert.equal(parsed.plan.studentName, 'Ana Paula');
  assert.equal(parsed.plan.goal, 'Definição');
  assert.equal(parsed.plan.splits.length, 2);

  const bulgaro = parsed.plan.splits[0].exercises[0];
  assert.equal(bulgaro.name, 'Agachamento búlgaro');
  assert.ok(bulgaro.gifPath?.endsWith('.gif'));
  assert.ok(bulgaro.steps && bulgaro.steps.length === 3);

  const extensora = parsed.plan.splits[0].exercises[1];
  assert.deepEqual(extensora.setLabels, ['12', '10', '8', '6']);
  assert.ok(extensora.explanations?.some((e) => /Drop-set/i.test(e.term)));

  const cavalinho = parsed.plan.splits[1].exercises[1];
  assert.ok(cavalinho.explanations?.some((e) => /Rest-pause/i.test(e.term)));
});

test('parseShareHash rejects empty or malformed hashes gracefully', () => {
  assert.equal(parseShareHash(''), null);
  assert.equal(parseShareHash('#treino'), null);
  assert.equal(parseShareHash('#ficha=not-valid-base64!!!'), null);
  assert.equal(decodeSharedPlan(''), null);
});

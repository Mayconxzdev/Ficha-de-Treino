import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { buildPracticalGuide, inferMovementPattern } from './exerciseInterpreter';
import type { WorkoutExercise } from '../types/workout';

function makeEx(partial: Partial<WorkoutExercise> & { name: string }): WorkoutExercise {
  return {
    id: 'test-ex',
    sets: 3,
    reps: '12',
    restSeconds: 60,
    primaryMuscles: ['chest'],
    secondaryMuscles: [],
    steps: ['Passo 1', 'Passo 2', 'Passo 3'],
    ...partial,
  };
}

test('inferMovementPattern maps every exercise in DEFAULT_WORKOUT_PLAN to a valid pattern', () => {
  const validPatterns = new Set([
    'bench_press',
    'chest_fly',
    'shoulder_press',
    'lateral_raise',
    'rear_delt_fly',
    'triceps_skullcrusher',
    'triceps_overhead',
    'triceps_pushdown',
    'pulldown',
    'row',
    'upright_row',
    'biceps_curl',
    'squat',
    'lunge',
    'hinge',
    'leg_extension',
    'leg_curl',
    'hip_abduction',
    'calf_raise',
    'core_crunch',
    'isometric_hold',
    'mobility',
    'cardio_run',
  ]);

  for (const split of DEFAULT_WORKOUT_PLAN.splits) {
    for (const ex of split.exercises) {
      const pattern = inferMovementPattern(ex);
      assert.ok(pattern !== null && validPatterns.has(pattern), `Unexpected pattern "${pattern}" for ${ex.name}`);
      const guide = buildPracticalGuide(ex);
      assert.ok(guide.whatToDo.length > 25, `Guide whatToDo too short for ${ex.name}`);
      assert.ok(guide.intensityCue.length > 15, `Guide intensityCue too short for ${ex.name}`);
      assert.ok(guide.rhythmCue.length > 15, `Guide rhythmCue too short for ${ex.name}`);
    }
  }
});

test('inferMovementPattern recognizes arbitrary custom Brazilian gym exercise names', () => {
  assert.equal(inferMovementPattern(makeEx({ name: 'Supino Inclinado Máquina' })), 'bench_press');
  assert.equal(inferMovementPattern(makeEx({ name: 'Peck Deck Voador' })), 'chest_fly');
  assert.equal(inferMovementPattern(makeEx({ name: 'Desenvolvimento Arnold' })), 'shoulder_press');
  assert.equal(inferMovementPattern(makeEx({ name: 'Elevação Lateral na Polia' })), 'lateral_raise');
  assert.equal(inferMovementPattern(makeEx({ name: 'Face Pull Corda' })), 'rear_delt_fly');
  assert.equal(inferMovementPattern(makeEx({ name: 'Tríceps Testa Barra W' })), 'triceps_skullcrusher');
  assert.equal(inferMovementPattern(makeEx({ name: 'Tríceps Francês Unilateral' })), 'triceps_overhead');
  assert.equal(inferMovementPattern(makeEx({ name: 'Tríceps Corda Polia Alta' })), 'triceps_pushdown');
  assert.equal(inferMovementPattern(makeEx({ name: 'Puxada Frente Supinada' })), 'pulldown');
  assert.equal(inferMovementPattern(makeEx({ name: 'Remada Serrote Unilateral' })), 'row');
  assert.equal(inferMovementPattern(makeEx({ name: 'Encolhimento de Ombros' })), 'upright_row');
  assert.equal(inferMovementPattern(makeEx({ name: 'Rosca Concentrada Halter' })), 'biceps_curl');
  assert.equal(inferMovementPattern(makeEx({ name: 'Agachamento Hack 45' })), 'squat');
  assert.equal(inferMovementPattern(makeEx({ name: 'Agachamento Búlgaro' })), 'lunge');
  assert.equal(inferMovementPattern(makeEx({ name: 'Elevação Pélvica Barra' })), 'hinge');
  assert.equal(inferMovementPattern(makeEx({ name: 'Cadeira Extensora' })), 'leg_extension');
  assert.equal(inferMovementPattern(makeEx({ name: 'Mesa Flexora' })), 'leg_curl');
  assert.equal(inferMovementPattern(makeEx({ name: 'Cadeira Abdutora' })), 'hip_abduction');
  assert.equal(inferMovementPattern(makeEx({ name: 'Gêmeos em Pé Máquina' })), 'calf_raise');
  assert.equal(inferMovementPattern(makeEx({ name: 'Abdominal Supra no Solo' })), 'core_crunch');
  assert.equal(inferMovementPattern(makeEx({ name: 'Prancha Isométrica' })), 'isometric_hold');
  assert.equal(inferMovementPattern(makeEx({ name: 'Alongamento Psoas' })), 'mobility');
  assert.equal(inferMovementPattern(makeEx({ name: 'HIIT Esteira 4 tiros' })), 'cardio_run');
});

test('buildPracticalGuide adapts explanations to strength, hypertrophy, pyramid, cluster, warmup, Tabata, HIIT, Drop-set, Bi-set, Rest-pause, and max reps', () => {
  const strength = buildPracticalGuide(makeEx({ name: 'Supino reto', sets: 4, reps: '5', restSeconds: 180 }));
  assert.match(strength.whatToDo, /força/i);
  assert.match(strength.whatToDo, /4×5/);

  const hypertrophy = buildPracticalGuide(makeEx({ name: 'Crucifixo', sets: 3, reps: '12', restSeconds: 60 }));
  assert.match(hypertrophy.whatToDo, /hipertrofia/i);

  const pyramid = buildPracticalGuide(makeEx({ name: 'Tríceps testa HBW', sets: 3, reps: '10-8-6', restSeconds: 60 }));
  assert.match(pyramid.whatToDo, /Pirâmide/i);
  assert.match(pyramid.whatToDo, /10 → 8 → 6/);

  const warmup = buildPracticalGuide(makeEx({ name: 'Supino reto', sets: 2, reps: '15 + 12', prescriptionLabel: '1x15 + 1x12', phase: 'warmup' }));
  assert.match(warmup.whatToDo, /Aquecimento/i);

  const cluster = buildPracticalGuide(makeEx({ name: 'Barra fixa (Cluster sets)', sets: 3, reps: '5+5+5', prescriptionLabel: '3x (5+5+5)', restLabel: '10s entre reps e 3 min', restSeconds: 180 }));
  assert.match(cluster.whatToDo, /mini-blocos/i);
  assert.match(cluster.whatToDo, /10s/);

  const tabata = buildPracticalGuide(makeEx({ name: 'Abdominal canoa (Tabata)', sets: 8, reps: '20s', prescriptionLabel: '20s · 8x', restSeconds: 10 }));
  assert.match(tabata.whatToDo, /Tabata/i);

  const hiit = buildPracticalGuide(makeEx({ name: 'Corrida HIIT', sets: 4, reps: '1 min forte', restLabel: '1 min leve', restSeconds: 60 }));
  assert.match(hiit.whatToDo, /4 blocos/i);

  const dropSet = buildPracticalGuide(makeEx({ name: 'Cadeira extensora (Drop-set)', sets: 3, reps: '12', restSeconds: 60 }));
  assert.match(dropSet.whatToDo, /20–30%/i);

  const biSet = buildPracticalGuide(makeEx({ name: 'Rosca direta (Bi-set)', sets: 3, reps: '12', restSeconds: 60 }));
  assert.match(biSet.whatToDo, /exercício par/i);

  const restPause = buildPracticalGuide(makeEx({ name: 'Puxada frente (Rest-pause)', sets: 3, reps: '10', restSeconds: 90 }));
  assert.match(restPause.whatToDo, /10–15 segundos/i);

  const maxReps = buildPracticalGuide(makeEx({ name: 'Flexão de braços', sets: 3, reps: 'máx.', restSeconds: 60 }));
  assert.match(maxReps.whatToDo, /máximo de repetições/i);

  const unilateral = buildPracticalGuide(makeEx({ name: 'Remada serrote unilateral', sets: 3, reps: '12', restSeconds: 60 }));
  assert.match(unilateral.whatToDo, /unilateral/i);
});

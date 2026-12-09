import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExerciseTemplate } from '../types/workout';
import { catalogIdentity, catalogIssues, mergeCatalogs } from './catalogRegistry';
import { EXERCISE_CATALOG } from './exerciseCatalog';
import { convertOpenExercise } from './extendedCatalog';

const variant = (id: string, englishName: string, equipment: ExerciseTemplate['equipment']): ExerciseTemplate => ({
  id, name: englishName, englishName, equipment, aliases: [], primaryMuscles: ['chest'],
  secondaryMuscles: [], steps: ['Prepare-se', 'Execute', 'Retorne'], tip: '',
});

test('same movement and equipment from another dataset is shown once, curated guide wins', () => {
  const curated = variant('supino-reto-barra', 'Barbell Bench Press', 'Barra');
  const imported = variant('open:Barbell_Bench_Press', 'Barbell Bench Press', 'Barra');
  assert.deepEqual(mergeCatalogs([curated], [imported]), [curated]);
  assert.equal(catalogIdentity(curated), catalogIdentity(imported));
});

test('variations by equipment and bench angle stay distinct', () => {
  const barbell = variant('barbell-flat', 'Barbell Bench Press', 'Barra');
  const dumbbell = variant('dumbbell-flat', 'Barbell Bench Press', 'Halteres');
  const incline = variant('barbell-incline', 'Barbell Incline Bench Press', 'Barra');
  assert.equal(mergeCatalogs([barbell], [dumbbell, incline]).length, 3);
});

test('duplicate external IDs and duplicate external canonical variants are dropped', () => {
  const a = variant('open:abc', 'Dumbbell Curl', 'Halteres');
  const b = variant('open:def', 'Dumbbell Curl', 'Halteres');
  assert.deepEqual(mergeCatalogs([], [a, a, b]), [a]);
});

test('source with unknown equipment cannot be presented as a verified visual', () => {
  assert.equal(convertOpenExercise({id:'UnknownEquipment',name:'Example',equipment:'magnetic-flying-chair',images:['Example/0.jpg']}), null);
  assert.equal(convertOpenExercise({id:'MissingEquipment',name:'Example',images:['Example/0.jpg']}), null);
});

test('curated catalog has stable IDs and safe image paths', () => {
  assert.deepEqual(catalogIssues(EXERCISE_CATALOG), []);
});

test('extended catalog pairs PT-BR translation with free-exercise-db images and English alias', () => {
  const converted = convertOpenExercise(
    {
      id: '3_4_Sit-Up',
      name: '3/4 Sit-Up',
      equipment: 'body only',
      primaryMuscles: ['abdominals'],
      images: ['3_4_Sit-Up/0.jpg', '3_4_Sit-Up/1.jpg'],
      instructions: ['Lie down on the floor.'],
    },
    {
      id: '3_4_Sit-Up',
      name: 'Abdominal 3/4',
      instructions: ['Deite-se no chão com os joelhos flexionados.'],
    }
  );
  assert.ok(converted);
  assert.equal(converted.name, 'Abdominal 3/4');
  assert.equal(converted.englishName, '3/4 Sit-Up');
  assert.deepEqual(converted.aliases, ['3/4 Sit-Up']);
  assert.deepEqual(converted.steps, ['Deite-se no chão com os joelhos flexionados.']);
});

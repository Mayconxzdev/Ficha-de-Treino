import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPhotoFrame, photoStageLabel } from './photoSequence';
import { convertOpenExercise } from '../data/extendedCatalog';
import { getExerciseImageUrls } from '../data/exerciseCatalog';

test('multiple source photos are preserved in their exact order, without inventing a gif', () => {
  const exercise = convertOpenExercise({ id: 'verified_three', name: 'Example', equipment: 'barbell', images: ['Example/0.jpg', 'Example/1.jpg', 'Example/2.jpg'], instructions: ['Setup','Move','Control','Return'] });
  assert.ok(exercise);
  assert.equal(exercise.imagePaths?.length, 3);
  assert.equal(getExerciseImageUrls(exercise.imagePaths)?.length, 3);
  assert.equal(exercise.gifPath, undefined);
  assert.equal(exercise.steps.length, 4);
});
test('step labels and looping support 1, 2 and 4 source images', () => {
  assert.equal(photoStageLabel(0, 1), 'Posição estática');
  assert.equal(photoStageLabel(0, 2), 'Posição inicial');
  assert.equal(photoStageLabel(1, 2), 'Posição final');
  assert.equal(photoStageLabel(1, 4), 'Etapa 2');
  assert.equal(photoStageLabel(2, 4), 'Etapa 3');
  assert.equal(photoStageLabel(3, 4), 'Posição final');
  assert.equal(nextPhotoFrame(3, 4), 0);
  assert.equal(nextPhotoFrame(1, 4, 6), 3);
  assert.equal(nextPhotoFrame(0, 1), 0);
});
test('unsafe photo paths are rejected without breaking the catalog', () => {
  assert.equal(getExerciseImageUrls(['A/0.jpg', '../B/1.jpg']), null);
  assert.deepEqual(getExerciseImageUrls(['A/0.jpg', 'A/0.jpg'])?.length, 1);
});
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { WorkoutPlan } from '../types/workout';
import { buildPdfFileName, generatePlanPdfBytes } from './pdfExporter';
import { extractEmbeddedPlanFromPdfBytes, extractTextFromPdfBytes } from './pdfReader';
import { encodeEmbeddedPlan, decodeEmbeddedPlan, sanitizePdfText } from './pdfPlanCodec';

test('buildPdfFileName normalizes accents and produces safe filename', () => {
  assert.equal(
    buildPdfFileName({ ...DEFAULT_WORKOUT_PLAN, studentName: 'João André — Hipertrofia!' }),
    'treinoficha-joao-andre-hipertrofia.pdf'
  );
});

test('sanitizePdfText preserves Portuguese accents while replacing unsupported symbols', () => {
  assert.equal(
    sanitizePdfText('Atenção: série → 10–12 repetições… força máxima!'),
    'Atenção: série -> 10-12 repetições... força máxima!'
  );
});

test('generatePlanPdfBytes creates valid A4 PDF with Portuguese text, strips performed weight, and roundtrips losslessly', async () => {
  const planWithPrivateLoad: WorkoutPlan = structuredClone(DEFAULT_WORKOUT_PLAN);
  planWithPrivateLoad.studentName = 'Maria Conceição';
  planWithPrivateLoad.splits[0].exercises[2].weightKg = '987.5';
  planWithPrivateLoad.splits[0].exercises[2].prescribedLoad = 'Carga moderada';

  const bytes = await generatePlanPdfBytes(planWithPrivateLoad, {
    layout: 'compact',
    trainerName: 'Prof. Carlos Eduardo',
    validity: '6 semanas',
    generalNotes: 'Manter cadência controlada e registrar apenas o que realizou.',
    createdAt: new Date('2026-12-08T12:00:00Z'),
  });

  assert.equal(new TextDecoder().decode(bytes.subarray(0, 5)), '%PDF-');
  const text = await extractTextFromPdfBytes(bytes);
  assert.match(text, /TreinoFicha/);
  assert.match(text, /Maria Concei/);
  assert.match(text, /Prof\. Carlos Eduardo/);
  assert.match(text, /Treino A - Push/);
  assert.match(text, /Treino B - Pull/);
  assert.match(text, /Puxada fechada/);
  assert.match(text, /Corrida em HIIT/);
  assert.match(text, /Carga prescrita: Carga moderada/);
  assert.equal(text.includes('987.5'), false, 'Performed weight must never appear in exported PDF');

  const reimported = await extractEmbeddedPlanFromPdfBytes(bytes);
  assert.ok(reimported, 'Embedded plan must be recovered from generated PDF');
  assert.equal(reimported.splits.length, DEFAULT_WORKOUT_PLAN.splits.length);
  assert.equal(reimported.splits[0].exercises[2].weightKg, '', 'Reimported embedded plan must not carry performed weight');
  assert.equal(reimported.splits[1].exercises.find((e) => e.id === 'b-1')?.name, 'Puxada fechada na máq.');
});

test('custom modalities (cycling power/cadence, swimming, custom field) roundtrip through PDF', async () => {
  const customPlan: WorkoutPlan = {
    id: 'plan-perfil-10',
    studentName: 'Atleta Modalidade Inédita',
    planTitle: 'Ciclismo, Natação e Tensão',
    goal: 'Condicionamento misto',
    source: 'custom',
    updatedAt: '2026-12-08T12:00:00Z',
    splits: [
      {
        id: 's1',
        code: 'Treino A',
        title: 'Misto',
        focus: 'Potência e resistência',
        exercises: [
          {
            id: 'ex-bike',
            name: 'Ciclismo indoor por potência',
            equipment: 'Cardio',
            sets: 3,
            reps: '5 min',
            restSeconds: 120,
            prescription: {
              methodName: 'Potência alvo',
              fields: [
                { id: 'power', goal: { min: '210', max: '240' } },
                { id: 'cadence', goal: { value: '90' } },
                { id: 'durationSeconds', goal: { value: '300' } },
              ],
            },
          },
          {
            id: 'ex-elastic',
            name: 'Remada com elástico calibrado',
            equipment: 'Acessório',
            sets: 3,
            reps: '12',
            restSeconds: 60,
            prescription: {
              customFields: [{ id: 'custom-tensao-n', label: 'Tensão', unit: 'N', kind: 'decimal', direction: 'higher', aggregate: 'max' }],
              fields: [
                { id: 'custom-tensao-n', goal: { value: '180' } },
                { id: 'actualReps', goal: { min: '10', max: '12' } },
              ],
            },
          },
        ],
      },
    ],
  };

  const encoded = encodeEmbeddedPlan(customPlan);
  assert.ok(encoded.startsWith('TFPLAN1:'));
  assert.ok(decodeEmbeddedPlan(encoded));

  const bytes = await generatePlanPdfBytes(customPlan, { layout: 'compact' });
  const text = await extractTextFromPdfBytes(bytes);
  assert.match(text, /Ciclismo indoor por/);
  assert.match(text, /210/);

  const recovered = await extractEmbeddedPlanFromPdfBytes(bytes);
  assert.ok(recovered);
  assert.equal(recovered.splits[0].exercises[0].prescription?.fields?.[0].id, 'power');
  assert.equal(recovered.splits[0].exercises[1].prescription?.customFields?.[0].id, 'custom-tensao-n');
});

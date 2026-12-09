import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import type { WorkoutPlan } from '../types/workout';
import { buildPdfFileName, generatePlanPdfBytes, generatePlanPdfResult } from './pdfExporter';
import { extractEmbeddedPlanFromPdfBytes, extractPagesTextFromPdfBytes, extractTextFromPdfBytes } from './pdfReader';
import { encodeEmbeddedPlan, decodeEmbeddedPlan, sanitizePdfText, sanitizePlanForExport } from './pdfPlanCodec';

test('buildPdfFileName normalizes accents and produces safe filename', () => {
  assert.equal(
    buildPdfFileName({ ...DEFAULT_WORKOUT_PLAN, studentName: 'João André — Hipertrofia!' }),
    'treinoficha-joao-andre-hipertrofia.pdf'
  );
});

test('sanitizePdfText preserves Portuguese accents while replacing unsupported symbols', () => {
  assert.equal(
    sanitizePdfText('Atenção: série → 10–12 repetições… força máxima! ≥ 10 e ≤ 20'),
    'Atenção: série -> 10-12 repetições... força máxima! >= 10 e <= 20'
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

test('sanitizePlanForExport uses prescription allowlist (strips sourceFileName and runtime properties)', () => {
  const dirty = {
    ...structuredClone(DEFAULT_WORKOUT_PLAN),
    sourceFileName: 'segredo-local.pdf',
    unexpectedRootKey: 'nao-deve-ir',
  } as WorkoutPlan & { unexpectedRootKey: string };
  dirty.splits[0].exercises[0] = {
    ...dirty.splits[0].exercises[0],
    weightKg: '110',
    gifPath: 'https://stale.example/a.gif',
  };
  const clean = sanitizePlanForExport(dirty);
  assert.equal('sourceFileName' in clean, false);
  assert.equal('unexpectedRootKey' in clean, false);
  assert.equal(clean.splits[0].exercises[0].weightKg, '');
  assert.equal('gifPath' in clean.splits[0].exercises[0], false);
});

test('single-split PDF export filters splits, customizes filename, and handles identical vs divergent targets cleanly', async () => {
  const plan: WorkoutPlan = {
    id: 'plan-pdf-split',
    studentName: 'Lucas Martins',
    planTitle: 'Condicionamento e Força',
    source: 'custom',
    updatedAt: '2026-12-08T12:00:00Z',
    splits: [
      {
        id: 'split-a',
        code: 'Treino A',
        title: 'Tabata e Pirâmide',
        focus: 'Potência',
        exercises: [
          {
            id: 'ex-tabata',
            name: 'Agachamento Tabata',
            sets: 8,
            reps: '20 s',
            restSeconds: 10,
            prescription: {
              protocol: 'tabata',
              workSeconds: 20,
              recoverySeconds: 10,
            },
          },
          {
            id: 'ex-pyr',
            name: 'Supino pirâmide',
            sets: 3,
            reps: '12/10/8',
            restSeconds: 90,
            prescription: {
              targets: [
                { target: '12', load: '60 kg' },
                { target: '10', load: '70 kg' },
                { target: '8', load: '80 kg' },
              ],
            },
          },
        ],
      },
      {
        id: 'split-b',
        code: 'Treino B',
        title: 'Costas isolado',
        focus: 'Dorsal',
        exercises: [
          { id: 'ex-b1', name: 'Remada curvada', sets: 4, reps: '10', restSeconds: 60 },
        ],
      },
    ],
  };

  const single = await generatePlanPdfResult(plan, { splitIds: ['split-a'] });
  assert.equal(single.fileName, 'treinoficha-lucas-martins-treino-a.pdf');
  assert.equal(single.embeddedTruncated, false);
  const text = await extractTextFromPdfBytes(single.bytes);
  assert.match(text, /Agachamento Tabata/);
  assert.match(text, /Supino pir/);
  assert.match(text, /Alvos:.*60 kg.*70 kg/);
  assert.equal(text.includes('Remada curvada'), false, 'Other splits must be excluded in single-split export');
  assert.equal(text.match(/20 s \/ 20 s \/ 20 s/), null, 'Identical Tabata rounds must stay compact');

  const reimported = await extractEmbeddedPlanFromPdfBytes(single.bytes);
  assert.equal(reimported?.splits.length, 1);
  assert.equal(reimported?.splits[0].id, 'split-a');
});

test('oversized plan signals embeddedTruncated instead of failing PDF generation', async () => {
  const huge: WorkoutPlan = {
    id: 'plan-huge',
    studentName: 'Teste Extenso',
    planTitle: 'Plano Muito Grande',
    source: 'custom',
    updatedAt: '2026-12-08T12:00:00Z',
    splits: Array.from({ length: 10 }, (_, sIdx) => ({
      id: `s-${sIdx}`,
      code: `Treino ${sIdx + 1}`,
      title: `Divisão ${sIdx + 1}`,
      focus: 'Geral',
      exercises: Array.from({ length: 20 }, (_, eIdx) => ({
        id: `e-${sIdx}-${eIdx}`,
        name: `Exercício detalhado número ${eIdx + 1}`,
        sets: 4,
        reps: '10-12',
        restSeconds: 60,
        notes: 'Anotação extensa de prescrição '.repeat(12),
      })),
    })),
  };

  const res = await generatePlanPdfResult(huge, { layout: 'compact' });
  assert.equal(new TextDecoder().decode(res.bytes.subarray(0, 5)), '%PDF-');
  assert.equal(res.embeddedTruncated, true);
});

test('multi-split PDF starts each workout split on its own dedicated page and labels continuations cleanly', async () => {
  const bytes5 = await generatePlanPdfBytes(DEFAULT_WORKOUT_PLAN, {
    layout: 'compact',
    createdAt: new Date('2026-12-08T12:00:00Z'),
  });
  const pages5 = await extractPagesTextFromPdfBytes(bytes5);
  assert.equal(pages5.length >= 5, true, `Expected at least 5 pages for 5 splits, got ${pages5.length}`);
  assert.equal(pages5.every((p) => p.trim().length > 0), true, 'PDF must never produce blank pages');
  assert.match(pages5[0], /Treino A - Push/);
  assert.equal(pages5[0].includes('Treino B - Pull'), false, 'Treino B must not share page 1 with Treino A');
  const idxB = pages5.findIndex((p) => p.includes('Treino B - Pull'));
  const idxC = pages5.findIndex((p) => p.includes('Treino C - Legs'));
  const idxD = pages5.findIndex((p) => p.includes('Treino D - Upper'));
  const idxE = pages5.findIndex((p) => p.includes('Treino E - Lower'));
  assert.ok(idxB > 0 && idxC > idxB && idxD > idxC && idxE > idxD, 'Every split must begin on a strictly new page');
  for (const p of pages5) {
    assert.equal(p.includes('Dados pessoais e cargas realizadas não são exibidos'), false, 'Footer must never falsely claim personal names are omitted');
  }

  // Test long split overflowing onto a continuation page + next split starting clean on the following page
  const longPlan: WorkoutPlan = {
    id: 'plan-long-split',
    studentName: 'Atleta Volume Alto',
    planTitle: 'Divisões Extensas',
    source: 'custom',
    updatedAt: '2026-12-08T12:00:00Z',
    splits: [
      {
        id: 'sp-1',
        code: 'Treino A',
        title: 'Sessão Longa',
        focus: 'Superior',
        exercises: Array.from({ length: 24 }, (_, idx) => ({
          id: `ex-long-${idx}`,
          name: `Exercício numerado ${idx + 1}`,
          sets: 3,
          reps: '12',
          restSeconds: 60,
          notes: 'Controle excêntrico de 3 segundos e respiração constante.',
        })),
      },
      {
        id: 'sp-2',
        code: 'Treino B',
        title: 'Inferior',
        focus: 'Pernas',
        exercises: [{ id: 'ex-b', name: 'Agachamento livre', sets: 4, reps: '8', restSeconds: 120 }],
      },
    ],
  };

  const longBytes = await generatePlanPdfBytes(longPlan, { layout: 'compact' });
  const longPages = await extractPagesTextFromPdfBytes(longBytes);
  assert.ok(longPages.length >= 3, 'Long Treino A + Treino B must span >= 3 pages');
  assert.match(longPages[0], /Treino A - Sess/);
  assert.match(longPages[1], /continua/);
  assert.equal(longPages[1].includes('Treino B - Inferior'), false, 'Treino B must not start on Treino A continuation page');
  const bPage = longPages.at(-1)!;
  assert.match(bPage, /Treino B - Inferior/);
  assert.ok(await extractEmbeddedPlanFromPdfBytes(longBytes), 'Long plan must remain cleanly re-importable');
});

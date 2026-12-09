import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDraft, type Profile } from '../features/guidedCreation/engine';
import { verifyGuidedPlanQuality } from './guidedPlanVerifier';

test('guided plan verifier approves persona matrix without scientific or safety inconsistencies', async () => {
  const profiles: Profile[] = [
    { goals: ['health'], experience: 'new', days: 3, minutes: 45, place: 'gym', cardio: 'light', adult: 'yes', screening: 'none' },
    { goals: ['health', 'muscle'], experience: 'return', days: 3, minutes: 45, place: 'gym', cardio: 'light', adult: 'yes', screening: 'none' },
    { goals: ['fitness', 'health'], experience: 'return', days: 3, minutes: 20, place: 'gym', cardio: 'none', adult: 'yes', screening: 'none' },
    { goals: ['muscle', 'strength'], experience: 'regular', days: 4, minutes: 150, place: 'gym', cardio: 'yes', adult: 'yes', screening: 'none' },
    { goals: ['health', 'fitness'], experience: 'new', days: 3, minutes: 30, place: 'home', cardio: 'light', adult: 'yes', screening: 'none' },
    { goals: ['muscle'], experience: 'regular', days: 5, minutes: 75, place: 'gym', focusGroups: ['chest', 'back', 'legs'], cardio: 'none', adult: 'yes', screening: 'none' },
    { goals: ['strength'], experience: 'regular', days: 4, minutes: 75, place: 'gym', equipment: ['barbell', 'dumbbells', 'machine'], cardio: 'none', adult: 'yes', screening: 'none' },
    { goals: ['fitness'], experience: 'return', days: 4, minutes: 45, place: 'dumbbells', cardio: 'yes', adult: 'yes', screening: 'none' },
    { goals: ['muscle', 'fitness'], experience: 'regular', days: 4, minutes: 60, place: 'gym', cardio: 'yes', adult: 'yes', screening: 'none' },
    { goals: ['health', 'strength'], experience: 'return', days: 2, minutes: 45, place: 'gym', equipment: ['machine', 'bodyweight'], cardio: 'light', adult: 'yes', screening: 'none' },
  ];

  for (const profile of profiles) {
    const draft = await generateDraft(profile);
    const issues = verifyGuidedPlanQuality(profile, draft);
    assert.deepEqual(issues, [], `Issues for ${JSON.stringify(profile)}: ${JSON.stringify(issues)}`);
  }
});

test('home and dumbbell plans now cover pulling/triceps movements and optional conditioning within budget', async () => {
  const homeDraft = await generateDraft({
    goals: ['health', 'fitness'],
    experience: 'new',
    days: 3,
    minutes: 45,
    place: 'home',
    cardio: 'yes',
    adult: 'yes',
    screening: 'none',
  });
  const homeTemplates = new Set(homeDraft.plan.splits.flatMap((s) => s.exercises.map((e) => e.templateId)));
  assert.ok(homeDraft.plan.splits.every((s) => s.exercises.every((e) => e.equipment === 'Peso corporal')));
  assert.ok(
    [...homeTemplates].some((id) => id?.includes('upper-back/') || id?.includes('triceps/')),
    'Home draft must include upper-back or triceps bodyweight coverage'
  );
  assert.ok(
    homeDraft.plan.splits.some((s) => s.exercises.some((e) => e.prescription?.metric === 'cardio')),
    'Home draft should include conditioning when requested and time allows'
  );
  assert.ok(homeDraft.minutes <= 45);
});

import type { WorkoutExercise, WorkoutPlan } from '../types/workout';
import { validateTrainerPlan } from '../trainer/planUtils';

export const EMBEDDED_PLAN_PREFIX = 'TFPLAN1:';
const MAX_EMBEDDED_CHARS = 65536;

/** Preserves Portuguese WinAnsi characters while normalizing unsupported symbols for jsPDF built-in fonts. */
export function sanitizePdfText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/→/g, '->')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    // Strip characters outside Latin-1 / WinAnsi printable range
    .replace(/[^\u0009\u000A\u0020-\u007E\u00A0-\u00FF]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function sanitizeExerciseForExport(ex: WorkoutExercise): WorkoutExercise {
  const clean: WorkoutExercise = {
    id: ex.id,
    name: ex.name,
    sets: ex.sets,
    reps: ex.reps,
    restSeconds: ex.restSeconds,
    weightKg: '',
  };
  if (ex.templateId !== undefined) clean.templateId = ex.templateId;
  if (ex.visualEquipment !== undefined) clean.visualEquipment = ex.visualEquipment;
  if (ex.trainingMethod !== undefined) clean.trainingMethod = ex.trainingMethod;
  if (ex.prescription !== undefined) clean.prescription = structuredClone(ex.prescription);
  if (ex.methodNotes !== undefined) clean.methodNotes = ex.methodNotes;
  if (ex.phase !== undefined) clean.phase = ex.phase;
  if (ex.plainSubtitle !== undefined) clean.plainSubtitle = ex.plainSubtitle;
  if (ex.setLabels !== undefined) clean.setLabels = [...ex.setLabels];
  if (ex.prescriptionLabel !== undefined) clean.prescriptionLabel = ex.prescriptionLabel;
  if (ex.restLabel !== undefined) clean.restLabel = ex.restLabel;
  if (ex.prescribedLoad !== undefined) clean.prescribedLoad = ex.prescribedLoad;
  if (ex.hideWeightInput !== undefined) clean.hideWeightInput = ex.hideWeightInput;
  if (ex.notes !== undefined) clean.notes = ex.notes;
  if (ex.explanations !== undefined) clean.explanations = structuredClone(ex.explanations);
  if (ex.equipment !== undefined) clean.equipment = ex.equipment;
  if (ex.primaryMuscles !== undefined) clean.primaryMuscles = [...ex.primaryMuscles];
  if (ex.secondaryMuscles !== undefined) clean.secondaryMuscles = [...ex.secondaryMuscles];
  if (ex.imagePaths !== undefined) clean.imagePaths = [...ex.imagePaths];
  if (ex.steps !== undefined) clean.steps = [...ex.steps];
  if (ex.tip !== undefined) clean.tip = ex.tip;
  return clean;
}

/** Strict allowlist so exported PDFs contain strictly the prescription (no performed loads or file paths). */
export function sanitizePlanForExport(plan: WorkoutPlan): WorkoutPlan {
  const clean: WorkoutPlan = {
    id: plan.id,
    studentName: plan.studentName,
    planTitle: plan.planTitle,
    source: plan.source,
    updatedAt: plan.updatedAt,
    splits: plan.splits.map((split) => ({
      id: split.id,
      code: split.code,
      title: split.title,
      focus: split.focus,
      exercises: split.exercises.map(sanitizeExerciseForExport),
    })),
  };
  if (plan.goal !== undefined) clean.goal = plan.goal;
  if (plan.cycle !== undefined) clean.cycle = plan.cycle;
  return clean;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeEmbeddedPlanWithMeta(plan: WorkoutPlan): { payload: string; truncated: boolean } {
  const clean = sanitizePlanForExport(plan);
  if (!validateTrainerPlan(clean)) return { payload: '', truncated: false };
  const json = JSON.stringify(clean);
  const payload = EMBEDDED_PLAN_PREFIX + toBase64Url(new TextEncoder().encode(json));
  if (payload.length <= MAX_EMBEDDED_CHARS) {
    return { payload, truncated: false };
  }
  return { payload: '', truncated: true };
}

export function encodeEmbeddedPlan(plan: WorkoutPlan): string {
  return encodeEmbeddedPlanWithMeta(plan).payload;
}

export function decodeEmbeddedPlan(raw: string | undefined | null): WorkoutPlan | null {
  if (!raw || typeof raw !== 'string') return null;
  const idx = raw.indexOf(EMBEDDED_PLAN_PREFIX);
  if (idx < 0) return null;
  const rest = raw.slice(idx + EMBEDDED_PLAN_PREFIX.length);
  const token = rest.match(/^[A-Za-z0-9_-]+/)?.[0];
  if (!token || token.length > MAX_EMBEDDED_CHARS) return null;
  try {
    const json = new TextDecoder().decode(fromBase64Url(token));
    const parsed = JSON.parse(json) as unknown;
    return validateTrainerPlan(parsed) ? sanitizePlanForExport(parsed) : null;
  } catch {
    return null;
  }
}

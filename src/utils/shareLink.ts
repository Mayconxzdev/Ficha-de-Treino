import {validPrescription,type Prescription} from './trainingPrescription';
import type {TrainingMethod} from '../types/workout';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';
import { findCatalogExerciseById } from '../data/exerciseCatalog';
import type {
  EquipmentType,
  ExercisePhase,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutSplit,
} from '../types/workout';
import { detectExerciseExplanations } from './gymGlossary';
import { isEquipmentCompatible } from './exerciseMediaSafety';
import { matchCatalogExercise } from './workoutParser';
import {stableStringify} from './diary';

interface CompactExercise {
  i: string;
  t?: string;
  p?: ExercisePhase;
  n: string;
  ps?: string;
  s: number;
  r: string;
  sl?: string[];
  pl?: string;
  rs: number;
  rl?: string;
  ld?: string;
  hw?: 1;
  nt?: string;
  eq?: EquipmentType;
  tm?: TrainingMethod;
  mn?: string;
  pr?: Prescription;
}

interface CompactSplit {
  i: string;
  c: string;
  t: string;
  f: string;
  e: CompactExercise[];
}

interface CompactPlanPayload {
  v: 1;
  preset?: 'default';
  id?: string;
  st?: string;
  gl?: string;
  cy?: string;
  pt?: string;
  up?: string;
  sp?: CompactSplit[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : (globalThis as any).Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array((globalThis as any).Buffer.from(padded, 'base64'));
}

/** Never substitute the stock plan when ANY prescription, equipment or note changed. */
function isExactDefaultPlan(plan: WorkoutPlan): boolean {
  return stableStringify(plan) === stableStringify(DEFAULT_WORKOUT_PLAN);
}

function compactExercise(ex: WorkoutExercise): CompactExercise {
  const out: CompactExercise = {
    i: ex.id,
    n: ex.name,
    s: ex.sets,
    r: ex.reps,
    rs: ex.restSeconds,
  };
  if (ex.templateId) out.t = ex.templateId;
  if (ex.phase) out.p = ex.phase;
  if (ex.plainSubtitle) out.ps = ex.plainSubtitle;
  if (ex.setLabels && ex.setLabels.length > 0) out.sl = ex.setLabels;
  if (ex.prescriptionLabel) out.pl = ex.prescriptionLabel;
  if (ex.restLabel) out.rl = ex.restLabel;
  if (ex.prescribedLoad) out.ld = ex.prescribedLoad;
  if (ex.hideWeightInput) out.hw = 1;
  if (ex.notes) out.nt = ex.notes;
  if (ex.equipment) out.eq = ex.equipment;
  if (ex.trainingMethod) out.tm=ex.trainingMethod;
  if (ex.methodNotes) out.mn=ex.methodNotes;
  if (ex.prescription) out.pr=ex.prescription;
  return out;
}

function hydrateExercise(ce: CompactExercise): WorkoutExercise | null {
  if (!ce || typeof ce !== 'object' || typeof ce.i !== 'string' || !ce.i || ce.i.length > 140 || typeof ce.n !== 'string' || !ce.n.trim() || ce.n.length > 180 || typeof ce.r !== 'string' || ce.r.length > 100) {
    return null;
  }
  const sets = Number.isFinite(Number(ce.s)) ? Math.min(30, Math.max(1, Math.trunc(Number(ce.s)))) : 3;
  const restSeconds = Number.isFinite(Number(ce.rs)) ? Math.min(36000, Math.max(0, Math.trunc(Number(ce.rs)))) : 60;
  const candidate = findCatalogExerciseById(typeof ce.t === 'string' ? ce.t : undefined) ?? matchCatalogExercise(ce.n);
  const tpl = !ce.eq || (candidate && isEquipmentCompatible(candidate, ce.eq)) ? candidate : undefined;
  const explanations = detectExerciseExplanations({
    name: ce.n,
    reps: ce.r,
    prescriptionLabel: typeof ce.pl === 'string' ? ce.pl : undefined,
    restLabel: typeof ce.rl === 'string' ? ce.rl : undefined,
    prescribedLoad: typeof ce.ld === 'string' ? ce.ld : undefined,
    notes: typeof ce.nt === 'string' ? ce.nt : undefined,
  });

  return {
    id: ce.i,
    templateId: typeof ce.t === 'string' ? ce.t : tpl?.id,
    phase: ce.p,
    trainingMethod: ce.tm,
    methodNotes: typeof ce.mn === 'string' ? ce.mn.slice(0, 400) : undefined,
    prescription: validPrescription(ce.pr) ? ce.pr : undefined,
    name: ce.n.trim(),
    plainSubtitle: typeof ce.ps === 'string' ? ce.ps.slice(0, 240) : undefined,
    sets,
    reps: ce.r,
    setLabels: Array.isArray(ce.sl) ? ce.sl.filter((v): v is string => typeof v === 'string').slice(0, 30) : undefined,
    prescriptionLabel: typeof ce.pl === 'string' ? ce.pl.slice(0, 120) : undefined,
    restSeconds,
    restLabel: typeof ce.rl === 'string' ? ce.rl.slice(0, 80) : undefined,
    prescribedLoad: typeof ce.ld === 'string' ? ce.ld.slice(0, 80) : undefined,
    weightKg: '',
    hideWeightInput: ce.hw === 1,
    notes: typeof ce.nt === 'string' ? ce.nt.slice(0, 1000) : undefined,
    explanations: explanations.length > 0 ? explanations : undefined,
    equipment: ce.eq ?? tpl?.equipment,
    primaryMuscles: tpl?.primaryMuscles,
    secondaryMuscles: tpl?.secondaryMuscles,
    imagePaths: tpl?.imagePaths,
    gifPath: tpl?.gifPath,
    steps: tpl?.steps,
    tip: tpl?.tip,
  };
}

/**
 * Encodes any WorkoutPlan (default or custom imported) into a compact URL-safe token.
 */
export function encodeSharedPlan(plan: WorkoutPlan): string {
  const payload: CompactPlanPayload = isExactDefaultPlan(plan)
    ? { v: 1, preset: 'default' }
    : {
        v: 1,
        id: plan.id,
        st: plan.studentName,
        gl: plan.goal,
        cy: plan.cycle,
        pt: plan.planTitle,
        up: plan.updatedAt,
        sp: plan.splits.map((s) => ({
          i: s.id,
          c: s.code,
          t: s.title,
          f: s.focus,
          e: s.exercises.map(compactExercise),
        })),
      };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

/**
 * Decodes a shared token back into a full WorkoutPlan with all real visuals & explanations hydrated.
 */
export function decodeSharedPlan(token: string): WorkoutPlan | null {
  try {
    if (!token || token.length < 4 || token.length > 65536) return null;
    const bytes = base64UrlToBytes(token);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as CompactPlanPayload;

    if (!parsed || parsed.v !== 1) return null;
    if (parsed.preset === 'default') {
      return DEFAULT_WORKOUT_PLAN;
    }

    if (!Array.isArray(parsed.sp) || parsed.sp.length === 0 || parsed.sp.length > 80) {
      return null;
    }

    const splits: WorkoutSplit[] = [];
    for (const s of parsed.sp) {
      if (!s || typeof s !== 'object' || typeof s.i !== 'string' || !s.i || s.i.length > 140 || typeof s.c !== 'string' || typeof s.t !== 'string' || typeof s.f !== 'string' || !Array.isArray(s.e) || s.e.length === 0 || s.e.length > 250) {
        continue;
      }
      const exercises = s.e.map(hydrateExercise).filter((ex): ex is WorkoutExercise => ex !== null);
      if (exercises.length === 0) continue;
      splits.push({
        id: s.i,
        code: s.c.slice(0, 40),
        title: s.t.slice(0, 120),
        focus: s.f.slice(0, 180),
        exercises,
      });
    }

    if (splits.length === 0) return null;

    const rawId = typeof parsed.id === 'string' ? parsed.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) : '';
    return {
      id: rawId || 'shared-plan',
      studentName: typeof parsed.st === 'string' && parsed.st.trim() ? parsed.st.slice(0, 140) : 'Ficha compartilhada',
      goal: typeof parsed.gl === 'string' ? parsed.gl.slice(0, 240) : undefined,
      cycle: typeof parsed.cy === 'string' ? parsed.cy.slice(0, 140) : undefined,
      planTitle: typeof parsed.pt === 'string' && parsed.pt.trim() ? parsed.pt.slice(0, 180) : 'Ficha de treino compartilhada',
      source: 'custom',
      updatedAt: typeof parsed.up === 'string' ? parsed.up.slice(0, 40) : new Date().toISOString().slice(0, 10),
      splits,
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(
  plan: WorkoutPlan,
  currentHref: string,
  options?: { preview?: boolean }
): string {
  const cleanBase = currentHref.split('#')[0];
  const token = encodeSharedPlan(plan);
  const suffix = options?.preview ? '&preview=1' : '';
  return `${cleanBase}#ficha=${token}${suffix}`;
}

export function parseShareHash(
  hash: string
): { plan: WorkoutPlan; isPreview: boolean } | null {
  if (!hash) return null;
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned.startsWith('ficha=')) return null;

  const params = new URLSearchParams(cleaned);
  const token = params.get('ficha');
  if (!token) return null;

  const plan = decodeSharedPlan(token);
  if (!plan) return null;

  return {
    plan,
    isPreview: params.get('preview') === '1',
  };
}
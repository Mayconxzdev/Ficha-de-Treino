import type { WorkoutPlan } from '../types/workout';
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
    // Strip characters outside Latin-1 / WinAnsi printable range
    .replace(/[^\u0009\u000A\u0020-\u007E\u00A0-\u00FF]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Strips any runtime/performed fields so exported PDFs contain strictly the prescription. */
export function sanitizePlanForExport(plan: WorkoutPlan): WorkoutPlan {
  return {
    id: plan.id,
    studentName: plan.studentName,
    goal: plan.goal,
    cycle: plan.cycle,
    planTitle: plan.planTitle,
    source: plan.source,
    sourceFileName: plan.sourceFileName,
    updatedAt: plan.updatedAt,
    splits: plan.splits.map((split) => ({
      id: split.id,
      code: split.code,
      title: split.title,
      focus: split.focus,
      exercises: split.exercises.map((ex) => ({
        ...structuredClone(ex),
        weightKg: '',
      })),
    })),
  };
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

export function encodeEmbeddedPlan(plan: WorkoutPlan): string {
  const clean = sanitizePlanForExport(plan);
  if (!validateTrainerPlan(clean)) return '';
  const json = JSON.stringify(clean);
  const payload = EMBEDDED_PLAN_PREFIX + toBase64Url(new TextEncoder().encode(json));
  return payload.length <= MAX_EMBEDDED_CHARS ? payload : '';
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

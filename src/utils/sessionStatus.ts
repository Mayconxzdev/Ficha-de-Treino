import type { WorkoutSession } from '../types/diary';

/** Recovery snapshots preserve data, but are not completed training sessions. */
export function isRecoveredDraft(session: Pick<WorkoutSession, 'note'>): boolean {
  return Boolean(session.note?.startsWith('Recuperado durante a mesclagem de dispositivos'));
}

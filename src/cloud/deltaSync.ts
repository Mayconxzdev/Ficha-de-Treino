import type { PlanArchive, BodyMeasurement, DiaryDocument, WorkoutSession } from '../types/diary';
import { stableStringify } from '../utils/diary';

export interface DiaryDelta {
  activeStateChanged: boolean;
  upsertSessions: WorkoutSession[];
  deleteSessionIds: string[];
  upsertMeasurements: BodyMeasurement[];
  deleteMeasurementIds: string[];
  upsertArchives: PlanArchive[];
  deleteArchiveIds: string[];
  estimatedBytes: number;
}

function diffCollection<T extends { id: string }>(
  prev: readonly T[],
  next: readonly T[]
): { upserts: T[]; deletes: string[] } {
  const prevById = new Map<string, string>();
  for (const item of prev) prevById.set(item.id, stableStringify(item));
  const nextIds = new Set<string>();
  const upserts: T[] = [];
  for (const item of next) {
    nextIds.add(item.id);
    const serialized = stableStringify(item);
    if (prevById.get(item.id) !== serialized) {
      upserts.push(item);
    }
  }
  const deletes: string[] = [];
  for (const id of prevById.keys()) {
    if (!nextIds.has(id)) deletes.push(id);
  }
  return { upserts, deletes };
}

function activeSignature(doc: DiaryDocument): string {
  return stableStringify({
    activeSplitId: doc.activeSplitId,
    plan: doc.plan,
    progress: doc.progress,
    sessionDates: doc.sessionDates,
    activeSessionIds: doc.activeSessionIds ?? {},
    deletedArchiveIds: doc.deletedArchiveIds ?? [],
  });
}

/**
 * Computes an incremental delta between two DiaryDocument snapshots so cloud sync
 * uploads only modified entities (sessions, measurements, archives, or hot state)
 * instead of re-sending the entire multi-year JSONB document on every set check.
 */
export function computeDiaryDelta(prev: DiaryDocument | null, next: DiaryDocument): DiaryDelta {
  if (!prev) {
    const activeBytes = activeSignature(next).length;
    const allBytes = stableStringify(next).length;
    return {
      activeStateChanged: true,
      upsertSessions: [...next.sessions],
      deleteSessionIds: [],
      upsertMeasurements: [...next.measurements],
      deleteMeasurementIds: [],
      upsertArchives: [...next.archivedPlans],
      deleteArchiveIds: [],
      estimatedBytes: Math.max(activeBytes, allBytes),
    };
  }

  const activeStateChanged = activeSignature(prev) !== activeSignature(next);
  const sessions = diffCollection(prev.sessions, next.sessions);
  const measurements = diffCollection(prev.measurements, next.measurements);
  const archives = diffCollection(prev.archivedPlans, next.archivedPlans);

  const estimatedBytes =
    (activeStateChanged ? activeSignature(next).length : 0) +
    sessions.upserts.reduce((sum, s) => sum + JSON.stringify(s).length, 0) +
    measurements.upserts.reduce((sum, m) => sum + JSON.stringify(m).length, 0) +
    archives.upserts.reduce((sum, a) => sum + JSON.stringify(a).length, 0);

  return {
    activeStateChanged,
    upsertSessions: sessions.upserts,
    deleteSessionIds: sessions.deletes,
    upsertMeasurements: measurements.upserts,
    deleteMeasurementIds: measurements.deletes,
    upsertArchives: archives.upserts,
    deleteArchiveIds: archives.deletes,
    estimatedBytes,
  };
}

export function isDeltaEmpty(delta: DiaryDelta): boolean {
  return (
    !delta.activeStateChanged &&
    delta.upsertSessions.length === 0 &&
    delta.deleteSessionIds.length === 0 &&
    delta.upsertMeasurements.length === 0 &&
    delta.deleteMeasurementIds.length === 0 &&
    delta.upsertArchives.length === 0 &&
    delta.deleteArchiveIds.length === 0
  );
}

import {hasCompletedStage} from './metricHistory';
import {snapshotFields,snapshotStages} from './exerciseMetrics';
import {getPrescription,validPrescription,prescriptionHeadline} from './trainingPrescription';
import type { BodyMeasurement, DiaryDocument, PlanArchive, WorkoutSession } from '../types/diary';
import type { ProgressMap, WorkoutPlan, WorkoutSplit, WorkoutExercise } from '../types/workout';
import { getExerciseProgress, resetSplitProgress } from './workoutLogic';
import { snapshotSets, inferTrainingMethod } from './setTracking';
import { isRecoveredDraft } from './sessionStatus';
export { isRecoveredDraft } from './sessionStatus';
import { DEFAULT_WORKOUT_PLAN } from '../data/defaultPlan';

export const DIARY_STORAGE_KEY = 'ficha_diary_v3';
export const HISTORY_STORAGE_KEY = 'ficha_sessions_v3';
export const MEASURES_STORAGE_KEY = 'ficha_measurements_v3';
export const ARCHIVES_STORAGE_KEY = 'ficha_archives_v3';
export const DATES_STORAGE_KEY = 'ficha_session_dates_v3';

export function localDate(input: Date = new Date()): string {
  const y = input.getFullYear();
  const m = String(input.getMonth() + 1).padStart(2, '0');
  const d = String(input.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createWorkoutSession(
  split: WorkoutSplit,
  plan: WorkoutPlan,
  progress: ProgressMap,
  date: string = localDate(),
  note: string = '',
  now: string = new Date().toISOString()
): WorkoutSession | null {
  const exercises = split.exercises.map((exercise) => {
    const value = getExerciseProgress(progress, exercise);
    return {
      exerciseId: exercise.id,
      templateId: exercise.templateId,
      name: exercise.name,
      equipment: exercise.equipment,
      setsPlanned: exercise.sets,
      setsCompleted: value.completedSets.filter(Boolean).length,
      completedSets: [...value.completedSets],
      setEntries: snapshotSets(value, exercise),
      trainingMethod: inferTrainingMethod(exercise),
      metric: getPrescription(exercise).metric,
      fieldSnapshots: snapshotFields(exercise),
      stageSnapshots: snapshotStages(exercise),
      prescription: exercise.prescription ? structuredClone(exercise.prescription) : undefined,
      reps: prescriptionHeadline(exercise),
      weightKg: value.weightKg,
      notes: value.notes,
    };
  });
  const completedSets = exercises.reduce((sum, ex) => sum + ex.setsCompleted, 0);
  if (completedSets === 0 && !exercises.some(e=>e.setEntries?.some(hasCompletedStage))) return null;
  return {
    id: `session-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`,
    date,
    finishedAt: now,
    splitId: split.id,
    splitLabel: `${split.code} · ${split.title}`,
    planId: plan.id,
    exercises,
    completedSets,
    totalSets: exercises.reduce((sum, ex) => sum + ex.setsPlanned, 0),
    note,
  };
}

export function nextWorkoutProgress(progress: ProgressMap, split: WorkoutSplit): ProgressMap {
  // Completed marks reset, but the last load is retained to make the next workout easier.
  return resetSplitProgress(progress, split);
}

export function archivePlan(plan: WorkoutPlan, date: string = new Date().toISOString(), kind: 'revision' | 'cycle' | 'recovery' = 'revision'): PlanArchive {
  return { id: `plan-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`, archivedAt: date, kind, plan: structuredClone(plan) };
}

export function replaceExercisePreservingId(oldExercise: WorkoutExercise, replacement: WorkoutExercise): WorkoutExercise {
  return { ...replacement, id: oldExercise.id };
}

/** Deterministic JSON for comparisons against PostgreSQL jsonb (whose key order differs). */
export function stableStringify(value: unknown): string {
  const sorted = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sorted);
    if (v && typeof v === 'object') return Object.fromEntries(
      Object.entries(v).sort(([a],[b]) => a.localeCompare(b)).map(([k,x]) => [k,sorted(x)])
    );
    return v;
  };
  return JSON.stringify(sorted(value));
}

export function hasUserData(doc: DiaryDocument): boolean {
  return doc.sessions.length > 0 || doc.measurements.length > 0 || doc.archivedPlans.length > 0 || Boolean(doc.deletedArchiveIds?.length) ||
    Object.values(doc.progress).some((v) => v.completedSets?.some(Boolean) || Boolean(v.weightKg?.trim()) || Boolean(v.notes?.trim()) || v.setEntries?.some(s=>Boolean(s.loadKg || s.actualReps || s.durationSeconds || s.speedKmh || s.distanceKm || s.actualRounds || s.rir || s.sideEntries || (s.metrics&&Object.values(s.metrics).some(Boolean)) || s.rpe || s.notes || s.segments?.length))) ||
    stableStringify(doc.plan) !== stableStringify(DEFAULT_WORKOUT_PLAN);
}

export function isDiaryDocument(input: unknown): input is DiaryDocument {
  if (!input || typeof input !== 'object') return false;
  const v = input as Record<string, unknown>;
  const p = v.plan as Record<string, unknown> | undefined;
  return v.schemaVersion === 3 && Boolean(p && typeof p === 'object' && Array.isArray(p.splits)) &&
    Boolean(v.progress && typeof v.progress === 'object' && !Array.isArray(v.progress)) &&
    Array.isArray(v.sessions) && Array.isArray(v.measurements) && Array.isArray(v.archivedPlans) &&
    (v.deletedArchiveIds === undefined || (Array.isArray(v.deletedArchiveIds) && v.deletedArchiveIds.length <= 10000 && v.deletedArchiveIds.every((id:unknown)=>typeof id==='string' && id.length<=140))) &&
    Boolean(v.sessionDates && typeof v.sessionDates === 'object') &&
    (v.activeSessionIds === undefined || (Boolean(v.activeSessionIds) && typeof v.activeSessionIds === 'object' && !Array.isArray(v.activeSessionIds)));
}

export function parseDiaryBackup(text: string): DiaryDocument {
  const data: unknown = JSON.parse(text);
  if (!isDiaryDocument(data)) throw new Error('Arquivo de backup inválido. Use um JSON exportado pelo aplicativo.');
  const doc = data as DiaryDocument;
  if (doc.sessions.length > 20000 || doc.measurements.length > 20000 || doc.archivedPlans.length > 500 || (doc.deletedArchiveIds?.length??0)>10000 || doc.plan.splits.length > 80) {
    throw new Error('Backup excede os limites de segurança.');
  }
  for (const session of doc.sessions) {
    if (!session || typeof session.id !== 'string' || typeof session.finishedAt !== 'string' || !session.finishedAt ||
        !Array.isArray(session.exercises) || session.exercises.length > 250 || !/^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
      throw new Error('O backup contém um registro de sessão inválido.');
    }
  }
  for (const measure of doc.measurements) {
    if (!measure || typeof measure.id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(measure.date)) {
      throw new Error('O backup contém uma medição inválida.');
    }
  }
  for (const split of doc.plan.splits) {
    if (!split || typeof split.id !== 'string' || !Array.isArray(split.exercises) || split.exercises.length > 250) {
      throw new Error('O backup contém um treino inválido.');
    }
    for (const ex of split.exercises) {
      if (!ex || typeof ex.id !== 'string' || typeof ex.name !== 'string' || !Number.isInteger(ex.sets) || ex.sets < 1 || ex.sets > 30 || !validPrescription(ex.prescription)) {
        throw new Error('O backup contém um exercício inválido.');
      }
    }
  }
  return doc;
}

export function mergeDiaries(local: DiaryDocument, remote: DiaryDocument): DiaryDocument {
  // Explicit merge: prefer editable local plan, but do not discard records or in-progress
  // workouts from another device. Completed sessions are immutable snapshots by ID.
  const byId = <T extends { id: string }>(a: T[], b: T[]): T[] => Array.from(
    new Map([...a, ...b].map((v) => [v.id, v])).values()
  );
  const hasChecks = (value: ProgressMap, split: WorkoutSplit) =>
    split.exercises.some(ex => {const p=getExerciseProgress(value,ex);return p.completedSets.some(Boolean)||p.setEntries?.some(hasCompletedStage);});

  const samePlan = stableStringify(local.plan) === stableStringify(remote.plan);
  // If both devices hold distinct active session IDs on the same split, keep local's live progress cleanly
  // while remote's captured session snapshot stays safely preserved in merged.sessions.
  const isolatedSplits = new Set(
    local.plan.splits
      .filter((s) => {
        const lid = local.activeSessionIds?.[s.id];
        const rid = remote.activeSessionIds?.[s.id];
        return Boolean(lid && rid && lid !== rid);
      })
      .flatMap((s) => s.exercises.map((e) => e.id))
  );

  // Archive remote pending work ONLY when both devices independently marked the
  // same split without an already-captured active session snapshot in remote.sessions.
  const remotePending = remote.plan.splits.flatMap(split => {
    if (!hasChecks(remote.progress, split) || !hasChecks(local.progress, split)) return [];
    const remoteActiveId = remote.activeSessionIds?.[split.id];
    if (remoteActiveId && remote.sessions.some(s => s.id === remoteActiveId)) return [];
    const remoteForSplit = split.exercises.map(ex => remote.progress[ex.id]);
    const localForSplit = split.exercises.map(ex => local.progress[ex.id]);
    if (stableStringify(remoteForSplit) === stableStringify(localForSplit)) return [];
    const session = createWorkoutSession(split, remote.plan, remote.progress,
      remote.sessionDates[split.id] ?? localDate(), 'Recuperado durante a mesclagem de dispositivos');
    return session ? [session] : [];
  });
  const mergeSessionsById = (a: WorkoutSession[], b: WorkoutSession[]): WorkoutSession[] => {
    const map = new Map<string, WorkoutSession>();
    for (const s of [...a, ...b]) {
      const existing = map.get(s.id);
      if (!existing || (s.finishedAt ?? '') >= (existing.finishedAt ?? '')) {
        map.set(s.id, s);
      }
    }
    return Array.from(map.values());
  };
  // For each exercise, prefer whichever side has actual marked series. This
  // prevents a stale locally reset exercise (just a saved weight) from hiding
  // the cloud's unfinished workout.
  const progress: ProgressMap = { ...remote.progress };
  for (const id of isolatedSplits) {
    if (local.progress[id]) progress[id] = local.progress[id];
    else delete progress[id];
  }
  let displacedRemoteDraft=false;
  for (const [id, value] of Object.entries(local.progress)) {
    if (isolatedSplits.has(id)) continue;
    const server = progress[id];
    const localMarked = value.completedSets?.some(Boolean)||value.setEntries?.some(hasCompletedStage);
    const cloudMarked = server?.completedSets?.some(Boolean)||server?.setEntries?.some(hasCompletedStage);
    const localEdited=value.setEntries?.some(s=>Boolean(s.loadKg || s.actualReps || s.durationSeconds || s.speedKmh || s.distanceKm || s.actualRounds || s.rir || s.sideEntries || (s.metrics&&Object.values(s.metrics).some(Boolean)) || s.rpe || s.notes || s.segments?.length));
    const remoteEdited=server?.setEntries?.some(s=>Boolean(s.loadKg || s.actualReps || s.durationSeconds || s.speedKmh || s.distanceKm || s.actualRounds || s.rir || s.sideEntries || (s.metrics&&Object.values(s.metrics).some(Boolean)) || s.rpe || s.notes || s.segments?.length));
    if (!server || localMarked || (!cloudMarked && (localEdited || !remoteEdited))) {
      if(server&&(remoteEdited||cloudMarked)&&stableStringify(server)!==stableStringify(value))displacedRemoteDraft=true;
      progress[id] = value;
    }
  }
  const remotePlanArchived:PlanArchive[]=[];
  if(displacedRemoteDraft||stableStringify(local.plan)!==stableStringify(remote.plan)){
    const archived=archivePlan(remote.plan, new Date().toISOString(), 'recovery');
    // Different plans can have disjoint exercise IDs. Preserve the complete
    // pending remote routine, not just its name and exercise prescription.
    archived.progress=structuredClone(remote.progress);
    archived.sessionDates=structuredClone(remote.sessionDates);
    const signature=(a:PlanArchive)=>stableStringify([a.plan,a.progress??{},a.sessionDates??{}]);
    const target=signature(archived);
    if(![...remote.archivedPlans,...local.archivedPlans].some(a=>signature(a)===target))remotePlanArchived.push(archived);
  }
  const deletedArchiveIds=[...new Set([...(local.deletedArchiveIds??[]),...(remote.deletedArchiveIds??[])])];
  const deleted=new Set(deletedArchiveIds);
  const remoteMeasurements=new Map(remote.measurements.map(m=>[m.id,m]));
  return {
    schemaVersion: 3,
    plan: structuredClone(local.plan),
    progress,
    sessions: mergeSessionsById([...remote.sessions, ...remotePending], local.sessions).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)),
    measurements: byId(remote.measurements, local.measurements).map(m=>{
      const other=remoteMeasurements.get(m.id);
      const photoPaths=[...new Set([...(other?.photoPaths??[]),...(m.photoPaths??[])])];
      return photoPaths.length?{...m,photoPaths}:m;
    }).sort((a,b)=>b.date.localeCompare(a.date)),
    archivedPlans: byId([...remote.archivedPlans, ...remotePlanArchived], local.archivedPlans).filter(a=>!deleted.has(a.id)),
    ...(deletedArchiveIds.length?{deletedArchiveIds}:{}),
    sessionDates: { ...remote.sessionDates, ...local.sessionDates },
    activeSessionIds: Object.fromEntries(
      local.plan.splits.flatMap((split) => {
        const lid = local.activeSessionIds?.[split.id];
        if (lid) return [[split.id, lid] as const];
        const rid = samePlan ? remote.activeSessionIds?.[split.id] : undefined;
        return rid && hasChecks(progress, split) ? [[split.id, rid] as const] : [];
      })
    ),
    activeSplitId: local.activeSplitId,
  };
}

export function isSessionComplete(session: Pick<WorkoutSession, 'status' | 'completedSets' | 'totalSets' | 'exercises'>): boolean {
  if (session.status === 'completed') return true;
  if (session.status === 'in_progress') return false;
  if (session.totalSets > 0 && session.completedSets >= session.totalSets) return true;
  return session.totalSets === 0 && session.completedSets > 0;
}

/** A recovered snapshot or 0-set draft is never counted as a completed workout. */
export function summarizeSessions(sessions: WorkoutSession[]) {
  const recorded = sessions.filter(s =>
    !isRecoveredDraft(s) && (s.completedSets > 0 || s.exercises.some(ex => ex.setEntries?.some(hasCompletedStage)))
  );
  const completed = recorded.filter(isSessionComplete);
  const completedSessions = completed.length;
  const partialSessions = recorded.length - completedSessions;
  const totalSets = recorded.reduce((sum, s) => sum + s.completedSets, 0);
  const last7 = localDate(new Date(Date.now() - 6 * 86400000));
  const last7Sessions = recorded.filter((s) => s.date >= last7).length;
  return { completedSessions, partialSessions, totalSets, last7Sessions };
}

export function sortedMeasurements(items: BodyMeasurement[]): BodyMeasurement[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}
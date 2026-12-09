import type { WorkoutSession } from '../types/diary';
import type { ProgressMap, SetEntry, WorkoutExercise, WorkoutPlan, WorkoutSplit } from '../types/workout';
import { createWorkoutSession, localDate, nextWorkoutProgress, stableStringify } from './diary';
import { hasCompletedStage } from './metricHistory';
import { calculateSplitProgress, getExerciseProgress, toggleSetCompletion, updateExerciseWeight, updateSetProgress } from './workoutLogic';

export const STALE_SESSION_HOURS = 8;

export interface WorkoutTrackingState {
  progressMap: ProgressMap;
  sessions: WorkoutSession[];
  sessionDates: Record<string, string>;
  activeSessionIds: Record<string, string>;
}

export interface SplitSessionContext {
  hasMarks: boolean;
  activeSession?: WorkoutSession;
  sessionDate?: string;
  isComplete: boolean;
  isStalePreviousSession: boolean;
}

export type TrackingAction =
  | { type: 'TOGGLE_SET'; plan: WorkoutPlan; split: WorkoutSplit; exercise: WorkoutExercise; setIndex: number; nowMs?: number }
  | { type: 'UPDATE_WEIGHT'; plan: WorkoutPlan; split: WorkoutSplit; exercise: WorkoutExercise; weight: string; nowMs?: number }
  | { type: 'UPDATE_SET'; plan: WorkoutPlan; split: WorkoutSplit; exercise: WorkoutExercise; index: number; patch: Partial<SetEntry>; nowMs?: number }
  | { type: 'SYNC_SPLIT'; plan: WorkoutPlan; split: WorkoutSplit; nowMs?: number }
  | { type: 'START_NEW_SESSION'; plan: WorkoutPlan; split: WorkoutSplit; nowMs?: number }
  | { type: 'CLEAR_EXERCISE_PROGRESS'; plan: WorkoutPlan; split: WorkoutSplit; exerciseId: string; nowMs?: number }
  | { type: 'DETACH_SPLIT_SESSION'; splitId: string }
  | { type: 'REMOVE_EXERCISE'; oldPlan: WorkoutPlan; newPlan: WorkoutPlan; splitId: string; exerciseId: string; nowMs?: number }
  | { type: 'REMOVE_SPLIT_TRACKING'; oldPlan: WorkoutPlan; split: WorkoutSplit; nowMs?: number }
  | { type: 'ARCHIVE_BEFORE_PLAN_CHANGE'; oldPlan: WorkoutPlan; nowMs?: number }
  | { type: 'START_FRESH_PLAN'; oldPlan: WorkoutPlan; nowMs?: number }
  | { type: 'UPDATE_SESSION'; id: string; patch: Partial<Pick<WorkoutSession, 'date' | 'note' | 'exercises'>> }
  | { type: 'DELETE_SESSION'; id: string; plan?: WorkoutPlan }
  | { type: 'SET_PROGRESS_MAP'; progressMap: ProgressMap }
  | { type: 'HYDRATE'; state: WorkoutTrackingState };

/** True when any set or structured stage in the split has been marked done. */
export function hasCompletedMarks(progressMap: ProgressMap, split: WorkoutSplit): boolean {
  return split.exercises.some((ex) => {
    const prog = getExerciseProgress(progressMap, ex);
    return prog.completedSets.some(Boolean) || Boolean(prog.setEntries?.some(hasCompletedStage));
  });
}

function getSplitStatus(built: WorkoutSession): 'in_progress' | 'completed' {
  return built.totalSets > 0 && built.completedSets >= built.totalSets ? 'completed' : 'in_progress';
}

/**
 * Synchronizes the active WorkoutSession for a split idempotently:
 * - Creates a single stable session once at least 1 set/stage is completed.
 * - Updates that exact session in place when values or completion marks change.
 * - Removes the active session if all marks are unchecked (leaving typed values in progressMap as draft).
 */
export function syncActiveSession(
  state: WorkoutTrackingState,
  plan: WorkoutPlan,
  split: WorkoutSplit,
  nowMs: number = Date.now()
): WorkoutTrackingState {
  const nowDate = new Date(nowMs);
  const nowIso = nowDate.toISOString();
  const today = localDate(nowDate);
  const existingId = state.activeSessionIds[split.id];
  const existingIdx = existingId ? state.sessions.findIndex((s) => s.id === existingId) : -1;
  const existing = existingIdx >= 0 ? state.sessions[existingIdx] : undefined;
  const sessionDate = existing?.date ?? state.sessionDates[split.id] ?? today;

  const built = createWorkoutSession(split, plan, state.progressMap, sessionDate, existing?.note ?? '', nowIso);

  if (!built) {
    if (!existingId && !state.sessionDates[split.id]) return state;
    const nextIds = { ...state.activeSessionIds };
    delete nextIds[split.id];
    const nextDates = { ...state.sessionDates };
    delete nextDates[split.id];
    return {
      ...state,
      sessions: existingIdx >= 0 ? state.sessions.filter((s) => s.id !== existingId) : state.sessions,
      sessionDates: nextDates,
      activeSessionIds: nextIds,
    };
  }

  const status = getSplitStatus(built);
  if (existing) {
    const unchanged =
      existing.splitLabel === built.splitLabel
      && existing.planId === built.planId
      && existing.completedSets === built.completedSets
      && existing.totalSets === built.totalSets
      && (existing.status ?? getSplitStatus(existing)) === status
      && stableStringify(existing.exercises) === stableStringify(built.exercises);
    if (unchanged) {
      return state.sessionDates[split.id] === existing.date
        ? state
        : { ...state, sessionDates: { ...state.sessionDates, [split.id]: existing.date } };
    }
    const updated: WorkoutSession = {
      ...built,
      id: existing.id,
      date: existing.date,
      startedAt: existing.startedAt ?? existing.finishedAt,
      finishedAt: nowIso,
      status,
      note: existing.note ?? '',
    };
    const nextSessions = [...state.sessions];
    nextSessions[existingIdx] = updated;
    return {
      ...state,
      sessions: nextSessions,
      sessionDates: state.sessionDates[split.id] === existing.date
        ? state.sessionDates
        : { ...state.sessionDates, [split.id]: existing.date },
    };
  }

  const created: WorkoutSession = {
    ...built,
    startedAt: nowIso,
    finishedAt: nowIso,
    status,
  };
  return {
    ...state,
    sessions: [created, ...state.sessions],
    sessionDates: { ...state.sessionDates, [split.id]: sessionDate },
    activeSessionIds: { ...state.activeSessionIds, [split.id]: created.id },
  };
}

/** Evaluates whether the split holds marks from an older execution that merits a fresh-session prompt. */
export function getSplitSessionContext(
  split: WorkoutSplit,
  state: WorkoutTrackingState,
  nowMs: number = Date.now()
): SplitSessionContext {
  const hasMarks = hasCompletedMarks(state.progressMap, split);
  const activeId = state.activeSessionIds[split.id];
  const activeSession = activeId ? state.sessions.find((s) => s.id === activeId) : undefined;
  const summary = calculateSplitProgress(split, state.progressMap);
  const isComplete = hasMarks && summary.totalSets > 0 && summary.completedSets >= summary.totalSets;
  const sessionDate = activeSession?.date ?? state.sessionDates[split.id];
  const today = localDate(new Date(nowMs));

  const lastTouchMs = activeSession?.finishedAt ? Date.parse(activeSession.finishedAt) : NaN;
  const elapsedHours = Number.isFinite(lastTouchMs) ? (nowMs - lastTouchMs) / 3_600_000 : Infinity;
  const isStalePreviousSession = Boolean(
    hasMarks && sessionDate && sessionDate !== today && elapsedHours >= STALE_SESSION_HOURS
  );

  return {
    hasMarks,
    activeSession,
    sessionDate,
    isComplete,
    isStalePreviousSession,
  };
}

/**
 * Prepares a clean execution for the next workout of the same split:
 * - Commits any unsaved marks idempotently into sessions.
 * - Clears completion marks while keeping previous weights pre-filled on inputs.
 * - Unbinds the previous active session ID so new marks start a new WorkoutSession.
 */
export function startNewSplitSession(
  state: WorkoutTrackingState,
  plan: WorkoutPlan,
  split: WorkoutSplit,
  nowMs: number = Date.now()
): WorkoutTrackingState {
  const synced = syncActiveSession(state, plan, split, nowMs);
  const nextProgress = nextWorkoutProgress(synced.progressMap, split);
  const nextIds = { ...synced.activeSessionIds };
  delete nextIds[split.id];
  const nextDates = { ...synced.sessionDates };
  delete nextDates[split.id];
  return {
    ...synced,
    progressMap: nextProgress,
    sessionDates: nextDates,
    activeSessionIds: nextIds,
  };
}

/** Pure atomic state transition handler for workout progress and automatic session persistence. */
export function trackingReducer(state: WorkoutTrackingState, action: TrackingAction): WorkoutTrackingState {
  switch (action.type) {
    case 'TOGGLE_SET': {
      const { nextProgress } = toggleSetCompletion(state.progressMap, action.exercise, action.setIndex);
      const nextDates = state.sessionDates[action.split.id]
        ? state.sessionDates
        : { ...state.sessionDates, [action.split.id]: localDate(new Date(action.nowMs ?? Date.now())) };
      return syncActiveSession(
        { ...state, progressMap: nextProgress, sessionDates: nextDates },
        action.plan,
        action.split,
        action.nowMs
      );
    }
    case 'UPDATE_WEIGHT': {
      const nextProgress = updateExerciseWeight(state.progressMap, action.exercise, action.weight);
      const shouldSync = Boolean(state.activeSessionIds[action.split.id]) || hasCompletedMarks(nextProgress, action.split);
      if (!shouldSync) return { ...state, progressMap: nextProgress };
      return syncActiveSession({ ...state, progressMap: nextProgress }, action.plan, action.split, action.nowMs);
    }
    case 'UPDATE_SET': {
      const nextProgress = updateSetProgress(state.progressMap, action.exercise, action.index, action.patch);
      const shouldSync = Boolean(state.activeSessionIds[action.split.id]) || hasCompletedMarks(nextProgress, action.split);
      if (!shouldSync) return { ...state, progressMap: nextProgress };
      const nextDates = state.sessionDates[action.split.id]
        ? state.sessionDates
        : { ...state.sessionDates, [action.split.id]: localDate(new Date(action.nowMs ?? Date.now())) };
      return syncActiveSession(
        { ...state, progressMap: nextProgress, sessionDates: nextDates },
        action.plan,
        action.split,
        action.nowMs
      );
    }
    case 'SYNC_SPLIT':
      return syncActiveSession(state, action.plan, action.split, action.nowMs);
    case 'START_NEW_SESSION':
      return startNewSplitSession(state, action.plan, action.split, action.nowMs);
    case 'CLEAR_EXERCISE_PROGRESS': {
      const nextProgress = { ...state.progressMap };
      delete nextProgress[action.exerciseId];
      return syncActiveSession({ ...state, progressMap: nextProgress }, action.plan, action.split, action.nowMs);
    }
    case 'DETACH_SPLIT_SESSION': {
      const nextIds = { ...state.activeSessionIds };
      delete nextIds[action.splitId];
      const nextDates = { ...state.sessionDates };
      delete nextDates[action.splitId];
      return {
        ...state,
        sessionDates: nextDates,
        activeSessionIds: nextIds,
      };
    }
    case 'REMOVE_EXERCISE': {
      const oldSplit = action.oldPlan.splits.find((s) => s.id === action.splitId);
      const synced = oldSplit ? syncActiveSession(state, action.oldPlan, oldSplit, action.nowMs) : state;
      const oldExercise = oldSplit?.exercises.find((e) => e.id === action.exerciseId);
      const removedProg = oldExercise ? getExerciseProgress(synced.progressMap, oldExercise) : null;
      const removedHadMarks = Boolean(
        removedProg && (removedProg.completedSets.some(Boolean) || removedProg.setEntries?.some(hasCompletedStage))
      );
      const nextProgress = { ...synced.progressMap };
      delete nextProgress[action.exerciseId];
      if (removedHadMarks) {
        const nextIds = { ...synced.activeSessionIds };
        delete nextIds[action.splitId];
        const nextDates = { ...synced.sessionDates };
        delete nextDates[action.splitId];
        return {
          ...synced,
          progressMap: nextProgress,
          sessionDates: nextDates,
          activeSessionIds: nextIds,
        };
      }
      const newSplit = action.newPlan.splits.find((s) => s.id === action.splitId);
      const updatedState = { ...synced, progressMap: nextProgress };
      return newSplit ? syncActiveSession(updatedState, action.newPlan, newSplit, action.nowMs) : updatedState;
    }
    case 'REMOVE_SPLIT_TRACKING': {
      const synced = syncActiveSession(state, action.oldPlan, action.split, action.nowMs);
      const nextProgress = { ...synced.progressMap };
      for (const ex of action.split.exercises) {
        delete nextProgress[ex.id];
      }
      const nextIds = { ...synced.activeSessionIds };
      delete nextIds[action.split.id];
      const nextDates = { ...synced.sessionDates };
      delete nextDates[action.split.id];
      return {
        ...synced,
        progressMap: nextProgress,
        sessionDates: nextDates,
        activeSessionIds: nextIds,
      };
    }
    case 'ARCHIVE_BEFORE_PLAN_CHANGE': {
      let acc = state;
      for (const split of action.oldPlan.splits) {
        acc = syncActiveSession(acc, action.oldPlan, split, action.nowMs);
      }
      return acc;
    }
    case 'START_FRESH_PLAN': {
      let acc = state;
      for (const split of action.oldPlan.splits) {
        acc = syncActiveSession(acc, action.oldPlan, split, action.nowMs);
      }
      return {
        ...acc,
        progressMap: {},
        sessionDates: {},
        activeSessionIds: {},
      };
    }
    case 'UPDATE_SESSION':
      return {
        ...state,
        sessions: state.sessions.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)),
      };
    case 'DELETE_SESSION': {
      const matchingSplitIds = Object.entries(state.activeSessionIds)
        .filter(([, sid]) => sid === action.id)
        .map(([splitId]) => splitId);
      let nextProgress = state.progressMap;
      const nextIds = { ...state.activeSessionIds };
      const nextDates = { ...state.sessionDates };
      for (const splitId of matchingSplitIds) {
        delete nextIds[splitId];
        delete nextDates[splitId];
        const targetSplit = action.plan?.splits.find((s) => s.id === splitId);
        if (targetSplit) {
          nextProgress = nextWorkoutProgress(nextProgress, targetSplit);
        }
      }
      return {
        ...state,
        progressMap: nextProgress,
        sessions: state.sessions.filter((s) => s.id !== action.id),
        sessionDates: nextDates,
        activeSessionIds: nextIds,
      };
    }
    case 'SET_PROGRESS_MAP':
      return {
        ...state,
        progressMap: action.progressMap,
      };
    case 'HYDRATE':
      return action.state;
  }
}

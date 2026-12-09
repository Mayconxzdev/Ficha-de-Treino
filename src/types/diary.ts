import type {ResolvedField,ResolvedStage} from '../utils/exerciseMetrics';
import type { Metric, Prescription } from '../utils/trainingPrescription';
import type { ProgressMap, WorkoutPlan, WorkoutExercise, SetEntry, TrainingMethod } from './workout';

export interface LoggedExercise {
  exerciseId: string;
  setEntries?: SetEntry[];
  trainingMethod?: TrainingMethod;
  metric?: Metric;
  fieldSnapshots?: ResolvedField[][];
  stageSnapshots?: ResolvedStage[][];
  prescription?: Prescription;
  name: string;
  equipment?: string;
  templateId?: string;
  setsPlanned: number;
  setsCompleted: number;
  completedSets: boolean[];
  reps: string;
  weightKg: string;
  notes?: string;
}
export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD, local calendar day
  startedAt?: string; // ISO time
  finishedAt: string; // ISO time
  status?: 'in_progress' | 'completed';
  splitId: string;
  splitLabel: string;
  planId: string;
  exercises: LoggedExercise[];
  completedSets: number;
  totalSets: number;
  note?: string;
}
export interface BodyMeasurement {
  id: string;
  date: string;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  hipsCm?: number;
  armCm?: number;
  shoulderCm?: number;
  notes?: string;
  /** Private Supabase Storage object paths. Never public URLs. */
  photoPaths?: string[];
}
export interface PlanArchive {
  id: string;
  archivedAt: string;
  kind?: 'cycle' | 'revision' | 'recovery';
  plan: WorkoutPlan;
  /** Unfinished weights/sets may be retained when adopting a new trainer plan. */
  progress?: ProgressMap;
  sessionDates?: Record<string, string>;
}
export interface DiaryDocument {
  schemaVersion: 3;
  plan: WorkoutPlan;
  progress: ProgressMap;
  sessions: WorkoutSession[];
  measurements: BodyMeasurement[];
  archivedPlans: PlanArchive[];
  /** Persisted tombstones prevent a deleted archive from returning after offline/cloud merge. */
  deletedArchiveIds?: string[];
  sessionDates: Record<string, string>;
  activeSessionIds?: Record<string, string>;
  activeSplitId: string;
}
export type EditExercise = Pick<WorkoutExercise, 'id' | 'name' | 'sets' | 'reps'> & WorkoutExercise;
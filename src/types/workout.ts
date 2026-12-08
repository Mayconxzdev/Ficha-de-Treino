import type { Prescription } from '../utils/trainingPrescription';

export type MuscleGroup =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'lats'
  | 'middle_back'
  | 'lower_back'
  | 'traps'
  | 'biceps'
  | 'forearms'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abdominals'
  | 'abductors'
  | 'adductors';

export type EquipmentType =
  | 'Barra'
  | 'Halteres'
  | 'Máquina'
  | 'Polia'
  | 'Peso corporal'
  | 'Barra W'
  | 'Barra H'
  | 'Barra T'
  | 'Smith'
  | 'Esteira'
  | 'Bastão'
  | 'Kettlebell'
  | 'Cardio'
  | 'Acessório';

export type TrainingMethod =
  | 'straight' | 'pyramid_up' | 'pyramid_down' | 'dropset' | 'rest_pause'
  | 'cluster' | 'superset' | 'giant_set' | 'isometric' | 'interval'
  | 'failure' | 'tempo' | 'emom' | 'amrap' | 'myoreps' | 'mechanical_dropset' | 'gvt' | 'fst7' | 'method21' | 'custom';

export interface SetSegment {
  stageId?: string;
  completed?: boolean;
  metrics?: Record<string,string>;
  loadKg: string;
  actualReps: string;
  durationSeconds?: string;
  restSeconds?: string;
  note?: string;
}
export interface SetEntry {
  metrics?: Record<string,string>;
  completed: boolean;
  loadKg: string;
  actualReps: string;
  durationSeconds?: string;
  speedKmh?: string;
  distanceKm?: string;
  actualRounds?: string;
  rir?: string;
  sideEntries?: {left?: SetSegment; right?: SetSegment};
  rpe?: string;
  notes?: string;
  segments?: SetSegment[];
}

export type ExercisePhase = 'warmup' | 'workout';

export interface TermExplanation {
  term: string;
  meaning: string;
}

export interface ExerciseTemplate {
  id: string;
  name: string;
  englishName: string;
  aliases: string[];
  equipment: EquipmentType;
  /** Identical physical apparatus with two common PT-BR labels (e.g. Polia / Máquina on cable stacks). */
  compatibleEquipment?: EquipmentType[];
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  /** Verified paths inside yuhonas/free-exercise-db/main/exercises/ (optional if verified GIF-only) */
  imagePaths?: [string, string, ...string[]];
  /** Legacy optional media reference; never rendered without a rights-cleared catalog source. */
  gifPath?: string;
  steps: string[];
  tip: string;
}

export interface WorkoutExercise {
  id: string;
  templateId?: string;
  visualEquipment?: EquipmentType;
  trainingMethod?: TrainingMethod;
  prescription?: Prescription;
  methodNotes?: string;
  phase?: ExercisePhase;
  name: string;
  /** Plain-language subtitle decoding abbreviations right on the list row */
  plainSubtitle?: string;
  sets: number;
  reps: string;
  /** Exact per-set labels when sets vary (e.g. ['12', '10', '8'] or ['15', '12'] or ['5+5+5', ...]) */
  setLabels?: string[];
  /** Raw human-readable prescription from the PDF (e.g. "1x15 + 1x12", "20s - 8x", "4 tiros de 1min") */
  prescriptionLabel?: string;
  restSeconds: number;
  /** Custom rest display when non-standard (e.g. "10\" entre reps e 3'", "1' após completar 2 lados") */
  restLabel?: string;
  /** Optional prescribed load/intensity cue (e.g. "Leve e progressiva", "10 a 12 km/h") */
  prescribedLoad?: string;
  weightKg?: string;
  /** Hide numeric kg box for pure mobility/cardio/bodyweight time exercises */
  hideWeightInput?: boolean;
  notes?: string;
  /** Plain-Portuguese decoding of abbreviations/methods specific to this exercise */
  explanations?: TermExplanation[];
  equipment?: EquipmentType;
  primaryMuscles?: MuscleGroup[];
  secondaryMuscles?: MuscleGroup[];
  imagePaths?: [string, string, ...string[]];
  gifPath?: string;
  steps?: string[];
  tip?: string;
}

export interface WorkoutSplit {
  id: string;
  code: string;
  title: string;
  focus: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  id: string;
  studentName: string;
  goal?: string;
  cycle?: string;
  planTitle: string;
  source: 'template' | 'pdf' | 'text' | 'custom';
  sourceFileName?: string;
  updatedAt: string;
  splits: WorkoutSplit[];
}

export interface ExerciseProgress {
  /** Real weight/reps performed PER SET; optional to preserve v3 backups. */
  setEntries?: SetEntry[];
  completedSets: boolean[];
  weightKg: string;
  notes?: string;
}

export type ProgressMap = Record<string, ExerciseProgress>;

export const MUSCLE_LABELS_PT: Record<MuscleGroup, string> = {
  chest: 'Peitoral',
  shoulders: 'Ombros',
  triceps: 'Tríceps',
  lats: 'Dorsal',
  middle_back: 'Costas médias',
  lower_back: 'Lombar',
  traps: 'Trapézio',
  biceps: 'Bíceps',
  forearms: 'Antebraço',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posterior de coxa',
  glutes: 'Glúteos',
  calves: 'Panturrilha',
  abdominals: 'Abdômen',
  abductors: 'Abdutores',
  adductors: 'Adutores',
};
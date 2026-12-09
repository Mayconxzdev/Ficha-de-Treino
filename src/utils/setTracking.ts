import type { ExerciseProgress, SetEntry, WorkoutExercise, TrainingMethod } from '../types/workout';
import type { LoggedExercise, WorkoutSession } from '../types/diary';
import { isRecoveredDraft } from './sessionStatus';

export const TRAINING_METHODS: Record<TrainingMethod, { label: string; help: string }> = {
  straight: { label: 'Séries tradicionais', help: 'Registre a carga e as repetições realizadas em cada série.' },
  pyramid_up: { label: 'Pirâmide crescente', help: 'Aumente gradualmente a carga em cada série conforme prescrição; as repetições podem diminuir.' },
  pyramid_down: { label: 'Pirâmide decrescente', help: 'A carga pode diminuir ao longo das séries, conforme a ficha.' },
  dropset: { label: 'Drop set', help: 'Registre as reduções de carga como etapas dentro da mesma série, sem perder as repetições.' },
  rest_pause: { label: 'Rest-pause', help: 'Registre os blocos com micropausas dentro de uma série.' },
  cluster: { label: 'Cluster', help: 'Registre os miniblocos e a micropausa de cada série.' },
  superset: { label: 'Bi-set / super-set', help: 'Registre cada exercício separadamente e siga a sequência do personal.' },
  giant_set: { label: 'Série gigante', help: 'Registre cada exercício do circuito e suas séries separadamente.' },
  isometric: { label: 'Isometria', help: 'Registre os segundos mantidos em cada série.' },
  interval: { label: 'Intervalado / HIIT / Tabata', help: 'Registre a duração e os ciclos executados; carga em kg é opcional.' },
  failure: { label: 'Até a falha', help: 'Anote as repetições efetivamente realizadas e a carga usada.' },
  tempo: { label: 'Cadência controlada', help: 'Registre repetições e, se necessário, a cadência prescrita nas observações.' },
  emom: {label:'EMOM',help:'Comece cada bloco no minuto programado. Anote repetições e, quando houver carga, os quilos utilizados.'},
  amrap: {label:'AMRAP',help:'Registre o máximo de repetições ou rodadas dentro do tempo prescrito, sem alterar automaticamente a meta.'},
  myoreps: {label:'Myo-reps',help:'Registre a série de ativação e os miniblocos como etapas separadas para não perder cargas e repetições.'},
  mechanical_dropset: {label:'Drop set mecânico',help:'Registre cada variação ou ângulo como etapa; a carga pode permanecer igual.'},
  gvt: {label:'GVT / 10×10',help:'Registre as dez séries individualmente, com descanso e carga conforme a prescrição.'},
  method21: {label:'Método 21',help:'Registre os três segmentos da série de acordo com a amplitude prescrita.'},
  custom: {label:'Método personalizado',help:'Siga os alvos e as orientações definidos pelo personal.'},
  fst7: {label:'FST-7',help:'Registre as sete séries individualmente e siga o intervalo prescrito.'},
};

export function inferTrainingMethod(exercise: WorkoutExercise): TrainingMethod {
  if (exercise.trainingMethod && Object.hasOwn(TRAINING_METHODS,exercise.trainingMethod)) return exercise.trainingMethod;
  const text = [exercise.name, exercise.reps, exercise.prescriptionLabel, exercise.plainSubtitle,
    exercise.notes, exercise.methodNotes, exercise.restLabel, ...(exercise.explanations ?? []).map(e => e.term)].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\bfst\s*[-]?\s*7\b/.test(text)) return 'fst7';
  if (/\bgvt\b|\b10\s*[x×]\s*10\b/.test(text)) return 'gvt';
  if (/\bmyo\s*[-]?\s*reps\b/.test(text)) return 'myoreps';
  if (/\bdrop[\s-]*set\s*mecanico\b/.test(text)) return 'mechanical_dropset';
  if (/\bemom\b/.test(text)) return 'emom';
  if (/\bamrap\b/.test(text)) return 'amrap';
  if (/piramide\s*(?:crescente|ascendente)|carga\s*(?:aument|progressiv)|aumente.{0,30}carga/.test(text)) return 'pyramid_up';
  if (/piramide\s*(?:decrescente|descendente)/.test(text)) return 'pyramid_down';
  if (/drop[\s-]*set|dropset|strip[\s-]*set/.test(text)) return 'dropset';
  if (/rest[\s-]*pause/.test(text)) return 'rest_pause';
  if (/cluster/.test(text)) return 'cluster';
  if (/giant[\s-]*set|serie\s*gigante|tri[\s-]*set|circuito/.test(text)) return 'giant_set';
  if (/bi[\s-]*set|superset|super[\s-]*set/.test(text)) return 'superset';
  if (/tabata|hiit|intervalado|tiros\s*de/.test(text)) return 'interval';
  if (/isometr|prancha|sustenta|hold/.test(text)) return 'isometric';
  if (/ate\s*a\s*falha|failure|reps\s*max|\bmax\b/.test(text)) return 'failure';
  if (/\b(?:metodo|rosca)\s*21\b/.test(text)) return 'method21';
  if (/cadencia|tempo\s*[234]-[012]-[234]/.test(text)) return 'tempo';
  return 'straight';
}

export function setTarget(exercise: WorkoutExercise, index: number): string {
  if (exercise.setLabels?.[index]) return exercise.setLabels[index];
  const sequence = exercise.reps.split(/\s*[-–—]\s*/).filter(Boolean);
  if ((sequence.length >= 3 || inferTrainingMethod(exercise) === 'pyramid_up' || inferTrainingMethod(exercise) === 'pyramid_down') && sequence.length === exercise.sets && sequence.every(s => /^\d+(?:\+\d+)*$/.test(s))) return sequence[index];
  return exercise.reps;
}

export function normalizeLoad(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, '').replace(',', '.').slice(0, 9);
  if (!cleaned) return '';
  if (!/^\d{0,5}(?:\.\d{0,2})?$/.test(cleaned)) return cleaned.replace(/\.+/g, '.').slice(0, 8);
  return cleaned;
}
export function normalizeCount(raw: string): string { return raw.replace(/[^\d]/g,'').slice(0,5); }

export function getSetEntries(progress: ExerciseProgress, ex: WorkoutExercise): SetEntry[] {
  return Array.from({length: Math.max(1,ex.sets)}, (_, index) => ({
    metrics: progress.setEntries?.[index]?.metrics,
    completed: Boolean(progress.setEntries?.[index]?.completed ?? progress.completedSets?.[index]),
    loadKg: progress.setEntries?.[index]?.loadKg ?? (progress.setEntries? '':progress.weightKg ?? ''),
    actualReps: progress.setEntries?.[index]?.actualReps ?? '',
    durationSeconds: progress.setEntries?.[index]?.durationSeconds ?? '',
    speedKmh: progress.setEntries?.[index]?.speedKmh ?? '',
    distanceKm: progress.setEntries?.[index]?.distanceKm ?? '',
    actualRounds: progress.setEntries?.[index]?.actualRounds ?? '',
    rir: progress.setEntries?.[index]?.rir ?? '',
    sideEntries: progress.setEntries?.[index]?.sideEntries,
    rpe: progress.setEntries?.[index]?.rpe ?? '',
    notes: progress.setEntries?.[index]?.notes ?? '',
    segments: progress.setEntries?.[index]?.segments ?? [],
  }));
}

export function editSetEntry(progress: ExerciseProgress, ex: WorkoutExercise, index: number, patch: Partial<SetEntry>): ExerciseProgress {
  if (index < 0 || index >= ex.sets) return progress;
  const setEntries = getSetEntries(progress, ex);
  setEntries[index] = {...setEntries[index],...patch};
  return {...progress, setEntries, completedSets: setEntries.map(s=>s.completed), weightKg: setEntries[setEntries.length-1]?.loadKg ?? progress.weightKg};
}

export function snapshotSets(progress: ExerciseProgress, ex: WorkoutExercise): SetEntry[] {
  return getSetEntries(progress,ex).map(s=>({...s,metrics:s.metrics?{...s.metrics}:undefined,sideEntries:s.sideEntries?structuredClone(s.sideEntries):undefined,segments:s.segments?.map(v=>structuredClone(v)) ?? []}));
}

/** Index a diary once instead of sorting all historical sessions for every card and edit. */
export function indexLastExerciseSets(
  sessions: WorkoutSession[],
  options?: { excludeSessionIds?: Iterable<string> }
): (exercise: WorkoutExercise) => LoggedExercise | null {
 type Ranked={log:LoggedExercise;rank:number};
 const excluded=options?.excludeSessionIds?new Set(options.excludeSessionIds):null;
 const catalog=new Map<string,Ranked>(),fallback=new Map<string,Ranked>(),withoutTemplate=new Map<string,Ranked>();
 const catalogKey=(ex:LoggedExercise|WorkoutExercise)=>JSON.stringify([ex.templateId,ex.equipment??null]);
 const fallbackKey=(ex:LoggedExercise|WorkoutExercise)=>JSON.stringify(['exerciseId'in ex?ex.exerciseId:ex.id,ex.name,ex.equipment??null]);
 const add=(map:Map<string,Ranked>,key:string,value:Ranked)=>{if(!map.has(key))map.set(key,value);};
 let rank=0;
 for(const session of sessions.filter(s=>!isRecoveredDraft(s)&&!excluded?.has(s.id)).sort((a,b)=>b.finishedAt.localeCompare(a.finishedAt))){
  for(const log of session.exercises){
   if(log.setsCompleted<=0&&!log.setEntries?.some(r=>r.segments?.some(seg=>seg.completed)))continue;
   const value={log,rank:rank++};
   add(fallback,fallbackKey(log),value);
   if(log.templateId)add(catalog,catalogKey(log),value);else add(withoutTemplate,fallbackKey(log),value);
  }
 }
 return ex=>{
  if(!ex.templateId)return fallback.get(fallbackKey(ex))?.log??null;
  const a=catalog.get(catalogKey(ex)),b=withoutTemplate.get(fallbackKey(ex));
  return (!a?b:!b?a:a.rank<=b.rank?a:b)?.log??null;
 };
}
export function findLastExerciseSets(sessions:WorkoutSession[],exercise:WorkoutExercise):LoggedExercise|null{
 return indexLastExerciseSets(sessions)(exercise);
}

export type SetInputMode = 'load' | 'time' | 'reps-only';
/** Distinguish bodyweight/mobility REPS from isometric/timed routines.
 * hideWeightInput says nothing about timing: mobility 3×15 is still 15 reps.
 */
export function setInputMode(exercise: WorkoutExercise): SetInputMode {
  const method = inferTrainingMethod(exercise);
  if (method === 'interval' || method === 'isometric' || /(?:^|\s)\d+\s*(?:["″]|(?:segundos?|seg\.?|s|minutos?|mins?|min)\b)/i.test(exercise.reps)) return 'time';
  return exercise.hideWeightInput ? 'reps-only' : 'load';
}

/** Match only actually completed historical series. Legacy records have one
 * exercise-level load and no measured reps; never use prescription as history. */
export function previousCompletedSet(last: LoggedExercise | null | undefined, index: number): SetEntry | null {
  if (!last || index < 0) return null;
  if (last.setEntries?.length) {
    const row = last.setEntries[index];
    return row?.completed ? row : null;
  }
  if (!last.completedSets?.[index]) return null;
  return { completed: true, loadKg: last.weightKg ?? '', actualReps: '' };
}

export function formatPreviousSet(last: LoggedExercise | null | undefined, index: number, mode: SetInputMode): string {
  const row = previousCompletedSet(last, index);
  if (!row) return '—';
  const parts: string[] = [];
  if (mode === 'load' && row.loadKg !== '') parts.push(row.loadKg.replace('.', ',') + ' kg');
  if (mode === 'time' && row.durationSeconds) parts.push(row.durationSeconds + ' s');
  if (row.actualReps) parts.push(row.actualReps + ' reps');
  return parts.join(' × ') || 'Sem valores';
}

/** Copy only an empty load/time field. Never rewrite completed sets,
 * actual reps, notes, segments or intentionally entered zero. */
export function previousLoadPatch(row: SetEntry, last: LoggedExercise | null | undefined, index: number, mode: SetInputMode): Partial<SetEntry> | null {
  if (row.completed || mode === 'reps-only') return null;
  const previous = previousCompletedSet(last, index);
  if (!previous) return null;
  if (mode === 'time') return !row.durationSeconds && previous.durationSeconds ? { durationSeconds: previous.durationSeconds } : null;
  return row.loadKg === '' && previous.loadKg !== '' ? { loadKg: previous.loadKg } : null;
}

export function formatLastSets(last: LoggedExercise | null, ex: WorkoutExercise): string {
  if (!last) return 'Primeira vez: registre cada série para comparar no próximo treino.';
  const mode = setInputMode(ex);
  const length = last.setEntries?.length || last.completedSets?.length || 0;
  return Array.from({length}, (_, i)=>({i, value:formatPreviousSet(last,i,mode)}))
    .filter(({value})=>value!=='—').map(({i,value})=>`${i+1}ª: ${value}`).join(' · ') || 'Sem valores registrados';
}

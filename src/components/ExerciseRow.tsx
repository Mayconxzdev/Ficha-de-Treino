import {MetricRows} from './MetricRows';
import { Eye, Pencil } from 'lucide-react';
import {
  resolveCatalogVisual,
  getExerciseImageUrls,
} from '../data/exerciseCatalog';
import { getExerciseGifUrl } from '../data/exerciseGifs';
import type { ExerciseProgress, WorkoutExercise } from '../types/workout';
import {getPrescription,prescriptionHeadline,recoveryHeadline,durationLabel} from '../utils/trainingPrescription';
import { SetTracker } from './SetTracker';
import type { LoggedExercise } from '../types/diary';
import type { SetEntry } from '../types/workout';
import { getSetEntries, TRAINING_METHODS } from '../utils/setTracking';

interface ExerciseRowProps {
  index: number;
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
  onToggleSet?: (setIndex: number) => void;
  onWeightChange?: (weight: string) => void;
  onSetChange?: (index: number, patch: Partial<SetEntry>) => void;
  readOnly?: boolean;
  showSharedLoads?: boolean;
  previous?: LoggedExercise | null;
}

export function ExerciseRow({
  index,
  exercise,
  progress,
  isSelected,
  onSelect,
  onEdit,
  onToggleSet,
  onSetChange,
  previous,
  readOnly = false,
  showSharedLoads = true,
}: ExerciseRowProps) {
  const completedCount = progress.completedSets.filter(Boolean).length;
  const isAllDone =
    progress.completedSets.length > 0 &&
    completedCount === progress.completedSets.length;
  const matched = resolveCatalogVisual(exercise);
  const liveImagePaths = matched?.imagePaths;
  const thumbUrls = getExerciseImageUrls(liveImagePaths);
  const gifUrl = matched && !thumbUrls ? getExerciseGifUrl(exercise) : null;

  return (
    <article
      className={`rounded-2xl border transition-colors ${
        isSelected
          ? 'bg-neutral-50 dark:bg-[#202020] border-neutral-900 dark:border-neutral-100 shadow-xs'
          : isAllDone
          ? 'bg-neutral-50/70 dark:bg-[#121212] border-neutral-200/80 dark:border-[#262626]'
          : 'bg-white dark:bg-[#171717] border-neutral-200 dark:border-[#303030] hover:border-neutral-400 dark:hover:border-neutral-600'
      }`}
    >
      <div className="p-4 space-y-3.5">
        {/* Top Row: Thumbnail + Title/Meta + Inspect Action */}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onSelect}
            aria-label={`Ver demonstração visual de ${exercise.name}`}
            className="flex items-start gap-3 text-left min-w-0 flex-1 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100 rounded-lg"
          >
            {/* Compact visual thumbnail */}
            <div
              className={`w-12 h-12 rounded-xl overflow-hidden border border-stone-200/80 dark:border-zinc-800 shrink-0 flex items-center justify-center ${
                gifUrl ? 'bg-white' : 'bg-stone-100 dark:bg-zinc-900'
              }`}
            >
              {thumbUrls ? (
                <img
                  src={thumbUrls[0]}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : gifUrl ? (
                <img
                  src={gifUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <span className="font-mono text-xs font-medium text-stone-500 dark:text-zinc-400 tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-stone-400 dark:text-zinc-500 tabular-nums shrink-0">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3
                  className={`text-sm sm:text-base font-semibold leading-snug line-clamp-2 transition-colors ${
                    isAllDone
                      ? 'text-neutral-400 dark:text-neutral-500 line-through'
                      : 'text-neutral-900 dark:text-neutral-100'
                  }`}
                >
                  {exercise.name}
                </h3>
              </div>

              {/* Unboxed Clean Metadata */}
              <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                <span className="font-mono font-medium text-stone-700 dark:text-zinc-300">
                  {prescriptionHeadline(exercise)}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{recoveryHeadline(exercise)}</span>
                {exercise.equipment && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{exercise.equipment}</span>
                  </>
                )}
              </p>

              {/* Plain-language subtitle decoding acronyms or method */}
              {exercise.plainSubtitle && (
                <p className="mt-1 text-xs text-stone-500/90 dark:text-zinc-400/90 leading-snug">
                  {exercise.plainSubtitle}
                </p>
              )}
            </div>
          </button>

          {onEdit && <button type="button" onClick={onEdit} aria-label={`Editar ${exercise.name}`} className="min-h-[44px] min-w-[44px] rounded-xl border border-neutral-200 dark:border-[#303030] text-neutral-700 dark:text-neutral-200 inline-flex justify-center items-center hover:bg-neutral-100 dark:hover:bg-[#262626]"><Pencil className="w-4 h-4" /></button>}
          {/* Direct Visual Preview Button */}
          <button
            type="button"
            onClick={onSelect}
            aria-label={`Abrir execução de ${exercise.name}`}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100 ${
              isSelected
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#262626]'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span className="hidden sm:inline">{isSelected ? 'Em foco' : 'Ver'}</span>
          </button>
        </div>

        <div className="pt-1">
          {readOnly ? (
            <SharedSetRows exercise={exercise} progress={progress} previous={previous} showLoads={showSharedLoads} />
          ) : (
            <SetTracker exercise={exercise} progress={progress} previous={previous} onSetChange={onSetChange!} onToggleSet={onToggleSet!}/>
          )}
        </div>
      </div>
    </article>
  );
}

/** Reuses the normal exercise card without ever exposing inputs to shared recipients. */
export function SharedSetRows({ exercise, progress, previous, showLoads = true }: {
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  previous?: LoggedExercise | null;
  showLoads?: boolean;
}) {
  const p=getPrescription(exercise),entries=getSetEntries(progress,exercise);
  return <div className="space-y-2.5" aria-label={'Séries da ficha: '+exercise.name}>
    <span className="block text-[11px] font-semibold text-neutral-800 dark:text-neutral-200">{p.protocol==='hiit'?'HIIT':p.protocol==='tabata'?'Tabata':TRAINING_METHODS[p.method].label}</span>
    {p.group&&<p className="text-xs text-stone-500">Grupo {p.group}</p>}
    {p.tempo&&<p className="text-xs text-stone-500">Cadência: {p.tempo}</p>}
    <MetricRows exercise={exercise} entries={entries} previous={previous} showLoads={showLoads}/>
    {p.stageTargets.length>0&&<p className="text-xs text-stone-500">Etapas: {p.stageTargets.join(' → ')}{p.microRestSeconds!==undefined?' · Micropausa '+durationLabel(p.microRestSeconds):''}</p>}
    {!showLoads&&<p className="text-[11px] text-stone-500">Registros de execução não compartilhados.</p>}
  </div>;
}

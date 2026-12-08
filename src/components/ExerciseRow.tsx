import { Check, Eye, Pencil } from 'lucide-react';
import {
  findCatalogExerciseById,
  getExerciseImageUrls,
} from '../data/exerciseCatalog';
import { getExerciseGifUrl } from '../data/exerciseGifs';
import type { ExerciseProgress, WorkoutExercise } from '../types/workout';
import { formatRestLabel } from '../utils/workoutLogic';

interface ExerciseRowProps {
  index: number;
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
  onToggleSet: (setIndex: number) => void;
  onWeightChange: (weight: string) => void;
}

export function ExerciseRow({
  index,
  exercise,
  progress,
  isSelected,
  onSelect,
  onEdit,
  onToggleSet,
  onWeightChange,
}: ExerciseRowProps) {
  const completedCount = progress.completedSets.filter(Boolean).length;
  const isAllDone =
    progress.completedSets.length > 0 &&
    completedCount === progress.completedSets.length;
  const liveImagePaths =
    findCatalogExerciseById(exercise.templateId)?.imagePaths ?? exercise.imagePaths;
  const thumbUrls = getExerciseImageUrls(liveImagePaths);
  const gifUrl = !thumbUrls ? getExerciseGifUrl(exercise) : null;

  return (
    <article
      className={`rounded-2xl border transition-colors ${
        isSelected
          ? 'bg-white dark:bg-[#161619] border-teal-600/60 dark:border-teal-400/60'
          : isAllDone
          ? 'bg-stone-50/80 dark:bg-[#121214] border-stone-200/70 dark:border-zinc-800/70'
          : 'bg-white dark:bg-[#141416] border-stone-200/80 dark:border-zinc-800/90 hover:border-stone-300 dark:hover:border-zinc-700'
      }`}
    >
      <div className="p-4 space-y-3.5">
        {/* Top Row: Thumbnail + Title/Meta + Inspect Action */}
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onSelect}
            aria-label={`Ver demonstração visual de ${exercise.name}`}
            className="flex items-start gap-3 text-left min-w-0 flex-1 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 rounded-lg"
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
                      ? 'text-stone-400 dark:text-zinc-500 line-through'
                      : 'text-stone-900 dark:text-zinc-100 group-hover:text-teal-700 dark:group-hover:text-teal-300'
                  }`}
                >
                  {exercise.name}
                </h3>
              </div>

              {/* Unboxed Clean Metadata */}
              <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                <span className="font-mono font-medium text-stone-700 dark:text-zinc-300">
                  {exercise.prescriptionLabel ?? `${exercise.sets}×${exercise.reps}`}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{exercise.restLabel ?? formatRestLabel(exercise.restSeconds)}</span>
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

          {onEdit && <button type="button" onClick={onEdit} aria-label={`Editar ${exercise.name}`} className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-300 inline-flex justify-center items-center hover:bg-teal-50 dark:hover:bg-teal-950/30"><Pencil className="w-4 h-4" /></button>}
          {/* Direct Visual Preview Button */}
          <button
            type="button"
            onClick={onSelect}
            aria-label={`Abrir execução de ${exercise.name}`}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-600 ${
              isSelected
                ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800/80'
            }`}
          >
            <Eye className="w-4 h-4" />
            <span className="hidden sm:inline">Ver</span>
          </button>
        </div>

        {/* Bottom Row: Tappable 44px+ Set Buttons + Inline Weight Input or Load Cue */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={`Séries de ${exercise.name}`}
          >
            {progress.completedSets.map((done, setIdx) => {
              const label = exercise.setLabels?.[setIdx] ?? `S${setIdx + 1}`;
              return (
                <button
                  key={setIdx}
                  type="button"
                  onClick={() => onToggleSet(setIdx)}
                  aria-pressed={done}
                  aria-label={`${exercise.name}, série ${setIdx + 1} de ${exercise.sets} (${label})${done ? ' concluída' : ''}`}
                  className={`min-h-[44px] min-w-[44px] px-3 rounded-xl font-mono text-xs font-semibold tabular-nums inline-flex items-center justify-center gap-1 transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    done
                      ? 'bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950'
                      : 'bg-stone-100 dark:bg-zinc-900 text-stone-700 dark:text-zinc-300 border border-stone-200/80 dark:border-zinc-800 hover:border-stone-300 dark:hover:border-zinc-600'
                  }`}
                >
                  {done ? (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  ) : (
                    <span>{label}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Inline Weight (kg) Field or Prescribed Load/Pace Text */}
          {!exercise.hideWeightInput ? (
            <div className="flex items-center gap-1.5 rounded-xl bg-stone-50 dark:bg-zinc-900 border border-stone-200/80 dark:border-zinc-800 px-3 min-h-[44px]">
              <label htmlFor={`weight-${exercise.id}`} className="sr-only">
                Carga em kg para {exercise.name}
              </label>
              <input
                id={`weight-${exercise.id}`}
                type="text"
                inputMode="decimal"
                value={progress.weightKg}
                onChange={(e) => onWeightChange(e.target.value)}
                placeholder="0"
                aria-label={`Carga em kg para ${exercise.name}`}
                className="w-12 bg-transparent font-mono text-sm font-semibold tabular-nums text-right text-stone-900 dark:text-zinc-100 placeholder:text-stone-400 dark:placeholder:text-zinc-600 focus:outline-none"
              />
              <span className="text-xs text-stone-500 dark:text-zinc-400 select-none">
                kg
              </span>
            </div>
          ) : exercise.prescribedLoad ? (
            <span className="text-xs font-mono font-medium text-stone-600 dark:text-zinc-300 tabular-nums">
              {exercise.prescribedLoad}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

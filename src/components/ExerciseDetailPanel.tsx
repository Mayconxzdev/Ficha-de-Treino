import {resolveFields,resolveStages,fieldCaption} from '../utils/exerciseMetrics';
import {PrescriptionSummary} from './PrescriptionSummary';
import { useMemo, useState } from 'react';
import { Timer, Trash2, X, Pencil, ArrowUp, ArrowDown } from 'lucide-react';
import type { ExerciseProgress, WorkoutExercise } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { buildPracticalGuide } from '../utils/exerciseInterpreter';
import { detectExerciseExplanations } from '../utils/gymGlossary';
import {getPrescription,prescriptionHeadline,recoveryHeadline} from '../utils/trainingPrescription';
import { inferTrainingMethod, TRAINING_METHODS } from '../utils/setTracking';
import { formatRestLabel } from '../utils/workoutLogic';
import { ExerciseVisualStage } from './ExerciseVisualStage';
import { MuscleMap } from './MuscleMap';
import { resolveCatalogVisual } from '../data/exerciseCatalog';

interface ExerciseDetailPanelProps {
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  selectedIndex?: number;
  totalExercises?: number;
  onStartRest: (seconds: number, exerciseName: string) => void;
  onWeightChange: (weight: string) => void;
  onEdit?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove?: () => void;
  onCloseMobile?: () => void;
  isSheet?: boolean;
  readOnly?: boolean;
}

export function ExerciseDetailPanel({
  exercise,
  selectedIndex,
  totalExercises,
  onStartRest,
  onEdit,
  onMoveUp,
  onMoveDown,
  onRemove,
  onCloseMobile,
  isSheet = false,
  readOnly = false,
}: ExerciseDetailPanelProps) {
  const [viewMode, setViewMode] = useState<'execution' | 'anatomy'>('execution');

  const verifiedTemplate = resolveCatalogVisual(exercise);
  // A stored template ID with mismatched equipment cannot authorize old guidance.
  const allowsInstructions = !!verifiedTemplate || !exercise.templateId;
  const steps = !allowsInstructions ? undefined : (exercise.steps?.filter(Boolean).length ? exercise.steps : verifiedTemplate?.steps);
  const attentionTip = allowsInstructions ? (exercise.tip || verifiedTemplate?.tip) : undefined;
  const primaryLabel = (allowsInstructions ? (verifiedTemplate?.primaryMuscles??exercise.primaryMuscles) : undefined)
    ?.map((m) => MUSCLE_LABELS_PT[m])
    .join(', ');

  const prescriptionDisplay =
    prescriptionHeadline(exercise);
  const restDisplay = recoveryHeadline(exercise);
  const prescription=getPrescription(exercise);
  const isClusterSet = prescription.microRestSeconds!==undefined&&prescription.microRestSeconds>0&&['cluster','rest_pause','myoreps'].includes(prescription.method);

  const practicalGuide = useMemo(() => {
    const raw=exercise.prescription;
    if(raw&&(raw.fields!==undefined||raw.stages?.length||raw.endCondition||raw.targets?.some(t=>t.fields!==undefined||t.stages?.length||t.endCondition))){
      const names=[...new Set(Array.from({length:exercise.sets},(_,i)=>[...resolveFields(exercise,i),...resolveStages(exercise,i).flatMap(s=>s.resolvedFields)]).flat().map(fieldCaption))];
      return {whatToDo:'Siga a ordem, os alvos e as condições de cada bloco da ficha.',intensityCue:names.length?'Registre apenas os valores realizados: '+names.join(' · ')+'.':'Confirme a execução conforme a orientação do personal.',rhythmCue:'Respeite o descanso definido em cada bloco e as orientações individuais.'};
    }
    return buildPracticalGuide(exercise);
  }, [exercise]);
  const decodedTerms = useMemo(() => {
    if (exercise.explanations && exercise.explanations.length > 0) {
      return exercise.explanations;
    }
    return detectExerciseExplanations({
      name: exercise.name,
      reps: exercise.reps,
      prescriptionLabel: exercise.prescriptionLabel,
      restLabel: exercise.restLabel,
      prescribedLoad: exercise.prescribedLoad,
      notes: exercise.notes,
    });
  }, [exercise]);

  return (
    <div
      className={
        isSheet
          ? 'flex flex-col max-h-[88dvh]'
          : 'rounded-2xl bg-white dark:bg-[#141416] border border-stone-200/80 dark:border-zinc-800/90 shadow-xs p-5 space-y-5'
      }
    >
      {/* Mobile sheet grab handle & header */}
      {isSheet && (
        <div className="shrink-0 pt-2.5 pb-3 px-5 border-b border-stone-200/80 dark:border-zinc-800">
          <div
            className="w-10 h-1 bg-stone-300 dark:bg-zinc-700 rounded-full mx-auto mb-3"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100 leading-snug">
                {exercise.name}
              </h2>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                {prescriptionDisplay} · {restDisplay}
                {exercise.equipment ? ` · ${exercise.equipment}` : ''}
              </p>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Fechar detalhes do exercício"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className={isSheet ? 'overflow-y-auto px-5 py-4 space-y-5' : 'space-y-5'}>
        {/* Desktop Header */}
        {!isSheet && (
          <div className="space-y-2.5">
            {selectedIndex !== undefined && totalExercises !== undefined && totalExercises > 0 && (
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-zinc-800/80">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 rounded-full">
                  Exercício selecionado · {String(selectedIndex + 1).padStart(2, '0')} de {String(totalExercises).padStart(2, '0')}
                </span>
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-stone-900 dark:text-zinc-100 leading-snug">
                {exercise.name}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                {prescriptionDisplay} · {restDisplay}
                {exercise.equipment ? ` · ${exercise.equipment}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!readOnly && isClusterSet && (
                <button
                  type="button"
                  onClick={() => onStartRest(prescription.microRestSeconds!, `${exercise.name} (pausa curta)`)}
                  aria-label="Iniciar micropausa prescrita"
                  className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-mono font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {formatRestLabel(prescription.microRestSeconds!)}
                </button>
              )}
              {!readOnly && exercise.restSeconds>0 && !prescription.canTimer && !prescription.needsReview && <button
                type="button"
                onClick={() => onStartRest(exercise.restSeconds, exercise.name)}
                aria-label={`Iniciar descanso de ${formatRestLabel(exercise.restSeconds)}`}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Timer className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>{formatRestLabel(exercise.restSeconds)}</span>
              </button>}
            </div>
            </div>
          </div>
        )}

        {/* 2-Tab Visual Switcher: Execução | Músculos */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900"
          role="tablist"
          aria-label="Modo de visualização do exercício"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'execution'}
            onClick={() => setViewMode('execution')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'execution'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            Execução
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'anatomy'}
            onClick={() => setViewMode('anatomy')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'anatomy'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            Músculos
          </button>
        </div>

        {/* Visual Stage */}
        {viewMode === 'execution' ? (
          <ExerciseVisualStage exercise={exercise} />
        ) : (
          <div className="rounded-2xl bg-stone-50 dark:bg-zinc-900/70 border border-stone-200/70 dark:border-zinc-800 p-4">
            <MuscleMap
              primary={allowsInstructions?(verifiedTemplate?.primaryMuscles??exercise.primaryMuscles):undefined}
              secondary={allowsInstructions?(verifiedTemplate?.secondaryMuscles??exercise.secondaryMuscles):undefined}
            />
          </div>
        )}

        <PrescriptionSummary exercise={exercise}/>
        {/* Universal Plain-Portuguese Practical Prescription Guide (for EVERY exercise) */}
        <div className="rounded-xl bg-teal-50/60 dark:bg-teal-950/25 border border-teal-200/70 dark:border-teal-900/50 px-4 py-3.5 space-y-3">
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-teal-800 dark:text-teal-300">
              O que a ficha pede aqui
            </h3>
            <p className="text-xs sm:text-sm leading-relaxed text-stone-800 dark:text-zinc-200">
              {practicalGuide.whatToDo}
            </p>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
              {practicalGuide.intensityCue}
            </p>
          </div>

          {decodedTerms.length > 0 && (
            <dl className="pt-2.5 border-t border-teal-200/60 dark:border-teal-900/50 space-y-2 text-xs leading-relaxed">
              {decodedTerms.map((item) => (
                <div key={item.term} className="space-y-0.5">
                  <dt className="font-mono font-semibold text-stone-900 dark:text-zinc-100">
                    {item.term}
                  </dt>
                  <dd className="text-stone-700 dark:text-zinc-300">
                    {item.meaning}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Show only what is not already editable per-series on the left. */}
        <div className={`grid gap-3 pt-1 ${exercise.prescribedLoad ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {exercise.prescribedLoad && <div className="rounded-xl bg-stone-50 dark:bg-zinc-900/70 border border-stone-200/70 dark:border-zinc-800 px-3.5 py-2.5">
            <span className="block text-xs text-stone-500 dark:text-zinc-400">Orientação de carga/ritmo</span>
            <p className="mt-1 text-sm font-medium text-stone-900 dark:text-zinc-100">{exercise.prescribedLoad}</p>
          </div>}

          <div className="rounded-xl bg-stone-50 dark:bg-zinc-900/70 border border-stone-200/70 dark:border-zinc-800 px-3.5 py-2.5">
            <span className="block text-xs text-stone-500 dark:text-zinc-400">
              Alvo principal
            </span>
            <p className="mt-1 text-sm font-medium text-stone-900 dark:text-zinc-100 truncate">
              {primaryLabel || 'Corpo todo'}
            </p>
          </div>
        </div>

        {/* Advanced methods only: the standard set logger already explains regular sets. */}
        {(inferTrainingMethod(exercise) !== 'straight' || !!exercise.methodNotes) && (
          <div className="rounded-xl border border-stone-200 dark:border-zinc-700 px-3.5 py-3 space-y-1">
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">{prescription.protocol==='hiit'?'HIIT':prescription.protocol==='tabata'?'Tabata':TRAINING_METHODS[prescription.method].label}</span>
            <p className="text-xs text-stone-600 dark:text-zinc-400">{exercise.methodNotes || TRAINING_METHODS[inferTrainingMethod(exercise)].help}</p>
          </div>
        )}
        {/* Execution Steps */}
        {steps && steps.length > 0 ? (
          <div className="space-y-2.5 pt-2 border-t border-stone-200/80 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
              Como executar
            </h3>
            <ol className="space-y-2.5 text-sm leading-relaxed text-stone-600 dark:text-zinc-300">
              {steps.map((step, index) => (
                <li key={index} className="flex gap-2.5">
                  <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums pt-0.5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="text-xs text-stone-500 dark:text-zinc-400 border-t border-stone-200 dark:border-zinc-800 pt-3">
            Esta variação ainda não possui instruções de execução verificadas. Confirme o movimento com quem prescreveu sua ficha.
          </p>
        )}

        {/* Rhythm, Personal Trainer Note & Execution Tip */}
        <div className="space-y-2 pt-3 border-t border-stone-200/80 dark:border-zinc-800 text-sm">
          <p className="text-stone-600 dark:text-zinc-300">
            <span className="font-medium text-stone-800 dark:text-zinc-100">
              Ritmo e respiração:{' '}
            </span>
            {practicalGuide.rhythmCue}
          </p>
          {exercise.notes && (
            <p className="text-stone-700 dark:text-zinc-200">
              <span className="font-medium text-stone-900 dark:text-zinc-100">
                Obs. da ficha:{' '}
              </span>
              {exercise.notes}
            </p>
          )}
          {attentionTip && (
            <p className="text-stone-600 dark:text-zinc-400">
              <span className="font-medium text-stone-800 dark:text-zinc-200">
                Ponto de atenção:{' '}
              </span>
              {attentionTip}
            </p>
          )}
        </div>

        {/* Footer Attribution & Subtle Remove Action */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-200/80 dark:border-zinc-800">
          <span className="text-xs text-stone-400 dark:text-zinc-500">
            Fotos: free-exercise-db
          </span>
          <div className="flex gap-1.5 flex-wrap items-center justify-end">
          {onMoveUp && <button type="button" title="Mover acima" aria-label="Mover exercício acima" onClick={onMoveUp} className="min-h-10 min-w-10 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center"><ArrowUp className="w-4 h-4"/></button>}
          {onMoveDown && <button type="button" title="Mover abaixo" aria-label="Mover exercício abaixo" onClick={onMoveDown} className="min-h-10 min-w-10 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-center"><ArrowDown className="w-4 h-4"/></button>}
          {onEdit && <button type="button" onClick={onEdit} className="min-h-10 rounded-lg px-3 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 inline-flex items-center gap-1"><Pencil className="w-3.5 h-3.5"/> Editar/trocar</button>}
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remover ${exercise.name} do treino`}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remover</span>
            </button>
          )}
          </div>
        </div>
      </div>

      {/* Mobile Sheet Bottom Quick Rest CTA */}
      {isSheet && !readOnly && !prescription.canTimer && !prescription.needsReview && (
        <div className="shrink-0 px-5 py-3.5 border-t border-stone-200/80 dark:border-zinc-800 bg-white dark:bg-[#141416] flex items-center gap-2">
          {isClusterSet && (
            <button
              type="button"
              onClick={() => {
                onStartRest(prescription.microRestSeconds!, `${exercise.name} (pausa curta)`);
                onCloseMobile?.();
              }}
              className="min-h-[48px] px-4 rounded-xl border border-stone-200 dark:border-zinc-700 text-stone-800 dark:text-zinc-100 text-sm font-mono font-semibold whitespace-nowrap transition-colors"
            >
              {formatRestLabel(prescription.microRestSeconds!)}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onStartRest(exercise.restSeconds, exercise.name);
              onCloseMobile?.();
            }}
            className="flex-1 min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <Timer className="w-4 h-4" />
            <span>Iniciar descanso ({formatRestLabel(exercise.restSeconds)})</span>
          </button>
        </div>
      )}
    </div>
  );
}
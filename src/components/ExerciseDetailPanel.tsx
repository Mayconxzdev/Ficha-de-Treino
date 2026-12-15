import {useCatalogReady} from './useCatalogReady';
import { useMemo, useState } from 'react';
import { Calculator, Timer, Trash2, X, Pencil, ArrowUp, ArrowDown } from 'lucide-react';
import { PlateCalculatorModal } from './PlateCalculatorModal';
import type { ExerciseProgress, WorkoutExercise } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { buildPracticalGuide } from '../utils/exerciseInterpreter';
import { detectExerciseExplanations } from '../utils/gymGlossary';
import {getPrescription,prescriptionHeadline,recoveryHeadline} from '../utils/trainingPrescription';
import { formatRestLabel } from '../utils/workoutLogic';
import { ExerciseVisualStage } from './ExerciseVisualStage';
import { MuscleMap } from './MuscleMap';
import { resolveCatalogIdentity, resolveCatalogVisual } from '../data/exerciseCatalog';
import { isEquipmentCompatible } from '../utils/exerciseMediaSafety';

interface ExerciseDetailPanelProps {
  exercise: WorkoutExercise;
  progress: ExerciseProgress;
  selectedIndex?: number;
  totalExercises?: number;
  onStartRest: (seconds: number, exerciseName: string) => void;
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
  progress,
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
  const [plateCalcOpen, setPlateCalcOpen] = useState(false);

  useCatalogReady(exercise.templateId);
  const verifiedTemplate = resolveCatalogVisual(exercise);
  const identityTemplate = verifiedTemplate ?? resolveCatalogIdentity(exercise);
  // Media remains locked to exact/compatible equipment, while known anatomical muscles persist honestly.
  const allowsInstructions = Boolean(
    verifiedTemplate || (identityTemplate && isEquipmentCompatible(identityTemplate, exercise.equipment)) || (!exercise.templateId && !identityTemplate)
  );
  const primaryMuscles = verifiedTemplate?.primaryMuscles ?? (exercise.primaryMuscles?.length ? exercise.primaryMuscles : identityTemplate?.primaryMuscles);
  const secondaryMuscles = verifiedTemplate?.secondaryMuscles ?? (exercise.secondaryMuscles?.length ? exercise.secondaryMuscles : identityTemplate?.secondaryMuscles);
  const steps = allowsInstructions ? (verifiedTemplate?.steps.length ? verifiedTemplate.steps : exercise.steps?.filter(Boolean).length ? exercise.steps : identityTemplate?.steps) : undefined;
  const rawTip = allowsInstructions ? ((verifiedTemplate ?? identityTemplate)?.tip || exercise.tip) : undefined;
  const attentionTip = rawTip && !/^(Fonte:|Demonstração do catálogo)/i.test(rawTip) ? rawTip : undefined;
  const primaryLabel = primaryMuscles?.map((m) => MUSCLE_LABELS_PT[m]).join(', ');

  const prescriptionDisplay =
    prescriptionHeadline(exercise);
  const restDisplay = recoveryHeadline(exercise);
  const prescription=getPrescription(exercise);
  const isClusterSet = prescription.microRestSeconds!==undefined&&prescription.microRestSeconds>0&&['cluster','rest_pause','myoreps'].includes(prescription.method);
  const showPlateCalc = !exercise.hideWeightInput && ['Barra', 'Barra W', 'Barra H', 'Barra T', 'Smith', 'Máquina'].includes(exercise.equipment ?? '');
  const numericWeight = Number((progress.weightKg || progress.setEntries?.find((s) => s.loadKg)?.loadKg || '').replace(',', '.')) || 60;
  const defaultBar = exercise.equipment === 'Barra W' || exercise.equipment === 'Barra H' ? 10 : exercise.equipment === 'Smith' || exercise.equipment === 'Máquina' ? 0 : 20;

  const practicalGuide = useMemo(() => buildPracticalGuide(exercise), [exercise]);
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
          : 'rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] shadow-xs p-5 space-y-5'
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
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-100 dark:border-[#262626]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-100 dark:bg-[#262626] px-2.5 py-0.5 rounded-full">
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
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#303030] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Timer className="w-3.5 h-3.5" />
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
          <div className="rounded-2xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] p-4">
            <MuscleMap
              primary={primaryMuscles}
              secondary={secondaryMuscles}
            />
          </div>
        )}

        {decodedTerms.length > 0 && (
          <details className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-neutral-800 dark:text-neutral-200">
              Significado das siglas desta ficha ({decodedTerms.length})
            </summary>
            <dl className="mt-2.5 pt-2.5 border-t border-neutral-200 dark:border-[#303030] space-y-2 leading-relaxed">
              {decodedTerms.map((item) => (
                <div key={item.term} className="space-y-0.5">
                  <dt className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                    {item.term}
                  </dt>
                  <dd className="text-neutral-600 dark:text-neutral-300">
                    {item.meaning}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        )}

        {(viewMode==='execution'||exercise.prescribedLoad)&&<div className={`grid gap-3 pt-1 ${exercise.prescribedLoad && viewMode==='execution' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {exercise.prescribedLoad && <div className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3.5 py-2.5">
            <span className="block text-xs text-neutral-500 dark:text-neutral-400">Orientação de carga/ritmo</span>
            <p className="mt-1 text-sm font-medium text-neutral-900 dark:text-neutral-100">{exercise.prescribedLoad}</p>
          </div>}

          {viewMode==='execution'&&primaryLabel&&<div className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-xs text-neutral-500 dark:text-neutral-400">
                Alvo principal
              </span>
              <p className="mt-1 text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                {primaryLabel || 'Não informado'}
              </p>
            </div>
            {showPlateCalc && (
              <button
                type="button"
                onClick={() => setPlateCalcOpen(true)}
                aria-label="Abrir calculadora de anilhas"
                className="min-h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-[#353535] bg-white dark:bg-[#171717] text-xs font-medium inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-[#262626] shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" /> Anilhas
              </button>
            )}
          </div>}
        </div>}
        {!primaryLabel && showPlateCalc && viewMode === 'execution' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setPlateCalcOpen(true)}
              aria-label="Abrir calculadora de anilhas"
              className="min-h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-[#353535] bg-neutral-50 dark:bg-[#202020] text-xs font-medium inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-[#262626]"
            >
              <Calculator className="w-3.5 h-3.5" /> Calcular anilhas
            </button>
          </div>
        )}

        {/* Execution Steps */}
        {steps && steps.length > 0 ? (
          <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-[#303030]">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Como executar
            </h3>
            <ol className="space-y-2.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              {steps.map((step, index) => (
                <li key={index} className="flex gap-2.5">
                  <span className="font-mono text-xs font-semibold text-neutral-900 dark:text-neutral-200 tabular-nums pt-0.5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 border-t border-neutral-200 dark:border-[#303030] pt-3">
            Siga as orientações da sua ficha e confirme a execução com seu personal.
          </p>
        )}

        {/* Rhythm, Personal Trainer Note & Execution Tip */}
        {(exercise.notes || attentionTip || (exercise.prescription?.tempo && practicalGuide.rhythmCue)) && (
          <div className="space-y-2 pt-3 border-t border-neutral-200 dark:border-[#303030] text-sm">
            {exercise.notes && (
              <p className="text-neutral-800 dark:text-neutral-200">
                <span className="font-medium text-neutral-900 dark:text-neutral-100">
                  Obs. da ficha:{' '}
                </span>
                {exercise.notes}
              </p>
            )}
            {attentionTip && (
              <p className="text-neutral-600 dark:text-neutral-400">
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  Ponto de atenção:{' '}
                </span>
                {attentionTip}
              </p>
            )}
            {exercise.prescription?.tempo && practicalGuide.rhythmCue && (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {practicalGuide.rhythmCue}
              </p>
            )}
          </div>
        )}

        {/* Subtle Edit / Reorder / Remove Actions */}
        {(onMoveUp || onMoveDown || onEdit || onRemove) && (
          <div className="flex gap-1.5 flex-wrap items-center justify-end pt-3 border-t border-neutral-200 dark:border-[#303030]">
            {onMoveUp && <button type="button" title="Mover acima" aria-label="Mover exercício acima" onClick={onMoveUp} className="min-h-10 min-w-10 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#262626] flex items-center justify-center"><ArrowUp className="w-4 h-4"/></button>}
            {onMoveDown && <button type="button" title="Mover abaixo" aria-label="Mover exercício abaixo" onClick={onMoveDown} className="min-h-10 min-w-10 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#262626] flex items-center justify-center"><ArrowDown className="w-4 h-4"/></button>}
            {onEdit && <button type="button" onClick={onEdit} className="min-h-10 rounded-lg px-3 text-xs font-semibold text-neutral-900 dark:text-neutral-100 bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#303030] inline-flex items-center gap-1"><Pencil className="w-3.5 h-3.5"/> Editar/trocar</button>}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={`Remover ${exercise.name} do treino`}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mobile Sheet Bottom Quick Rest CTA */}
      {isSheet && !readOnly && !prescription.canTimer && !prescription.needsReview && (isClusterSet || exercise.restSeconds > 0) && (
        <div className="shrink-0 px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] flex items-center gap-2">
          {isClusterSet && (
            <button
              type="button"
              onClick={() => {
                onStartRest(prescription.microRestSeconds!, `${exercise.name} (pausa curta)`);
                onCloseMobile?.();
              }}
              className="min-h-[48px] px-4 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 text-sm font-mono font-semibold whitespace-nowrap transition-colors"
            >
              {formatRestLabel(prescription.microRestSeconds!)}
            </button>
          )}
          {exercise.restSeconds > 0 && (
            <button
              type="button"
              onClick={() => {
                onStartRest(exercise.restSeconds, exercise.name);
                onCloseMobile?.();
              }}
              className="flex-1 min-h-[48px] rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <Timer className="w-4 h-4" />
              <span>Iniciar descanso ({formatRestLabel(exercise.restSeconds)})</span>
            </button>
          )}
        </div>
      )}
      <PlateCalculatorModal
        isOpen={plateCalcOpen}
        initialWeight={numericWeight}
        defaultBarWeight={defaultBar}
        onClose={() => setPlateCalcOpen(false)}
      />
    </div>
  );
}
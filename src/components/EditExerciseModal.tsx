import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import type { ExerciseTemplate, WorkoutExercise } from '../types/workout';
import { loadExtendedCatalog } from '../data/extendedCatalog';
import { loadGymGifCatalog } from '../data/gymGifCatalog';
import { mergeCatalogs } from '../data/catalogRegistry';
import { validPrescription } from '../utils/trainingPrescription';
import { replaceExercisePreservingId } from '../utils/diary';
import { buildDraftFromTemplate } from '../utils/catalogSearch';
import { sanitizeEditedExercise } from '../utils/exerciseMediaSafety';
import { MUSCLE_CHIPS } from '../data/taxonomies';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseConfigForm } from './ExerciseConfigForm';

interface Props {
  exercise: WorkoutExercise;
  onSave: (exercise: WorkoutExercise) => void;
  onClose: () => void;
}

export function EditExerciseModal({ exercise, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<WorkoutExercise>({ ...exercise });
  const [query, setQuery] = useState('');
  const [extra, setExtra] = useState<ExerciseTemplate[]>([]);
  const [pickingReplacement, setPickingReplacement] = useState(false);
  const [saveError, setSaveError] = useState('');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!pickingReplacement) return;
    let alive = true;
    void loadGymGifCatalog().then(items=>{if(alive)setExtra(items)}).catch(()=>{});
    loadExtendedCatalog()
      .then((v) => {
        if (alive) setExtra(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pickingReplacement]);

  useEffect(() => {
    setDraft({ ...exercise });
    setQuery('');
    setPickingReplacement(false);
    setSaveError('');
  }, [exercise]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const catalog = useMemo(() => mergeCatalogs(EXERCISE_CATALOG, extra), [extra]);
  const initialChipId = useMemo(() => {
    const firstMuscle = draft.primaryMuscles?.[0];
    if (!firstMuscle) return 'all';
    return MUSCLE_CHIPS.find((c) => c.muscles?.includes(firstMuscle))?.id ?? 'all';
  }, [draft.primaryMuscles]);

  const chooseReplacement = (template: ExerciseTemplate) => {
    setDraft((current) => {
      const fresh = buildDraftFromTemplate(template, exercise.id);
      return replaceExercisePreservingId(exercise, {
        ...fresh,
        phase: current.phase ?? 'workout',
        notes: current.notes ?? '',
      });
    });
    setPickingReplacement(false);
    setQuery('');
    setSaveError('');
  };

  const chooseCustomReplacement = (customName: string) => {
    const clean = customName.trim().slice(0, 120);
    setDraft((current) =>
      replaceExercisePreservingId(exercise, {
        id: exercise.id,
        name: clean || current.name,
        sets: 3,
        reps: '10–12',
        restSeconds: 60,
        phase: current.phase ?? 'workout',
        equipment: 'Acessório',
        weightKg: '',
        notes: current.notes ?? '',
      })
    );
    setPickingReplacement(false);
    setQuery('');
    setSaveError('');
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    const hasStructuredTarget = Boolean(
      draft.prescription?.fields?.length
      || draft.prescription?.stages?.length
      || draft.prescription?.endCondition
      || draft.prescription?.workSeconds
    );
    if (
      !name
      || !Number.isInteger(draft.sets)
      || draft.sets < 1
      || draft.sets > 30
      || (!draft.reps.trim() && !hasStructuredTarget)
      || !validPrescription(draft.prescription)
    ) {
      setSaveError('Confira nome, número de blocos, alvo e etapas. Há uma configuração inválida ou incompleta.');
      return;
    }
    setSaveError('');
    const matchedTemplate = catalog.find((item) => item.id === draft.templateId);
    const changedPrescription =
      draft.sets !== exercise.sets
      || draft.reps !== exercise.reps
      || draft.trainingMethod !== exercise.trainingMethod
      || JSON.stringify(draft.prescription) !== JSON.stringify(exercise.prescription);
    const manuallyEditedLabel = draft.prescriptionLabel !== exercise.prescriptionLabel;
    const finalExercise: WorkoutExercise = sanitizeEditedExercise(
      exercise,
      {
        ...draft,
        id: exercise.id,
        name,
        reps: draft.reps.trim(),
        restSeconds: Math.max(0, Math.min(36000, Math.floor(draft.restSeconds))),
        prescriptionLabel: manuallyEditedLabel
          ? (draft.prescriptionLabel?.trim() || undefined)
          : changedPrescription && draft.reps.trim() && !hasStructuredTarget
            ? `${draft.sets}×${draft.reps.trim()}`
            : changedPrescription
              ? undefined
              : draft.prescriptionLabel,
        setLabels: draft.sets === exercise.sets && draft.reps === exercise.reps ? draft.setLabels : undefined,
        restLabel: draft.restSeconds !== exercise.restSeconds ? undefined : draft.restLabel,
        plainSubtitle: changedPrescription ? undefined : draft.plainSubtitle,
        explanations: changedPrescription ? undefined : draft.explanations,
        notes: draft.notes?.trim() ?? '',
        prescription: draft.prescription
          ? { ...draft.prescription, targets: draft.prescription.targets?.slice(0, draft.sets) }
          : undefined,
      },
      matchedTemplate
    );
    onSave(finalExercise);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Editar ${exercise.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] overflow-hidden shadow-2xl">
        <header className="p-4 sm:px-5 border-b border-neutral-200 dark:border-[#303030] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {pickingReplacement && (
              <button
                type="button"
                onClick={() => setPickingReplacement(false)}
                aria-label="Voltar para edição"
                className="min-h-10 min-w-10 -ml-2 flex items-center justify-center rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#242424]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {pickingReplacement ? 'Trocar exercício ou variação' : 'Editar exercício'}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {pickingReplacement
                  ? 'Ao trocar, o histórico do movimento anterior continua salvo em sua evolução'
                  : 'O histórico anterior é preservado'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar edição"
            className="h-11 w-11 flex items-center justify-center rounded-xl hover:bg-neutral-100 dark:hover:bg-[#242424] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {pickingReplacement ? (
            <ExercisePicker
              catalog={catalog}
              query={query}
              onQueryChange={setQuery}
              selectedTemplateId={draft.templateId}
              onSelectTemplate={chooseReplacement}
              onSelectCustom={chooseCustomReplacement}
              initialChipId={initialChipId}
              autoFocus
            />
          ) : (
            <form id="edit-exercise-form" onSubmit={submit}>
              <ExerciseConfigForm
                draft={draft}
                onChange={(next) => {
                  setDraft(next);
                  setSaveError('');
                }}
                allowIdentityEdit
                onSwapRequested={() => setPickingReplacement(true)}
                swapLabel="Trocar variação"
                error={saveError}
              />
            </form>
          )}
        </div>

        <footer className="border-t border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#141414] p-4 flex justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={pickingReplacement ? () => setPickingReplacement(false) : onClose}
            className="px-4 h-11 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#242424]"
          >
            {pickingReplacement ? 'Voltar' : 'Cancelar'}
          </button>
          {!pickingReplacement && (
            <button
              form="edit-exercise-form"
              type="submit"
              className="px-5 h-11 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 rounded-xl font-semibold text-white dark:text-neutral-950 text-sm"
            >
              Salvar alteração
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
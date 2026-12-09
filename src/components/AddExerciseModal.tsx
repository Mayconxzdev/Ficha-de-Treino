import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Plus, X } from 'lucide-react';
import { loadExtendedCatalog } from '../data/extendedCatalog';
import { loadGymGifCatalog } from '../data/gymGifCatalog';
import { mergeCatalogs } from '../data/catalogRegistry';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import type { ExerciseTemplate, WorkoutExercise } from '../types/workout';
import { validPrescription } from '../utils/trainingPrescription';
import { buildDraftFromTemplate } from '../utils/catalogSearch';
import { sanitizeEditedExercise } from '../utils/exerciseMediaSafety';
import { ExercisePicker } from './ExercisePicker';
import { ExerciseConfigForm } from './ExerciseConfigForm';

interface AddExerciseModalProps {
  isOpen: boolean;
  splitCode: string;
  onClose: () => void;
  onAdd: (exercise: WorkoutExercise) => void | boolean | Promise<boolean | void>;
}

export function AddExerciseModal({
  isOpen,
  splitCode,
  onClose,
  onAdd,
}: AddExerciseModalProps) {
  const [query, setQuery] = useState('');
  const [extra, setExtra] = useState<ExerciseTemplate[]>([]);
  const [extraStatus, setExtraStatus] = useState('');
  const [draft, setDraft] = useState<WorkoutExercise | null>(null);
  const [addedCount, setAddedCount] = useState(0);
  const [justAddedName, setJustAddedName] = useState('');
  const [configError, setConfigError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const onCloseRef = useRef(onClose);
  const originNameRef = useRef('');
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setExtraStatus('Carregando acervo ampliado...');
    void loadGymGifCatalog().then(items=>{if(active)setExtra(items)}).catch(()=>{});
    loadExtendedCatalog()
      .then((items) => {
        if (active) {
          setExtra(items);
          setExtraStatus('');
        }
      })
      .catch(() => {
        if (active) {
          setExtraStatus('Acervo ampliado indisponível; catálogo principal ativo.');
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setDraft(null);
    setAddedCount(0);
    setJustAddedName('');
    setConfigError('');
    setSubmitting(false);
    originNameRef.current = '';
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const catalog = useMemo(() => mergeCatalogs(EXERCISE_CATALOG, extra), [extra]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tpl: ExerciseTemplate) => {
    originNameRef.current = tpl.name;
    setDraft(buildDraftFromTemplate(tpl));
    setConfigError('');
  };

  const handleSelectCustom = (customName: string) => {
    originNameRef.current = '';
    const clean = customName.trim().slice(0, 120);
    setDraft({
      id: `custom-manual-${crypto.randomUUID()}`,
      name: clean,
      sets: 3,
      reps: '10–12',
      restSeconds: 60,
      phase: 'workout',
      equipment: 'Acessório',
      weightKg: '',
    });
    setConfigError('');
  };

  const commitDraft = async (keepAdding: boolean) => {
    if (!draft || submitting) return;
    const name = draft.name.trim().slice(0, 120);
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
      setConfigError('Confira nome, número de blocos, alvo e técnicas antes de confirmar.');
      return;
    }

    const matchedTemplate = draft.templateId ? catalog.find((t) => t.id === draft.templateId) : undefined;
    const normalizedDraft: WorkoutExercise = {
      ...draft,
      name,
      reps: draft.reps.trim(),
      restSeconds: Math.max(0, Math.min(36000, Math.floor(draft.restSeconds))),
      notes: draft.notes?.trim() ?? '',
      prescription: draft.prescription
        ? { ...draft.prescription, targets: draft.prescription.targets?.slice(0, draft.sets) }
        : undefined,
    };
    const previousBaseline: WorkoutExercise = {
      ...normalizedDraft,
      name: originNameRef.current || matchedTemplate?.name || normalizedDraft.name,
    };
    const prepared: WorkoutExercise = sanitizeEditedExercise(
      previousBaseline,
      normalizedDraft,
      matchedTemplate
    );

    setSubmitting(true);
    setConfigError('');
    try {
      const accepted = await onAdd(prepared);
      if (accepted === false) {
        setConfigError('Não foi possível adicionar agora. Tente novamente.');
        return;
      }
      if (keepAdding) {
        setAddedCount((c) => c + 1);
        setJustAddedName(prepared.name);
        setDraft(null);
        setQuery('');
        originNameRef.current = '';
      } else {
        onCloseRef.current();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-exercise-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] overflow-hidden shadow-2xl">
        {/* Stable Header */}
        <header className="px-5 py-4 border-b border-neutral-200 dark:border-[#303030] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {draft && (
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setConfigError('');
                }}
                aria-label="Voltar para a busca"
                className="min-h-10 min-w-10 -ml-2 flex items-center justify-center rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#242424]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="add-exercise-title"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate"
              >
                Adicionar ao {splitCode}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                {draft
                  ? 'Passo 2 de 2 · Confira séries, alvo e descanso antes de confirmar'
                  : `Passo 1 de 2 · Escolha no catálogo (${catalog.length} exercícios) ou crie do zero`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Single Main Scroll Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!draft && justAddedName && (
            <div
              role="status"
              className="rounded-xl border border-neutral-300 dark:border-[#3A3A3A] bg-neutral-100 dark:bg-[#202020] px-3.5 py-2.5 text-xs text-neutral-900 dark:text-neutral-100 flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{justAddedName} adicionado ({addedCount} no total nesta janela)</span>
              </span>
            </div>
          )}

          {!draft ? (
            <ExercisePicker
              catalog={catalog}
              query={query}
              onQueryChange={setQuery}
              onSelectTemplate={handleSelectTemplate}
              onSelectCustom={handleSelectCustom}
              statusNote={extraStatus || undefined}
              autoFocus
            />
          ) : (
            <form
              id="add-exercise-confirm-form"
              onSubmit={(e) => {
                e.preventDefault();
                void commitDraft(false);
              }}
            >
              <ExerciseConfigForm
                draft={draft}
                onChange={(next) => {
                  setDraft(next);
                  setConfigError('');
                }}
                allowIdentityEdit
                onSwapRequested={() => {
                  setDraft(null);
                  setConfigError('');
                }}
                swapLabel="Trocar escolha"
                error={configError}
              />
            </form>
          )}
        </div>

        {/* Stable Footer */}
        <footer className="px-5 py-3.5 border-t border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#141414] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-4 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-[#242424]"
          >
            {addedCount > 0 && !draft ? 'Concluir' : 'Cancelar'}
          </button>

          {draft && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => { void commitDraft(true); }}
                className="min-h-11 px-4 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] bg-white dark:bg-[#171717] hover:bg-neutral-100 dark:hover:bg-[#242424] disabled:opacity-50 text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Adicionar e continuar
              </button>
              <button
                type="submit"
                disabled={submitting}
                form="add-exercise-confirm-form"
                className="min-h-11 px-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 disabled:opacity-50 text-white dark:text-neutral-950 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" /> {submitting ? 'Adicionando...' : 'Adicionar exercício'}
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
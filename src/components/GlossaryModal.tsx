import { X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { WorkoutExercise } from '../types/workout';
import { GYM_GLOSSARY, detectExerciseExplanations, type GlossaryItem } from '../utils/gymGlossary';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  exercises?: WorkoutExercise[];
}

const SECTIONS: { key: GlossaryItem['category']; title: string }[] = [
  { key: 'sigla', title: 'Siglas de equipamentos e pegadas' },
  { key: 'metodo', title: 'Métodos de séries e ritmo' },
  { key: 'anatomia', title: 'Termos técnicos e postura' },
];

export function GlossaryModal({ isOpen, onClose, exercises = [] }: GlossaryModalProps) {
  const [showFullGuide, setShowFullGuide] = useState(false);
  const contextualTerms = useMemo(() => {
    const map = new Map<string, {term: string; meaning: string}>();
    exercises.forEach(exercise => {
      const terms = exercise.explanations?.length ? exercise.explanations : detectExerciseExplanations({
        name: exercise.name, reps: exercise.reps, prescriptionLabel: exercise.prescriptionLabel,
        restLabel: exercise.restLabel, prescribedLoad: exercise.prescribedLoad, notes: exercise.notes,
      });
      terms.forEach(item => map.set(item.term.toLowerCase(), item));
    });
    return [...map.values()];
  }, [exercises]);
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2
              id="glossary-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-zinc-100"
            >
              Guia de siglas e métodos da ficha
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
              Tradução direta dos termos usados pelo personal para consulta rápida na academia.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar guia de termos"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-5 space-y-6">
          {contextualTerms.length > 0 && <section className="space-y-3" aria-label="Termos desta ficha">
            <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">Termos encontrados neste treino</h3>
            <dl className="divide-y divide-stone-100 dark:divide-zinc-800/80">
              {contextualTerms.map(item => <div key={item.term} className="py-2 space-y-0.5">
                <dt className="font-semibold text-xs text-stone-900 dark:text-zinc-100">{item.term}</dt>
                <dd className="text-xs sm:text-sm text-stone-600 dark:text-zinc-400">{item.meaning}</dd>
              </div>)}
            </dl>
          </section>}
          {contextualTerms.length > 0 && <button type="button" aria-expanded={showFullGuide} onClick={() => setShowFullGuide(v => !v)} className="min-h-10 px-3 rounded-xl border border-neutral-200 dark:border-[#303030] text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#262626]">
            {showFullGuide || contextualTerms.length === 0 ? 'Ocultar glossário completo' : 'Ver glossário completo'}
          </button>}
          {(showFullGuide || contextualTerms.length === 0) && SECTIONS.map((section) => {
            const items = GYM_GLOSSARY.filter((i) => i.category === section.key);
            return (
              <section key={section.key} className="space-y-3">
                <h3 className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight">
                  {section.title}
                </h3>
                <dl className="divide-y divide-stone-100 dark:divide-zinc-800/80">
                  {items.map((item) => (
                    <div key={item.term} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <dt className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-mono text-xs font-semibold text-stone-900 dark:text-zinc-100">
                          {item.term}
                        </span>
                        <span aria-hidden="true" className="text-stone-300 dark:text-zinc-700">
                          ·
                        </span>
                        <span className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                          {item.short}
                        </span>
                      </dt>
                      <dd className="text-xs sm:text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
                        {item.detail}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-stone-200/80 dark:border-zinc-800 bg-stone-50/60 dark:bg-zinc-950/30 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-sm font-medium transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
import { useMemo, useState } from 'react';
import { Check, Copy, Eye, Link2, Share2, X } from 'lucide-react';
import type { WorkoutPlan } from '../types/workout';
import { buildShareUrl } from '../utils/shareLink';

interface ShareModalProps {
  open: boolean;
  plan: WorkoutPlan;
  onClose: () => void;
  onPreviewShared: (previewUrl: string) => void;
}

export function ShareModal({
  open,
  plan,
  onClose,
  onPreviewShared,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return buildShareUrl(plan, window.location.href);
  }, [plan, open]);

  const previewUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return buildShareUrl(plan, window.location.href, { preview: true });
  }, [plan, open]);

  if (!open) return null;

  const totalExercises = plan.splits.reduce(
    (sum, s) => sum + s.exercises.length,
    0
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback for restricted clipboard contexts
      const input = document.getElementById(
        'share-link-input'
      ) as HTMLInputElement | null;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      }
    }
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: plan.planTitle || 'Ficha de treino',
        text: `Confira minha ficha de treino (${plan.splits.length} divisões · ${totalExercises} exercícios)`,
        url: shareUrl,
      });
    } catch {
      // user cancelled share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#141416] border border-stone-200 dark:border-zinc-800 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-zinc-100"
            >
              Compartilhar ficha
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
              {plan.studentName} · {plan.splits.length}{' '}
              {plan.splits.length === 1 ? 'treino' : 'treinos'} · {totalExercises} exercícios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar compartilhamento"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-sm leading-relaxed text-stone-600 dark:text-zinc-300">
            Quem abrir este link verá exatamente os mesmos treinos, séries,
            explicações e animações reais de cada exercício — em modo
            compartilhado, sem opção de importar ou alterar a ficha.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="share-link-input"
              className="text-xs font-medium text-stone-700 dark:text-zinc-300 inline-flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>Link da ficha</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="share-link-input"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 min-h-[44px] rounded-xl bg-stone-50 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 px-3 text-xs font-mono text-stone-700 dark:text-zinc-300 focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] px-4 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-teal-400 dark:text-teal-700" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Enviar pelo celular</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onPreviewShared(previewUrl);
                onClose();
              }}
              className="flex-1 min-h-[44px] px-4 rounded-xl border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-900 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Eye className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>Ver como convidado</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

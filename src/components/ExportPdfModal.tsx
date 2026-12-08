import { useEffect, useState } from 'react';
import { Download, FileText, Share2, X } from 'lucide-react';
import type { WorkoutPlan } from '../types/workout';
import type { PdfLayoutMode } from '../utils/pdfExporter';

const TRAINER_NAME_KEY = 'treinoficha_pdf_trainer_name_v1';

interface ExportPdfModalProps {
  open: boolean;
  plan: WorkoutPlan;
  onClose: () => void;
}

export function ExportPdfModal({ open, plan, onClose }: ExportPdfModalProps) {
  const [layout, setLayout] = useState<PdfLayoutMode>('compact');
  const [trainerName, setTrainerName] = useState(() => {
    try { return window.localStorage.getItem(TRAINER_NAME_KEY) ?? ''; } catch { return ''; }
  });
  const [validity, setValidity] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStatus('');
    setError('');
    try {
      const probe = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'ficha.pdf', { type: 'application/pdf' });
      setCanShareFiles(typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] }));
    } catch {
      setCanShareFiles(false);
    }
  }, [open]);

  if (!open) return null;

  const persistTrainerName = (val: string) => {
    setTrainerName(val);
    try { window.localStorage.setItem(TRAINER_NAME_KEY, val); } catch { /* ignore */ }
  };

  const runExport = async (mode: 'download' | 'share') => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const { downloadPlanPdf, sharePlanPdf } = await import('../utils/pdfExporter');
      const opts = { layout, trainerName: trainerName.trim(), validity: validity.trim(), generalNotes: generalNotes.trim() };
      if (mode === 'share') {
        const shared = await sharePlanPdf(plan, opts);
        if (shared) setStatus('PDF enviado para compartilhamento.');
        else {
          const res = await downloadPlanPdf(plan, opts);
          setStatus(`PDF baixado: ${res.fileName}`);
        }
      } else {
        const res = await downloadPlanPdf(plan, opts);
        setStatus(`PDF baixado: ${res.fileName}`);
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Não foi possível gerar o PDF.');
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full min-h-11 rounded-xl bg-stone-50 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 px-3 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-pdf-title"
      className="fixed inset-0 z-[70] bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#141416] border border-stone-200 dark:border-zinc-800 overflow-hidden shadow-2xl">
        <header className="px-5 py-4 border-b border-stone-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div>
            <h2 id="export-pdf-title" className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Exportar ficha em PDF
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
              {plan.studentName || 'Aluno'} · {plan.splits.length} {plan.splits.length === 1 ? 'divisão' : 'divisões'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar exportação de PDF"
            className="min-h-11 min-w-11 -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="overflow-y-auto p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-stone-700 dark:text-zinc-300 mb-2">Apresentação do documento (A4)</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLayout('compact')}
                aria-pressed={layout === 'compact'}
                className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${
                  layout === 'compact'
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/35'
                    : 'border-stone-200 dark:border-zinc-700'
                }`}
              >
                <FileText size={16} className="text-teal-700 dark:text-teal-400" />
                <span className="block text-sm font-semibold mt-1">Compacta</span>
                <span className="block text-[11px] text-stone-500 dark:text-zinc-400">Foco na prescrição e impressão</span>
              </button>
              <button
                type="button"
                onClick={() => setLayout('illustrated')}
                aria-pressed={layout === 'illustrated'}
                className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${
                  layout === 'illustrated'
                    ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/35'
                    : 'border-stone-200 dark:border-zinc-700'
                }`}
              >
                <FileText size={16} className="text-teal-700 dark:text-teal-400" />
                <span className="block text-sm font-semibold mt-1">Ilustrada</span>
                <span className="block text-[11px] text-stone-500 dark:text-zinc-400">Inclui miniaturas verificadas</span>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-xs text-stone-600 dark:text-zinc-400 space-y-1">
              <span>Nome do personal (opcional)</span>
              <input
                className={field}
                maxLength={100}
                value={trainerName}
                onChange={(e) => persistTrainerName(e.target.value)}
                placeholder="Ex.: Prof. Marcos Silva"
              />
            </label>
            <label className="block text-xs text-stone-600 dark:text-zinc-400 space-y-1">
              <span>Validade (opcional)</span>
              <input
                className={field}
                maxLength={60}
                value={validity}
                onChange={(e) => setValidity(e.target.value)}
                placeholder="Ex.: 6 semanas ou Jan/2027"
              />
            </label>
          </div>

          <label className="block text-xs text-stone-600 dark:text-zinc-400 space-y-1">
            <span>Orientações gerais (opcional)</span>
            <textarea
              rows={2}
              maxLength={600}
              className={field + ' py-2'}
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder="Ex.: aquecer 5 min antes de iniciar; ajustar carga com técnica limpa."
            />
          </label>

          <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">
            O PDF é gerado localmente no seu aparelho e inclui apenas a prescrição da ficha. Cargas realizadas, histórico, medidas e fotos pessoais nunca são incluídos.
          </p>

          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          {status && <p role="status" className="text-xs font-medium text-teal-700 dark:text-teal-300">{status}</p>}
        </div>

        <footer className="px-5 py-3.5 border-t border-stone-200/80 dark:border-zinc-800 flex items-center justify-end gap-2 bg-stone-50/50 dark:bg-zinc-950/30">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-4 rounded-xl text-sm font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            Fechar
          </button>
          {canShareFiles && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runExport('share')}
              className="min-h-11 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50"
            >
              <Share2 size={15} /> Compartilhar
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void runExport('download')}
            className="min-h-11 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download size={15} /> {busy ? 'Gerando...' : 'Baixar PDF'}
          </button>
        </footer>
      </section>
    </div>
  );
}

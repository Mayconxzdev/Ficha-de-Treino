import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Share2, X } from 'lucide-react';
import { userStorageKey } from '../cloud/scopedStorage';
import type { WorkoutPlan } from '../types/workout';
import type { PdfLayoutMode } from '../utils/pdfExporter';

const TRAINER_NAME_KEY = 'treinoficha_pdf_trainer_name_v1';

export interface ExportPdfModalProps {
  open: boolean;
  plan: WorkoutPlan;
  userId?: string;
  activeSplitId?: string;
  onClose: () => void;
}

export function ExportPdfModal({ open, plan, userId, activeSplitId, onClose }: ExportPdfModalProps) {
  const storageKey = userId ? userStorageKey(userId, TRAINER_NAME_KEY) : null;
  const [layout, setLayout] = useState<PdfLayoutMode>('compact');
  const [scope, setScope] = useState<'full' | 'current'>('full');
  const [trainerName, setTrainerName] = useState(() => {
    if (!storageKey) return '';
    try { return window.localStorage.getItem(storageKey) ?? ''; } catch { return ''; }
  });
  const [validity, setValidity] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [canShareFiles, setCanShareFiles] = useState(false);
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);

  const activeSplit = useMemo(
    () => (activeSplitId ? plan.splits.find((s) => s.id === activeSplitId) : undefined),
    [plan.splits, activeSplitId]
  );
  const canPickSingleSplit = Boolean(activeSplit && plan.splits.length > 1);

  useEffect(() => {
    if (!storageKey) {
      setTrainerName('');
      return;
    }
    try { setTrainerName(window.localStorage.getItem(storageKey) ?? ''); } catch { setTrainerName(''); }
  }, [storageKey, open]);

  useEffect(() => {
    if (!open) return;
    setScope('full');
    setStatus('');
    setWarning('');
    setError('');
    setReadyShareFile(null);
    try {
      const probe = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'ficha.pdf', { type: 'application/pdf' });
      setCanShareFiles(typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] }));
    } catch {
      setCanShareFiles(false);
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const resetReadyFile = () => setReadyShareFile(null);

  const persistTrainerName = (val: string) => {
    setTrainerName(val);
    resetReadyFile();
    if (!storageKey) return;
    try { window.localStorage.setItem(storageKey, val); } catch { /* ignore */ }
  };

  const buildOptions = () => ({
    layout,
    trainerName: trainerName.trim(),
    validity: validity.trim(),
    generalNotes: generalNotes.trim(),
    splitIds: scope === 'current' && activeSplit ? [activeSplit.id] : undefined,
  });

  const handleTruncatedNotice = (truncated: boolean) => {
    setWarning(
      truncated
        ? 'PDF visual gerado. Como a ficha é muito extensa, a reimportação automática embutida não pôde ser anexada ao arquivo.'
        : ''
    );
  };

  const runSendReadyShare = async () => {
    if (!readyShareFile) return;
    setBusy(true);
    setError('');
    try {
      const { sharePdfFile } = await import('../utils/pdfExporter');
      await sharePdfFile(readyShareFile, plan);
      setStatus('PDF enviado para compartilhamento.');
      setReadyShareFile(null);
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Não foi possível compartilhar o PDF.');
    } finally {
      setBusy(false);
    }
  };

  const runExport = async (mode: 'download' | 'share') => {
    setBusy(true);
    setError('');
    setStatus('');
    setWarning('');
    try {
      const { downloadPlanPdf, buildSharePdfFile, sharePdfFile, canSharePdfFiles } = await import('../utils/pdfExporter');
      const opts = buildOptions();
      if (mode === 'share') {
        const { file, embeddedTruncated } = await buildSharePdfFile(plan, opts);
        handleTruncatedNotice(embeddedTruncated);
        if (!canSharePdfFiles()) {
          const res = await downloadPlanPdf(plan, opts);
          setStatus(`PDF baixado: ${res.fileName}`);
          return;
        }
        try {
          await sharePdfFile(file, plan);
          setStatus('PDF enviado para compartilhamento.');
          setReadyShareFile(null);
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') return;
          if (shareErr instanceof Error && shareErr.name === 'NotAllowedError') {
            setReadyShareFile(file);
            setStatus('PDF pronto. Toque em "Enviar PDF gerado" para compartilhar.');
            return;
          }
          const res = await downloadPlanPdf(plan, opts);
          setStatus(`PDF baixado: ${res.fileName}`);
        }
      } else {
        const res = await downloadPlanPdf(plan, opts);
        handleTruncatedNotice(res.embeddedTruncated);
        setStatus(`PDF baixado: ${res.fileName}`);
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Não foi possível gerar o PDF.');
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full min-h-11 rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-pdf-title"
      className="fixed inset-0 z-[70] bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl">
        <header className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div>
            <h2 id="export-pdf-title" className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              Exportar ficha em PDF
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
              {plan.studentName || 'Aluno'} · {scope === 'current' && activeSplit ? activeSplit.code : `${plan.splits.length} ${plan.splits.length === 1 ? 'divisão' : 'divisões'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar exportação de PDF"
            className="min-h-11 min-w-11 -mr-2 flex items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="overflow-y-auto p-5 space-y-4">
          {canPickSingleSplit && activeSplit && (
            <div>
              <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">Conteúdo do PDF</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { setScope('full'); resetReadyFile(); }}
                  aria-pressed={scope === 'full'}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold text-left transition-colors ${
                    scope === 'full'
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-[#202020]'
                      : 'border-neutral-200 dark:border-[#303030]'
                  }`}
                >
                  Ficha completa ({plan.splits.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setScope('current'); resetReadyFile(); }}
                  aria-pressed={scope === 'current'}
                  className={`min-h-11 rounded-xl border px-3 text-xs font-semibold text-left transition-colors ${
                    scope === 'current'
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-[#202020]'
                      : 'border-neutral-200 dark:border-[#303030]'
                  }`}
                >
                  Apenas {activeSplit.code}
                </button>
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">Apresentação do documento (A4)</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setLayout('compact'); resetReadyFile(); }}
                aria-pressed={layout === 'compact'}
                className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${
                  layout === 'compact'
                    ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-[#202020]'
                    : 'border-neutral-200 dark:border-[#303030]'
                }`}
              >
                <FileText size={16} className="text-neutral-900 dark:text-neutral-100" />
                <span className="block text-sm font-semibold mt-1">Compacta</span>
                <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">Foco na prescrição e impressão</span>
              </button>
              <button
                type="button"
                onClick={() => { setLayout('illustrated'); resetReadyFile(); }}
                aria-pressed={layout === 'illustrated'}
                className={`min-h-20 rounded-xl border p-3 text-left transition-colors ${
                  layout === 'illustrated'
                    ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-[#202020]'
                    : 'border-neutral-200 dark:border-[#303030]'
                }`}
              >
                <FileText size={16} className="text-neutral-900 dark:text-neutral-100" />
                <span className="block text-sm font-semibold mt-1">Ilustrada</span>
                <span className="block text-[11px] text-neutral-500 dark:text-neutral-400">Inclui miniaturas verificadas</span>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
              <span>Nome do personal (opcional)</span>
              <input
                className={field}
                maxLength={100}
                value={trainerName}
                onChange={(e) => persistTrainerName(e.target.value)}
                placeholder="Ex.: Prof. Marcos Silva"
              />
            </label>
            <label className="block text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
              <span>Validade (opcional)</span>
              <input
                className={field}
                maxLength={60}
                value={validity}
                onChange={(e) => { setValidity(e.target.value); resetReadyFile(); }}
                placeholder="Ex.: 6 semanas ou Jan/2027"
              />
            </label>
          </div>

          <label className="block text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
            <span>Orientações gerais (opcional)</span>
            <textarea
              rows={2}
              maxLength={600}
              className={field + ' py-2'}
              value={generalNotes}
              onChange={(e) => { setGeneralNotes(e.target.value); resetReadyFile(); }}
              placeholder="Ex.: aquecer 5 min antes de iniciar; ajustar carga com técnica limpa."
            />
          </label>

          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            O PDF é gerado localmente no seu aparelho e inclui apenas a prescrição da ficha. Cargas realizadas, histórico, medidas e fotos pessoais nunca são incluídos.
          </p>

          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          {warning && <p role="status" className="text-xs text-amber-800 dark:text-amber-300">{warning}</p>}
          {status && <p role="status" className="text-xs font-medium text-neutral-900 dark:text-neutral-100">{status}</p>}
        </div>

        <footer className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-2 flex-wrap bg-neutral-50 dark:bg-[#141414]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-4 rounded-xl text-sm font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            Fechar
          </button>
          {readyShareFile && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runSendReadyShare()}
              className="min-h-11 px-4 rounded-xl border border-neutral-900 dark:border-neutral-100 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50"
            >
              <Share2 size={15} /> Enviar PDF gerado
            </button>
          )}
          {canShareFiles && !readyShareFile && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runExport('share')}
              className="min-h-11 px-4 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50"
            >
              <Share2 size={15} /> Compartilhar
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void runExport('download')}
            className="min-h-11 px-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download size={15} /> {busy ? 'Gerando...' : 'Baixar PDF'}
          </button>
        </footer>
      </section>
    </div>
  );
}

import {useCatalogReady} from './useCatalogReady';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Upload, X } from 'lucide-react';
import { resolveCatalogVisual } from '../data/exerciseCatalog';
import type { WorkoutPlan } from '../types/workout';
import { parseWorkoutText } from '../utils/workoutParser';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyPlan: (plan: WorkoutPlan) => boolean;
  initialText?: string;
}

const EXAMPLE_TEXT = `TREINO A - Peito, Ombros e Tríceps
Supino reto barra 4x10 90s
Supino inclinado halteres 3x12 75s
Peck deck 3x15 60s
Elevação lateral 4x12 60s
Tríceps corda 3x12 60s

TREINO B - Costas e Bíceps
Puxada frente aberta 4x10 90s
Remada baixa triângulo 4x12 75s
Rosca direta barra 3x10 60s
Rosca martelo 3x12 60s`;

export function ImportModal({
  isOpen,
  onClose,
  onApplyPlan,
  initialText,
}: ImportModalProps) {
  const [rawText, setRawText] = useState(initialText ?? '');
  useEffect(() => {
    if (isOpen && initialText && !rawText) setRawText(initialText);
  }, [isOpen, initialText, rawText]);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPdf,setSelectedPdf]=useState<File|null>(null);
  const [embeddedPlan, setEmbeddedPlan] = useState<WorkoutPlan | null>(null);
  const [ocrProgress,setOcrProgress]=useState('');
  const [reviewConfirmed,setReviewConfirmed]=useState(false);
  const ocrAbort=useRef<AbortController|null>(null);
  useEffect(()=>{if(!isOpen){ocrAbort.current?.abort();setEmbeddedPlan(null);}},[isOpen]);

  const catalogVersion=useCatalogReady(undefined,isOpen);
  const preview = useMemo(() => {
    if (embeddedPlan) {
      const allExercises = embeddedPlan.splits.flatMap((s) => s.exercises);
      return {
        plan: { ...embeddedPlan, source: 'pdf' as const, sourceFileName: fileName },
        totalExercises: allExercises.length,
        matchedVisuals: allExercises.filter((ex) => Boolean(resolveCatalogVisual(ex))).length,
        warnings: [] as string[],
      };
    }
    if (!rawText.trim()) return null;
    return parseWorkoutText(rawText, {
      source: fileName ? 'pdf' : 'text',
      sourceFileName: fileName,
    });
  }, [rawText, fileName, embeddedPlan, catalogVersion]);

  const needsReview=Boolean(preview && (preview.totalExercises>100||
    (preview.warnings.length>=3&&preview.warnings.length/Math.max(1,preview.totalExercises)>0.35)||
    preview.warnings.some(w=>w.includes('interpretar esta linha'))));
  if (!isOpen) return null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSelectedPdf(null);setReviewConfirmed(false);setOcrProgress('');setEmbeddedPlan(null);

    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
    if (isImage) {
      const controller = new AbortController();
      ocrAbort.current = controller;
      setIsReadingPdf(true);
      setOcrProgress('Preparando reconhecimento da imagem…');
      try {
        const { recognizeImageFile } = await import('../utils/ocrPdf');
        const text = await recognizeImageFile(file, setOcrProgress, controller.signal);
        if (controller.signal.aborted) return;
        setFileName(file.name);
        setReviewConfirmed(false);
        setRawText(text);
        setOcrProgress('Texto reconhecido da imagem. Confira exercícios, séries e cargas antes de aplicar.');
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : 'Não foi possível ler a imagem.');
          setOcrProgress('');
        } else {
          setOcrProgress('Leitura cancelada. O texto anterior foi preservado.');
        }
      } finally {
        if (ocrAbort.current === controller) {
          ocrAbort.current = null;
          setIsReadingPdf(false);
        }
      }
      return;
    }

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Selecione um PDF ou foto/print da ficha (JPG, PNG, WebP) ou cole o texto abaixo.');
      return;
    }

    setSelectedPdf(file);
    setIsReadingPdf(true);
    try {
      // PDF parser is loaded only when importing a PDF, keeping the workout screen lighter.
      const { extractEmbeddedPlanFromPdfFile, extractTextFromPdfFile } = await import('../utils/pdfExtractor');
      const [embedded, extracted] = await Promise.all([
        extractEmbeddedPlanFromPdfFile(file).catch(() => null),
        extractTextFromPdfFile(file),
      ]);
      if (embedded) {
        setFileName(file.name);
        setEmbeddedPlan(embedded);
        setRawText(extracted || `Ficha Meu Treino: ${embedded.planTitle}`);
      } else if (!extracted.trim()) {
        setError(
          'Este PDF parece escaneado. Reconheça o texto neste aparelho ou cole o conteúdo da ficha. O texto anterior não foi alterado.'
        );
      } else {
        setFileName(file.name);
        setRawText(extracted);
      }
    } catch(e) {
      setError(e instanceof Error&&e.message.startsWith('Limite do PDF:')?e.message:'Não foi possível ler este PDF. O texto anterior, se houver, foi mantido. Cole ou edite o texto para prosseguir.');
    } finally {
      setIsReadingPdf(false);
    }
  };

  const handleOcr=async()=>{
    if(!selectedPdf||isReadingPdf)return;
    const controller=new AbortController();ocrAbort.current=controller;
    setIsReadingPdf(true);setError(null);setOcrProgress('Preparando reconhecimento…');
    try{
      const {recognizeScannedPdf}=await import('../utils/ocrPdf');
      const result=await recognizeScannedPdf(selectedPdf,setOcrProgress,controller.signal);
      if(controller.signal.aborted)return;
      setFileName(selectedPdf.name);setReviewConfirmed(false);setRawText(result);setOcrProgress('Texto reconhecido. Revise todos os exercícios, séries e cargas antes de aplicar.');
    }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'Não foi possível reconhecer o PDF.');setOcrProgress('');}else setOcrProgress('Leitura cancelada. O texto anterior foi preservado.');}
    finally{if(ocrAbort.current===controller){ocrAbort.current=null;setIsReadingPdf(false);}}
  };
  const handleApply = () => {
    if(isReadingPdf||error)return;
    if(needsReview&&!reviewConfirmed){setError('Confira os dados com o PDF original antes de aplicar a ficha.');return;}
    if (!preview || preview.totalExercises === 0) {
      setError('Nenhum exercício reconhecido. Use o formato "Nome do exercício 3x12 60s".');
      return;
    }
    if(preview.warnings.length&&!window.confirm('Há prescrições provisórias identificadas na prévia. Confirme séries, repetições e intervalos na ficha original antes de treinar. Continuar?'))return;
    const uncertain=preview.plan.splits.flatMap(split=>split.exercises).filter(ex=>!ex.templateId);
    if (uncertain.length && !window.confirm(`${uncertain.length} exercícios não possuem correspondência visual exata. Eles serão importados sem animação; você poderá escolher a variação correta depois. Continuar?`)) return;
    if (!onApplyPlan(preview.plan)) return;
    setRawText('');
    setFileName(undefined);setSelectedPdf(null);setEmbeddedPlan(null);setOcrProgress('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#141416] border border-stone-200 dark:border-zinc-800 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-zinc-100"
            >
              Importar ficha do personal
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
              Importe um PDF ou cole sua ficha. Confira as séries e os exercícios antes de aplicar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de importação"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4">
          {/* PDF Upload Area */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              id="pdf-upload-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isReadingPdf}
              className="w-full rounded-2xl border border-dashed border-neutral-300 dark:border-[#303030] hover:border-neutral-900 dark:hover:border-neutral-200 bg-neutral-50 dark:bg-[#202020] px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-neutral-900"
            >
              <Upload className="w-5 h-5 text-neutral-900 dark:text-neutral-100" />
              <span className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                {isReadingPdf
                  ? 'Lendo arquivo...'
                  : fileName
                  ? `Arquivo carregado: ${fileName}`
                  : 'Selecionar PDF ou foto/print da ficha'}
              </span>
              <span className="text-xs text-stone-500 dark:text-zinc-400">
                Processamento no aparelho · PDF, foto ou print de tela
              </span>
            </button>
          </div>

          {selectedPdf&&<div className="space-y-2">
            {ocrAbort.current?<button type="button" onClick={()=>ocrAbort.current?.abort()} className="min-h-11 w-full rounded-xl border text-xs font-semibold">Cancelar reconhecimento</button>:<button type="button" onClick={()=>void handleOcr()} disabled={isReadingPdf} className="min-h-11 w-full rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-semibold disabled:opacity-50">Reconhecer texto de PDF escaneado</button>}
            <p className="text-xs text-stone-500 dark:text-zinc-400">Opcional · até 10 páginas. O PDF não sai deste aparelho; o primeiro uso pode precisar baixar o motor de reconhecimento.</p>
          </div>}
          {ocrProgress&&<p role="status" className="text-xs font-medium text-neutral-800 dark:text-neutral-200">{ocrProgress}</p>}
          {/* Text Paste / Edit Field */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="workout-text-input"
                className="text-xs font-medium text-stone-700 dark:text-zinc-300"
              >
                Texto da ficha (editável antes de aplicar)
              </label>
              <button
                type="button"
                onClick={() => {
                  setFileName(undefined);
                  setRawText(EXAMPLE_TEXT);setReviewConfirmed(false);
                  setError(null);
                }}
                className="text-xs font-medium text-neutral-900 dark:text-neutral-100 underline inline-flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Ver formato exemplo</span>
              </button>
            </div>
            <textarea
              id="workout-text-input"
              rows={7}
              maxLength={100000}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);setReviewConfirmed(false);
                setEmbeddedPlan(null);
                setError(null);
              }}
              placeholder={`TREINO A - Peito e Tríceps\nSupino reto barra 4x10 90s\nPeck deck 3x12 60s\nTríceps corda 3x12 60s`}
              className="w-full rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 font-mono focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          )}

          {/* Live Detection Summary */}
          {preview && preview.totalExercises > 0 && (
            <div className="rounded-xl bg-neutral-100/80 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-4 py-3 space-y-1">
              {embeddedPlan && (
                <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                  Ficha gerada pelo Meu Treino reconhecida com preservação completa de técnicas e parâmetros.
                </p>
              )}
              <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums">
                Detectados {preview.plan.splits.length}{' '}
                {preview.plan.splits.length === 1 ? 'treino' : 'treinos'} ·{' '}
                {preview.totalExercises} exercícios · {preview.matchedVisuals} correspondências de catálogo
              </p>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 truncate">
                {preview.plan.splits
                  .map((s) => `${s.code} (${s.exercises.length})`)
                  .join(' · ')}
              </p>
              {preview.plan.splits.flatMap(split=>split.exercises).filter(ex=>!ex.templateId).length>0 &&
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">{preview.plan.splits.flatMap(split=>split.exercises).filter(ex=>!ex.templateId).length} exercícios precisam de revisão manual: sem demonstração automática para evitar movimento errado.</p>}
              {preview.warnings.length>0&&<details className="text-xs text-amber-700 dark:text-amber-300"><summary className="cursor-pointer font-semibold">{preview.warnings.length} prescrições provisórias — conferir</summary><ul className="list-disc pl-5 mt-2 max-h-36 overflow-auto">{preview.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></details>}
              {needsReview&&<label className="flex gap-2 items-start rounded-xl border border-amber-300 dark:border-amber-700 p-3 text-xs text-amber-900 dark:text-amber-200">
                <input type="checkbox" aria-label="Confirmei a leitura com o PDF original" className="mt-0.5" checked={reviewConfirmed} onChange={e=>{setReviewConfirmed(e.target.checked);setError(null);}}/>
                <span>Esta ficha exige conferência: alguns dados podem estar incompletos ou o arquivo pode ser um guia longo. Compare os treinos, séries e descansos com o PDF original antes de aplicar.</span>
              </label>}<details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold">Conferir exercícios importados</summary>
                <div className="mt-2 space-y-1 max-h-44 overflow-auto">{preview.plan.splits.flatMap(split=>split.exercises.map(ex=>({split:split.code,ex}))).map(({split,ex})=><div key={ex.id} className="flex justify-between gap-2"><span>{split} · {ex.name}<br/><span className="text-neutral-600 dark:text-neutral-400">{ex.prescriptionLabel??`${ex.sets}×${ex.reps}`} · {ex.restLabel??`${ex.restSeconds}s`}{ex.prescribedLoad?' · Alvo: '+ex.prescribedLoad:ex.weightKg?' · Alvo: '+ex.weightKg+' kg':''}</span></span><span className={ex.templateId?'font-medium text-neutral-900 dark:text-neutral-100':'text-amber-700 dark:text-amber-300'}>{ex.templateId?'Catálogo':'Revisar'}</span></div>)}</div>
              </details>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-stone-200/80 dark:border-zinc-800 flex items-center justify-end gap-3 bg-stone-50/50 dark:bg-zinc-950/30">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={isReadingPdf || Boolean(error) || !preview || preview.totalExercises === 0 || (needsReview && !reviewConfirmed)}
              className="min-h-[44px] px-5 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed dark:bg-neutral-100 dark:hover:bg-white text-white dark:text-neutral-950 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Aplicar ficha
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
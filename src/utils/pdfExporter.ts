import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { WorkoutExercise, WorkoutPlan, WorkoutSplit } from '../types/workout';
import {loadExtendedCatalog} from '../data/extendedCatalog';
import {gymGifUrl,gymGifPosterUrl} from '../data/gymGifCatalog';
import {resolveOriginalDemonstration} from '../data/originalDemonstrations';
import { getExerciseImageUrls, resolveCatalogVisual } from '../data/exerciseCatalog';
import { fieldCaption, goalText, resolveFields } from './exerciseMetrics';
import { durationLabel, getPrescription, prescriptionHeadline, recoveryHeadline } from './trainingPrescription';
import { TRAINING_METHODS } from './setTracking';
import { encodeEmbeddedPlanWithMeta, sanitizePdfText, sanitizePlanForExport } from './pdfPlanCodec';

export type PdfLayoutMode = 'compact' | 'illustrated';

export interface PdfExportOptions {
  layout?: PdfLayoutMode;
  trainerName?: string;
  validity?: string;
  generalNotes?: string;
  createdAt?: Date;
  includeEmbeddedPlan?: boolean;
  splitIds?: string[];
}

export interface GeneratedPdfResult {
  bytes: Uint8Array;
  fileName: string;
  embeddedTruncated: boolean;
}

interface LoadedThumb {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
}

function formatDateBr(date: Date): string {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function slugPart(raw: string, maxLen: number): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLen);
}

export function buildPdfFileName(plan: WorkoutPlan, splitCode?: string): string {
  const base = slugPart(plan.studentName || plan.planTitle || 'ficha-treino', 40);
  const splitSlug = splitCode ? slugPart(splitCode, 20) : '';
  return `treinoficha-${[base || 'ficha', splitSlug].filter(Boolean).join('-')}.pdf`;
}

function buildExerciseDetails(ex: WorkoutExercise): string {
  const p = getPrescription(ex);
  const details: string[] = [];

  const methodLabel = ex.prescription?.methodName
    || (p.protocol === 'hiit' ? 'HIIT' : p.protocol === 'tabata' ? 'Tabata' : p.method !== 'straight' ? TRAINING_METHODS[p.method].label : '');
  if (methodLabel) details.push(`Técnica: ${methodLabel}`);
  if (ex.prescribedLoad) details.push(`Carga prescrita: ${ex.prescribedLoad}`);
  if (p.tempo) details.push(`Cadência: ${p.tempo}`);
  if (p.group) details.push(`Grupo: ${p.group}`);
  if (p.microRestSeconds !== undefined) details.push(`Micropausa: ${durationLabel(p.microRestSeconds)}`);
  if (p.sideMode === 'per-side') details.push('Executar cada lado separadamente');
  if (p.stageTargets.length > 0) details.push(`Etapas: ${p.stageTargets.join(' -> ')}`);

  // Only list per-row targets when rows diverge (collapse identical repeated rounds like 8x Tabata or 4x HIIT)
  if (ex.prescription?.targets?.length) {
    const finalRecovery = ex.prescription.includeFinalRecovery ?? p.protocol === 'tabata';
    const baseRecovery = p.rows[0]?.recoverySeconds ?? 0;
    const effectiveRecovery = (r: (typeof p.rows)[number], idx: number) =>
      idx === p.rows.length - 1 && p.protocol && !finalRecovery && r.recoverySeconds === 0 && ex.prescription?.targets?.[idx]?.recoverySeconds === undefined
        ? baseRecovery
        : r.recoverySeconds;
    const signatures = new Set(
      p.rows.map((r, i) => [r.target, r.load ?? '', String(r.workSeconds ?? ''), String(effectiveRecovery(r, i))].join('|'))
    );
    if (signatures.size > 1) {
      const recoveryValues = new Set(p.rows.map((r, i) => effectiveRecovery(r, i)));
      const pausesVary = recoveryValues.size > 1;
      const perRow = p.rows
        .map((r, i) => {
          const label = r.label || `${p.rowName.charAt(0)}${i + 1}`;
          const recText = pausesVary && r.recoverySeconds > 0 ? `pausa ${durationLabel(r.recoverySeconds)}` : '';
          const parts = [r.target, r.load, recText].filter(Boolean).join(' · ');
          return parts ? `${label}: ${parts}` : '';
        })
        .filter(Boolean);
      if (perRow.length > 0) details.push(`Alvos: ${perRow.join(' | ')}`);
    }
  }

  const fieldGoalSet = new Set<string>();
  for (let rIdx = 0; rIdx < p.rows.length; rIdx++) {
    for (const f of resolveFields(ex, rIdx)) {
      const g = goalText(f);
      if (g) fieldGoalSet.add(`${fieldCaption(f)}: ${g}`);
    }
  }
  const fieldGoals = [...fieldGoalSet];
  if (fieldGoals.length > 0) details.push(`Metas: ${fieldGoals.join(' · ')}`);

  if (ex.plainSubtitle) details.push(ex.plainSubtitle);
  if (ex.methodNotes) details.push(ex.methodNotes);
  if (ex.notes) details.push(`Obs.: ${ex.notes}`);

  return sanitizePdfText(details.join('\n') || '-');
}

async function fetchImageDataUrl(url: string): Promise<LoadedThumb | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return null;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(url, { signal: controller.signal, referrerPolicy: 'no-referrer' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const format: 'JPEG' | 'PNG' = blob.type.includes('png') ? 'PNG' : 'JPEG';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return { dataUrl, format };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function thumbSource(ex:WorkoutExercise){const visual=resolveCatalogVisual(ex);return getExerciseImageUrls(visual?.imagePaths)?.[0]??gymGifPosterUrl(gymGifUrl(visual,ex.equipment))??resolveOriginalDemonstration(ex)?.frames[0];}
async function loadThumb(url:string):Promise<LoadedThumb|null>{
 if(typeof window==='undefined')return null;
 if(url.endsWith('.gif')){try{const {gymGifPoster}=await import('./gymGifFrames');return {dataUrl:await gymGifPoster(url),format:'JPEG'};}catch{return null;}}
 if(url.endsWith('.svg')||url.endsWith('.webp')){try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=240;canvas.height=168;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#fff';ctx.fillRect(0,0,240,168);const scale=Math.min(240/img.naturalWidth,168/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale;ctx.drawImage(img,(240-w)/2,(168-h)/2,w,h);return {dataUrl:canvas.toDataURL('image/png'),format:'PNG'};}catch{return null;}}
 return fetchImageDataUrl(url);
}
async function preloadThumbnails(plan: WorkoutPlan): Promise<Map<string, LoadedThumb>> {
  await loadExtendedCatalog().catch(()=>{});
  const entries = new Map<string, LoadedThumb>();
  const urls = new Map<string, string>();
  for (const split of plan.splits) {
    for (const ex of split.exercises) {
      const url = thumbSource(ex);
      if (url && !urls.has(url)) urls.set(url, url);
    }
  }
  const pending=[...urls.keys()];
  let cursor=0;
  async function worker(){while(cursor<pending.length){const url=pending[cursor++];const thumb=await loadThumb(url);if(thumb)entries.set(url,thumb);}}
  await Promise.all(Array.from({length:Math.min(6,pending.length)},worker));
  return entries;
}

export async function generatePlanPdfResult(
  rawPlan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<GeneratedPdfResult> {
  const sanitized = sanitizePlanForExport(rawPlan);
  const selectedSplits = options.splitIds?.length
    ? sanitized.splits.filter((s) => options.splitIds!.includes(s.id))
    : sanitized.splits;
  const plan: WorkoutPlan = {
    ...sanitized,
    splits: selectedSplits.length > 0 ? selectedSplits : sanitized.splits,
  };
  const singleSplitCode = options.splitIds?.length && plan.splits.length === 1 ? plan.splits[0].code : undefined;
  const fileName = buildPdfFileName(plan, singleSplitCode);

  const layout: PdfLayoutMode = options.layout ?? 'compact';
  const createdAt = options.createdAt ?? new Date();
  const thumbs = layout === 'illustrated' ? await preloadThumbnails(plan) : new Map<string, LoadedThumb>();

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const embeddedResult = options.includeEmbeddedPlan === false
    ? { payload: '', truncated: false }
    : encodeEmbeddedPlanWithMeta(plan);
  doc.setProperties({
    title: sanitizePdfText(plan.planTitle || 'Ficha de Treino'),
    subject: sanitizePdfText(`Prescrição de treino - ${plan.studentName || 'Aluno'}`),
    author: sanitizePdfText(options.trainerName?.trim() || 'TreinoFicha'),
    keywords: embeddedResult.payload ? `${embeddedResult.payload} treinoficha` : 'treinoficha',
    creator: 'TreinoFicha',
  });

  const drawSplitPageHeader = (splitIndex: number): number => {
    doc.setFillColor(23, 23, 23);
    doc.rect(0, 0, pageWidth, 3.5, 'F');

    let cursorY = 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(23, 23, 23);
    doc.text('TreinoFicha', marginX, cursorY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 115, 115);
    doc.text(sanitizePdfText(`Emitida em ${formatDateBr(createdAt)}`), pageWidth - marginX, cursorY, { align: 'right' });
    cursorY += 5.5;

    const metaParts: string[] = [];
    if (plan.studentName) metaParts.push(`Aluno(a): ${plan.studentName}`);
    if (options.trainerName?.trim()) metaParts.push(`Personal: ${options.trainerName.trim()}`);
    if (plan.goal?.trim()) metaParts.push(`Objetivo: ${plan.goal.trim()}`);
    if (options.validity?.trim()) metaParts.push(`Validade: ${options.validity.trim()}`);
    else if (plan.cycle?.trim()) metaParts.push(`Ciclo: ${plan.cycle.trim()}`);

    if (splitIndex === 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(23, 23, 23);
      const titleLines = doc.splitTextToSize(sanitizePdfText(plan.planTitle || 'Ficha de treino'), contentWidth) as string[];
      doc.text(titleLines, marginX, cursorY);
      cursorY += titleLines.length * 5.8 + 1;

      if (metaParts.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(64, 64, 64);
        const metaLines = doc.splitTextToSize(sanitizePdfText(metaParts.join('  |  ')), contentWidth) as string[];
        doc.text(metaLines, marginX, cursorY);
        cursorY += metaLines.length * 4.2 + 1.5;
      }

      if (options.generalNotes?.trim()) {
        const noteText = sanitizePdfText(`Orientações gerais: ${options.generalNotes.trim()}`);
        const noteLines = doc.splitTextToSize(noteText, contentWidth - 6) as string[];
        const boxHeight = noteLines.length * 4.2 + 4.5;
        doc.setFillColor(245, 245, 245);
        doc.setDrawColor(212, 212, 212);
        doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(38, 38, 38);
        doc.text(noteLines, marginX + 3, cursorY + 4.5);
        cursorY += boxHeight + 3.5;
      } else {
        doc.setDrawColor(229, 229, 229);
        doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
        cursorY += 3.5;
      }
    } else {
      const compactSummary = [plan.planTitle || 'Ficha de treino', ...metaParts].join(' · ');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(64, 64, 64);
      const summaryLines = doc.splitTextToSize(sanitizePdfText(compactSummary), contentWidth) as string[];
      doc.text(summaryLines, marginX, cursorY);
      cursorY += summaryLines.length * 4 + 1.5;
      doc.setDrawColor(229, 229, 229);
      doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
      cursorY += 3.5;
    }

    return cursorY;
  };

  const renderSplitSection = (split: WorkoutSplit, splitIndex: number) => {
    if (splitIndex > 0) {
      doc.addPage();
    }
    let cursorY = drawSplitPageHeader(splitIndex);

    // Split heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(23, 23, 23);
    const splitTitle = sanitizePdfText(split.title && split.title !== split.code ? `${split.code} - ${split.title}` : split.code);
    const splitTitleLines = doc.splitTextToSize(splitTitle, contentWidth) as string[];
    doc.text(splitTitleLines, marginX, cursorY);
    cursorY += splitTitleLines.length * 4.5 + 0.5;

    if (split.focus?.trim() && split.focus.trim() !== split.title.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(82, 82, 82);
      const focusLines = doc.splitTextToSize(sanitizePdfText(split.focus.trim()), contentWidth) as string[];
      doc.text(focusLines, marginX, cursorY);
      cursorY += focusLines.length * 4 + 1;
    }

    const rowThumbs = new Map<number, LoadedThumb>();
    const hasWarmup = split.exercises.some((e) => e.phase === 'warmup') && split.exercises.some((e) => e.phase !== 'warmup');
    const ordered = hasWarmup
      ? [...split.exercises.filter((e) => e.phase === 'warmup'), ...split.exercises.filter((e) => e.phase !== 'warmup')]
      : split.exercises;

    const bodyRows: (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] = [];
    let insertedMainHeader = false;
    if (hasWarmup) {
      bodyRows.push([{
        content: 'Aquecimento / Preparação',
        colSpan: 5,
        styles: { fillColor: [240, 240, 240], textColor: [23, 23, 23], fontStyle: 'bold', fontSize: 8.2 },
      }]);
    }

    ordered.forEach((ex, idx) => {
      if (hasWarmup && !insertedMainHeader && ex.phase !== 'warmup') {
        insertedMainHeader = true;
        bodyRows.push([{
          content: 'Treino principal',
          colSpan: 5,
          styles: { fillColor: [245, 245, 245], textColor: [23, 23, 23], fontStyle: 'bold', fontSize: 8.2 },
        }]);
      }

      const rowIndex = bodyRows.length;
      const imgUrl = thumbSource(ex);
      const thumb = imgUrl ? thumbs.get(imgUrl) : undefined;
      if (thumb) rowThumbs.set(rowIndex, thumb);

      const equipSuffix = ex.equipment ? `\n(${ex.equipment})` : '';
      bodyRows.push([
        String(idx + 1).padStart(2, '0'),
        sanitizePdfText(`${ex.name}${equipSuffix}`),
        sanitizePdfText(prescriptionHeadline(ex)),
        sanitizePdfText(recoveryHeadline(ex)),
        buildExerciseDetails(ex),
      ]);
    });

    if (ordered.length === 0) {
      bodyRows.push([{ content: 'Nenhum exercício cadastrado nesta divisão.', colSpan: 5 }]);
    }

    const thumbReserve = layout === 'illustrated' && rowThumbs.size > 0;
    const splitStartPage = doc.getNumberOfPages();

    autoTable(doc, {
      startY: cursorY + 1,
      margin: { top: 21, left: marginX, right: marginX, bottom: 16 },
      head: [['#', 'Exercício', 'Prescrição', 'Pausa', 'Detalhes e orientações']],
      body: bodyRows,
      theme: 'grid',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [23, 23, 23],
        lineColor: [212, 212, 212],
        lineWidth: 0.2,
        cellPadding: { top: 2.3, right: 2.2, bottom: 2.3, left: 2.2 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: [23, 23, 23],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.3,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 250],
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: thumbReserve ? 56 : 48, cellPadding: thumbReserve ? { top: 2.3, right: 2.2, bottom: 2.3, left: 14 } : undefined },
        2: { cellWidth: 32 },
        3: { cellWidth: 22 },
        4: { cellWidth: 'auto' },
      },
      didParseCell: (hook) => {
        if (hook.section === 'body' && thumbReserve && hook.column.index === 1 && rowThumbs.has(hook.row.index)) {
          hook.cell.styles.minCellHeight = 13.5;
        }
      },
      didDrawPage: (hook) => {
        if (hook.pageNumber > splitStartPage) {
          doc.setFillColor(23, 23, 23);
          doc.rect(0, 0, pageWidth, 3.5, 'F');
          const rawStudent = sanitizePdfText(plan.studentName || 'TreinoFicha');
          const studentHeader = rawStudent.length > 28 ? `${rawStudent.slice(0, 27)}...` : rawStudent;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(115, 115, 115);
          const studentWidth = doc.getTextWidth(studentHeader);
          doc.text(studentHeader, pageWidth - marginX, 11.5, { align: 'right' });

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.5);
          doc.setTextColor(23, 23, 23);
          const contTitle = doc.splitTextToSize(
            sanitizePdfText(`${splitTitle} (continuação)`),
            Math.max(60, contentWidth - studentWidth - 6)
          )[0] || sanitizePdfText(`${splitTitle} (continuação)`);
          doc.text(contTitle, marginX, 11.5);
          doc.setDrawColor(229, 229, 229);
          doc.line(marginX, 15, pageWidth - marginX, 15);
        }
      },
      didDrawCell: (hook) => {
        if (hook.section === 'body' && hook.column.index === 1) {
          const thumb = rowThumbs.get(hook.row.index);
          if (thumb) {
            try {
              const size = 10;
              const y = hook.cell.y + Math.max(1.5, (hook.cell.height - size) / 2);
              doc.addImage(thumb.dataUrl, thumb.format, hook.cell.x + 2, y, size, size);
            } catch {
              // Skip invalid image without interrupting PDF output
            }
          }
        }
      },
    });
  };

  plan.splits.forEach((split, splitIndex) => {
    renderSplitSection(split, splitIndex);
  });

  // Page footer on every page
  const totalPages = doc.getNumberOfPages();
  const hasPhotos = layout === 'illustrated' && thumbs.size > 0;
  const footerLeft = sanitizePdfText(
    hasPhotos
      ? 'TreinoFicha · Prescrição · Histórico e cargas omitidos · Fotos: free-exercise-db (Domínio Público)'
      : 'TreinoFicha · Ficha de prescrição · Cargas realizadas, histórico, medidas e fotos pessoais não são incluídos.'
  );
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(229, 229, 229);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(hasPhotos ? 7.2 : 7.8);
    doc.setTextColor(115, 115, 115);
    doc.text(footerLeft, marginX, pageHeight - 7);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 7, { align: 'right' });
  }

  return {
    bytes: new Uint8Array(doc.output('arraybuffer')),
    fileName,
    embeddedTruncated: embeddedResult.truncated,
  };
}

export async function generatePlanPdfBytes(
  rawPlan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<Uint8Array> {
  return (await generatePlanPdfResult(rawPlan, options)).bytes;
}

export async function downloadPlanPdf(
  plan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<{ fileName: string; bytes: Uint8Array; embeddedTruncated: boolean }> {
  const result = await generatePlanPdfResult(plan, options);
  const blob = new Blob([result.bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = result.fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return result;
}

export function canSharePdfFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'probe.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function buildSharePdfFile(
  plan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<{ file: File; embeddedTruncated: boolean }> {
  const result = await generatePlanPdfResult(plan, options);
  return {
    file: new File([result.bytes.buffer as ArrayBuffer], result.fileName, { type: 'application/pdf' }),
    embeddedTruncated: result.embeddedTruncated,
  };
}

export async function sharePdfFile(file: File, plan: WorkoutPlan): Promise<void> {
  await navigator.share({
    title: plan.planTitle || 'Ficha de treino',
    text: `Ficha de treino — ${plan.studentName || 'TreinoFicha'}`,
    files: [file],
  });
}

export async function sharePlanPdf(
  plan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<boolean> {
  if (!canSharePdfFiles()) return false;
  const { file } = await buildSharePdfFile(plan, options);
  await sharePdfFile(file, plan);
  return true;
}

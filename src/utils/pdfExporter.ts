import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { WorkoutExercise, WorkoutPlan, WorkoutSplit } from '../types/workout';
import { getExerciseImageUrls, resolveCatalogVisual } from '../data/exerciseCatalog';
import { fieldCaption, goalText, resolveFields } from './exerciseMetrics';
import { durationLabel, getPrescription, prescriptionHeadline, recoveryHeadline } from './trainingPrescription';
import { TRAINING_METHODS } from './setTracking';
import { encodeEmbeddedPlan, sanitizePdfText, sanitizePlanForExport } from './pdfPlanCodec';

export type PdfLayoutMode = 'compact' | 'illustrated';

export interface PdfExportOptions {
  layout?: PdfLayoutMode;
  trainerName?: string;
  validity?: string;
  generalNotes?: string;
  createdAt?: Date;
  includeEmbeddedPlan?: boolean;
}

interface LoadedThumb {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
}

function formatDateBr(date: Date): string {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function buildPdfFileName(plan: WorkoutPlan): string {
  const base = (plan.studentName || plan.planTitle || 'ficha-treino')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `treinoficha-${base || 'ficha'}.pdf`;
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

  const fieldGoals = resolveFields(ex, 0)
    .map((f) => {
      const g = goalText(f);
      return g ? `${fieldCaption(f)}: ${g}` : '';
    })
    .filter(Boolean);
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

async function preloadThumbnails(plan: WorkoutPlan): Promise<Map<string, LoadedThumb>> {
  const entries = new Map<string, LoadedThumb>();
  const urls = new Map<string, string>();
  for (const split of plan.splits) {
    for (const ex of split.exercises) {
      const visual = resolveCatalogVisual(ex);
      const url = getExerciseImageUrls(visual?.imagePaths)?.[0];
      if (url && !urls.has(url)) urls.set(url, url);
    }
  }
  const results = await Promise.all(
    [...urls.keys()].slice(0, 40).map(async (url) => [url, await fetchImageDataUrl(url)] as const)
  );
  for (const [url, thumb] of results) {
    if (thumb) entries.set(url, thumb);
  }
  return entries;
}

export async function generatePlanPdfBytes(
  rawPlan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<Uint8Array> {
  const plan = sanitizePlanForExport(rawPlan);
  const layout: PdfLayoutMode = options.layout ?? 'compact';
  const createdAt = options.createdAt ?? new Date();
  const thumbs = layout === 'illustrated' ? await preloadThumbnails(plan) : new Map<string, LoadedThumb>();

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const embedded = options.includeEmbeddedPlan === false ? '' : encodeEmbeddedPlan(plan);
  doc.setProperties({
    title: sanitizePdfText(plan.planTitle || 'Ficha de Treino'),
    subject: sanitizePdfText(`Prescrição de treino - ${plan.studentName || 'Aluno'}`),
    author: sanitizePdfText(options.trainerName?.trim() || 'TreinoFicha'),
    keywords: embedded ? `${embedded} treinoficha` : 'treinoficha',
    creator: 'TreinoFicha',
  });

  // Top accent strip
  doc.setFillColor(15, 118, 110); // teal-700
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  let cursorY = 13;

  // Brand + date row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text('TreinoFicha', marginX, cursorY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(`Emitida em ${formatDateBr(createdAt)}`), pageWidth - marginX, cursorY, { align: 'right' });

  cursorY += 6;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 19);
  const titleLines = doc.splitTextToSize(sanitizePdfText(plan.planTitle || 'Ficha de treino'), contentWidth) as string[];
  doc.text(titleLines, marginX, cursorY);
  cursorY += titleLines.length * 6.2 + 1;

  // Metadata summary box
  const metaParts: string[] = [];
  if (plan.studentName) metaParts.push(`Aluno(a): ${plan.studentName}`);
  if (options.trainerName?.trim()) metaParts.push(`Personal: ${options.trainerName.trim()}`);
  if (plan.goal?.trim()) metaParts.push(`Objetivo: ${plan.goal.trim()}`);
  if (options.validity?.trim()) metaParts.push(`Validade: ${options.validity.trim()}`);
  else if (plan.cycle?.trim()) metaParts.push(`Ciclo: ${plan.cycle.trim()}`);

  if (metaParts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(68, 64, 60);
    const metaLines = doc.splitTextToSize(sanitizePdfText(metaParts.join('  |  ')), contentWidth) as string[];
    doc.text(metaLines, marginX, cursorY);
    cursorY += metaLines.length * 4.5 + 2;
  }

  if (options.generalNotes?.trim()) {
    const noteText = sanitizePdfText(`Orientações gerais: ${options.generalNotes.trim()}`);
    const noteLines = doc.splitTextToSize(noteText, contentWidth - 6) as string[];
    const boxHeight = noteLines.length * 4.3 + 5;
    doc.setFillColor(245, 245, 244);
    doc.setDrawColor(214, 211, 209);
    doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(41, 37, 36);
    doc.text(noteLines, marginX + 3, cursorY + 4.8);
    cursorY += boxHeight + 4;
  } else {
    doc.setDrawColor(231, 229, 228);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 4;
  }

  const renderSplitSection = (split: WorkoutSplit) => {
    if (cursorY > pageHeight - 36) {
      doc.addPage();
      cursorY = 16;
    }

    // Split heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 118, 110);
    const splitTitle = sanitizePdfText(split.title && split.title !== split.code ? `${split.code} - ${split.title}` : split.code);
    doc.text(splitTitle, marginX, cursorY);
    cursorY += 4.5;

    if (split.focus?.trim() && split.focus.trim() !== split.title.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(87, 83, 78);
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
        styles: { fillColor: [240, 253, 250], textColor: [15, 118, 110], fontStyle: 'bold', fontSize: 8.2 },
      }]);
    }

    ordered.forEach((ex, idx) => {
      if (hasWarmup && !insertedMainHeader && ex.phase !== 'warmup') {
        insertedMainHeader = true;
        bodyRows.push([{
          content: 'Treino principal',
          colSpan: 5,
          styles: { fillColor: [245, 245, 244], textColor: [28, 25, 23], fontStyle: 'bold', fontSize: 8.2 },
        }]);
      }

      const rowIndex = bodyRows.length;
      const visual = resolveCatalogVisual(ex);
      const imgUrl = getExerciseImageUrls(visual?.imagePaths)?.[0];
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

    autoTable(doc, {
      startY: cursorY + 1,
      margin: { left: marginX, right: marginX, bottom: 16 },
      head: [['#', 'Exercício', 'Prescrição', 'Pausa', 'Detalhes e orientações']],
      body: bodyRows,
      theme: 'grid',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: [28, 25, 23],
        lineColor: [214, 211, 209],
        lineWidth: 0.2,
        cellPadding: { top: 2.4, right: 2.2, bottom: 2.4, left: 2.2 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: [28, 25, 23],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.3,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 249],
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: thumbReserve ? 56 : 48, cellPadding: thumbReserve ? { top: 2.4, right: 2.2, bottom: 2.4, left: 14 } : undefined },
        2: { cellWidth: 32 },
        3: { cellWidth: 22 },
        4: { cellWidth: 'auto' },
      },
      didParseCell: (hook) => {
        if (hook.section === 'body' && thumbReserve && hook.column.index === 1 && rowThumbs.has(hook.row.index)) {
          hook.cell.styles.minCellHeight = 13.5;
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

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 20;
    cursorY = finalY + 7;
  };

  for (const split of plan.splits) {
    renderSplitSection(split);
  }

  // Page footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(231, 229, 228);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(120, 113, 108);
    doc.text(
      sanitizePdfText('TreinoFicha · Ficha de prescrição · Dados pessoais e cargas realizadas não são exibidos.'),
      marginX,
      pageHeight - 7
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 7, { align: 'right' });
  }

  return new Uint8Array(doc.output('arraybuffer'));
}

export async function downloadPlanPdf(
  plan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<{ fileName: string; bytes: Uint8Array }> {
  const bytes = await generatePlanPdfBytes(plan, options);
  const fileName = buildPdfFileName(plan);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { fileName, bytes };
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

export async function sharePlanPdf(
  plan: WorkoutPlan,
  options: PdfExportOptions = {}
): Promise<boolean> {
  if (!canSharePdfFiles()) return false;
  const bytes = await generatePlanPdfBytes(plan, options);
  const fileName = buildPdfFileName(plan);
  const file = new File([bytes.buffer as ArrayBuffer], fileName, { type: 'application/pdf' });
  await navigator.share({
    title: plan.planTitle || 'Ficha de treino',
    text: `Ficha de treino — ${plan.studentName || 'TreinoFicha'}`,
    files: [file],
  });
  return true;
}

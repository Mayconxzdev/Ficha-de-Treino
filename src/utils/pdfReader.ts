import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { WorkoutPlan } from '../types/workout';
import { decodeEmbeddedPlan } from './pdfPlanCodec';
import {normalizeStructuredPdfTables} from './pdfTableNormalizer';

interface PositionedItem { str: string; x: number; y: number }
export const MAX_PDF_BYTES = 40 * 1024 * 1024;
export const MAX_PDF_PAGES = 80;
export const MAX_PDF_TEXT = 100000;

export async function extractPagesTextFromPdfBytes(
  data: Uint8Array,
  lib: typeof pdfjsLib = pdfjsLib
): Promise<string[]> {
  const loadingTask = lib.getDocument({ data: data.slice(), verbosity: 0 });
  try {
    const pdf = await loadingTask.promise;
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error(`Limite do PDF: ${MAX_PDF_PAGES} páginas por arquivo. Divida o documento.`);
    }
    const pageTexts: string[] = [];
    let chars = 0;
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      try {
        const content = await page.getTextContent();
        if (content.items.length > 100000) {
          throw new Error('Limite do PDF: página complexa demais. Divida a ficha ou cole o texto.');
        }
        const items: PositionedItem[] = [];
        for (const item of content.items) {
          if ('str' in item && item.str.trim()) {
            const transform = item.transform as number[];
            items.push({ str: item.str, x: transform[4] ?? 0, y: transform[5] ?? 0 });
          }
        }
        items.sort((a, b) => b.y - a.y || a.x - b.x);
        const rows: { y: number; items: PositionedItem[] }[] = [];
        for (const item of items) {
          const last = rows.at(-1);
          if (last && Math.abs(last.y - item.y) <= 4) last.items.push(item);
          else rows.push({ y: item.y, items: [item] });
        }
        const pageLines: string[] = [];
        for (const row of rows) {
          row.items.sort((a, b) => a.x - b.x);
          const line = row.items.map((i) => i.str.trim()).join(' ').trim();
          if (!line) continue;
          chars += line.length + 1;
          if (chars > MAX_PDF_TEXT) {
            throw new Error('Limite do PDF: texto acima de 100 mil caracteres. Divida a ficha.');
          }
          pageLines.push(line);
        }
        pageTexts.push(pageLines.join('\n'));
      } finally {
        page.cleanup();
      }
    }
    return pageTexts;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

export async function extractTextFromPdfBytes(
  data: Uint8Array,
  lib: typeof pdfjsLib = pdfjsLib
): Promise<string> {
  const pages = await extractPagesTextFromPdfBytes(data, lib);
  return normalizeStructuredPdfTables(pages) ?? pages.filter(Boolean).join('\n');
}

export async function extractEmbeddedPlanFromPdfBytes(
  data: Uint8Array,
  lib: typeof pdfjsLib = pdfjsLib
): Promise<WorkoutPlan | null> {
  const loadingTask = lib.getDocument({ data: data.slice(), verbosity: 0 });
  try {
    const pdf = await loadingTask.promise;
    const metadata = await pdf.getMetadata().catch(() => null);
    const info = (metadata?.info ?? {}) as Record<string, unknown>;
    const candidates = [info.Keywords, info.Subject, info.Title]
      .filter((v): v is string => typeof v === 'string');
    for (const candidate of candidates) {
      const decoded = decodeEmbeddedPlan(candidate);
      if (decoded) return decoded;
    }
    return null;
  } catch {
    return null;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

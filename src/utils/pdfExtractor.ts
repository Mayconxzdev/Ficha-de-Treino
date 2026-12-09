import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { WorkoutPlan } from '../types/workout';
import {
  MAX_PDF_BYTES,
  extractEmbeddedPlanFromPdfBytes as readEmbeddedPlan,
  extractTextFromPdfBytes as readPdfText,
} from './pdfReader';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

async function fileBytes(file: File): Promise<Uint8Array> {
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('Limite do PDF: 40 MB por arquivo. Divida o documento ou cole o texto da ficha.');
  }
  return new Uint8Array(await file.arrayBuffer());
}

export async function openPdfForImport(file: File) {
  return pdfjsLib.getDocument({ data: await fileBytes(file) });
}

export async function extractTextFromPdfFile(file: File): Promise<string> {
  return readPdfText(await fileBytes(file), pdfjsLib);
}

export async function extractEmbeddedPlanFromPdfFile(file: File): Promise<WorkoutPlan | null> {
  return readEmbeddedPlan(await fileBytes(file), pdfjsLib);
}

export { readPdfText as extractTextFromPdfBytes, readEmbeddedPlan as extractEmbeddedPlanFromPdfBytes };

import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

interface PositionedItem {
  str: string;
  x: number;
  y: number;
}

export async function extractTextFromPdfFile(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const items: PositionedItem[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim()) {
        const transform = item.transform as number[];
        items.push({
          str: item.str,
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        });
      }
    }

    // Group text runs into visual rows using Y-coordinate tolerance
    const rows: { y: number; items: PositionedItem[] }[] = [];
    const Y_TOLERANCE = 4;

    for (const item of items) {
      const existingRow = rows.find((r) => Math.abs(r.y - item.y) <= Y_TOLERANCE);
      if (existingRow) {
        existingRow.items.push(item);
      } else {
        rows.push({ y: item.y, items: [item] });
      }
    }

    // PDF coordinates increase upward, so sort rows descending by Y
    rows.sort((a, b) => b.y - a.y);

    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      const lineText = row.items.map((i) => i.str.trim()).join(' ').trim();
      if (lineText) {
        allLines.push(lineText);
      }
    }
  }

  return allLines.join('\n');
}

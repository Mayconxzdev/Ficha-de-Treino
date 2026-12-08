/** Labels reflect the actual number of source photos; extra frames are distinct
 * stages, not automatically invented biomechanical instructions.
 */
export function photoStageLabel(index: number, total: number): string {
  if (total <= 1) return 'Posição estática';
  if (index <= 0) return 'Posição inicial';
  if (index >= total - 1) return 'Posição final';
  return `Etapa ${index + 1}`;
}

/** Advance through every stage, including when the phone resumes after sleep. */
export function nextPhotoFrame(index: number, total: number, elapsedFrames = 1): number {
  if (!Number.isInteger(total) || total <= 1) return 0;
  const next = (index + Math.max(0, Math.floor(elapsedFrames))) % total;
  return next < 0 ? next + total : next;
}
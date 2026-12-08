import type { DiaryDocument } from '../types/diary';
import { mergeDiaries } from '../utils/diary';

/** Keep the server snapshot separate from data that still needs to be uploaded.
 * A merge must never be acknowledged as saved until an actual Supabase write
 * succeeds (optimistic revision check in useCloudDiary).
 */
export type ConflictChoice = 'nuvem' | 'local' | 'mesclar';
export function decideConflictResolution(
  choice: ConflictChoice,
  local: DiaryDocument,
  remote: DiaryDocument,
): {document: DiaryDocument; remoteBaseline: DiaryDocument; requiresUpload: boolean} {
  const document = choice === 'nuvem'
    ? remote
    : choice === 'local'
    ? local
    : mergeDiaries(local, remote);
  return { document, remoteBaseline: remote, requiresUpload: choice !== 'nuvem' };
}

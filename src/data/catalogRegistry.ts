import type { ExerciseTemplate } from '../types/workout';
import { normalizeText } from '../utils/textNormalization';
import { gymGifSourceId, GYM_GIF_PREFIX } from './gymGifCatalog';

/** An identity requires BOTH the exact canonical name and equipment.
 * Never deduplicate using fuzzy similarity or muscle group: e.g. incline and flat
 * bench presses are distinct movements, as are dumbbell and barbell variations.
 */
export function catalogIdentity(item: ExerciseTemplate): string {
  const canonicalName = normalizeText(item.englishName || item.name);
  return `${normalizeText(item.equipment)}::${canonicalName}`;
}

/** Keep curated Portuguese exercises first. External datasets may enrich SEARCH,
 * but never override a verified curated photo, execution cue or equipment.
 * Each source ID is stable and may be referenced by already-saved workout plans.
 */
export function mergeCatalogs(curated: readonly ExerciseTemplate[], external: readonly ExerciseTemplate[]): ExerciseTemplate[] {
  const result: ExerciseTemplate[] = [];
  const ids = new Set<string>();
  const identities = new Set<string>();
  const photoIdentity=(t:ExerciseTemplate)=>t.imagePaths?.length?normalizeText(t.equipment)+"::"+t.imagePaths.join("|"):null;
  const photoPairs=new Set<string>();
  for (const item of curated) {
    if (!item.id || ids.has(item.id)) continue;
    result.push(item);
    ids.add(item.id);
    identities.add(catalogIdentity(item));
    const pair=photoIdentity(item);if(pair)photoPairs.add(pair);
  }
  const representedGymIds = new Set(curated.map(item => gymGifSourceId(item)).filter(Boolean));
  for (const item of external) {
    if (!item.id || ids.has(item.id)) continue;
    const identity = catalogIdentity(item);
    if (item.id.startsWith(GYM_GIF_PREFIX)) {
      if (representedGymIds.has(item.id.slice(GYM_GIF_PREFIX.length))) continue;
    } else if (identities.has(identity) || (photoIdentity(item) && photoPairs.has(photoIdentity(item)!))) continue;
    result.push(item);
    ids.add(item.id);
    identities.add(identity);
    const pair=photoIdentity(item);if(pair)photoPairs.add(pair);
  }
  return result;
}

/** Strict source audit: ambiguous local duplicates require an explicit editorial decision. */
export function catalogIssues(catalog: readonly ExerciseTemplate[]): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const item of catalog) {
    if (!item.id || !item.name.trim()) issues.push('Exercise without a stable ID/name');
    if (ids.has(item.id)) issues.push(`Duplicate source ID: ${item.id}`);
    ids.add(item.id);
    if (item.imagePaths?.some(path => path.includes('..') || !/^[\w./-]+\.(?:jpg|jpeg|png)$/i.test(path))) {
      issues.push(`Unsafe image path: ${item.id}`);
    }
    if (!item.equipment) issues.push(`Missing equipment: ${item.id}`);
  }
  return issues;
}

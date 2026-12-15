/**
 * Local positions sampled from the exact pinned ExerciseGymGifsDB GIF.
 *
 * These are illustrated animation frames, NOT independent photographs.
 * Image identities are generated deterministically and never inferred from a
 * related muscle group or from a user-typed name.
 */
import ids from './generated/stageIllustrations.json';
import stillIds from './generated/stageStills.json';
import { mediaUrl } from './mediaBase';
const SOURCE = 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const known = new Set<string>(ids);
const stillOnly = new Set<string>(stillIds);
const safeId = /^[a-z0-9-]+\/[a-z0-9-]+$/;
export const illustratedStageCount = known.size;
export function illustratedFramesForGif(gif:string|null|undefined):string[] {
  if (!gif?.startsWith(SOURCE) || !gif.endsWith('.gif')) return [];
  const id = gif.slice(SOURCE.length,-4);
  if (!safeId.test(id) || !known.has(id)) return [];
  return [
    mediaUrl('/demonstracoes/stages-v1/' + id + '-0.webp'),
    mediaUrl('/demonstracoes/stages-v1/' + id + '-1.webp'),
  ];
}

/** Single position when the pinned GIF does not contain two useful distinct poses. */
export function illustratedStillForGif(gif:string|null|undefined):string|null{
  if (!gif?.startsWith(SOURCE) || !gif.endsWith('.gif'))return null;
  const id=gif.slice(SOURCE.length,-4);
  if(!safeId.test(id) || !stillOnly.has(id))return null;
  return mediaUrl('/demonstracoes/stages-v1/'+id+'-still.webp');
}
export const singlePositionIds:readonly string[]=stillIds;

import type { EquipmentType, WorkoutExercise } from '../types/workout';
import { resolveCatalogVisual } from './exerciseCatalog';

export interface AnatomicalAnimationAsset {
  templateId: string;
  url: string;
  kind: 'anatomical';
  format: 'mp4' | 'webm' | 'webp' | 'gif';
  author: string;
  license: 'CC0' | 'CC-BY 4.0' | 'CC-BY-SA 4.0' | 'CC-BY-SA 3.0' | 'Unlicense';
  licenseUrl: string;
  sourceName: string;
  equipment: EquipmentType;
}

/**
 * Curated registry strictly for rights-cleared ANATOMICAL continuous animations
 * (anatomical model + clearly highlighted muscles + exact equipment).
 *
 * Real-person videos (e.g., wger.de live-action recordings) and unverified third-party
 * GIF mirrors (e.g., JahelCuadrado/ExerciseGymGifsDB / Gym Visual proprietary assets)
 * are intentionally excluded so the app never misrepresents live video or unverified
 * commercial artwork as open anatomical demonstrations.
 */
export const VERIFIED_ANATOMICAL_ANIMATIONS: Readonly<Record<string, AnatomicalAnimationAsset>> = {};

/** Backwards-compatible alias for catalog safety checks. */
export const VERIFIED_EXERCISE_VIDEOS = VERIFIED_ANATOMICAL_ANIMATIONS;

export function resolveExerciseVideo(
  exercise: Pick<WorkoutExercise, 'name'> & Partial<WorkoutExercise>
): AnatomicalAnimationAsset | null {
  const matched = resolveCatalogVisual(exercise);
  if (!matched) return null;
  const asset = VERIFIED_ANATOMICAL_ANIMATIONS[matched.id];
  if (!asset || asset.kind !== 'anatomical') return null;
  return asset;
}

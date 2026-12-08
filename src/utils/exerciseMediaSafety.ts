import type { EquipmentType, ExerciseTemplate, WorkoutExercise } from '../types/workout';

/** Equipment compatibility allows identical physical apparatus with two common PT-BR names
 * (e.g. cable-stack machines referred to as Polia or Máquina) while rejecting incompatible gear. */
export function isEquipmentCompatible(
  template: Pick<ExerciseTemplate, 'equipment' | 'compatibleEquipment'>,
  equipment?: EquipmentType
): boolean {
  if (!equipment) return true;
  return template.equipment === equipment || Boolean(template.compatibleEquipment?.includes(equipment));
}

/** Keep user notes and workout history, but detach media/instructions when the
 * movement or equipment was changed manually without selecting a verified item.
 */
export function sanitizeEditedExercise(
  previous: WorkoutExercise,
  draft: WorkoutExercise,
  verified: ExerciseTemplate | undefined
): WorkoutExercise {
  const mismatchedEquipment = verified
    ? !isEquipmentCompatible(verified, draft.equipment)
    : Boolean(draft.visualEquipment && draft.equipment !== draft.visualEquipment);
  const renamedByTyping = draft.name.trim() !== previous.name.trim()
    && draft.name.trim() !== verified?.name;
  const ambiguousTemplate = Boolean(draft.templateId && !verified && draft.name.trim() !== previous.name.trim());
  if (!(mismatchedEquipment || renamedByTyping || ambiguousTemplate)) return draft;
  return {
    ...draft,
    templateId: undefined,
    visualEquipment: undefined,
    imagePaths: undefined,
    gifPath: undefined,
    steps: undefined,
    tip: undefined,
    primaryMuscles: undefined,
    secondaryMuscles: undefined,
    plainSubtitle: undefined,
    explanations: undefined,
  };
}

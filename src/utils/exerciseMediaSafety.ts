import type { ExerciseTemplate, WorkoutExercise } from '../types/workout';

/** Keep user notes and workout history, but detach media/instructions when the
 * movement or equipment was changed manually without selecting a verified item.
 */
export function sanitizeEditedExercise(
  previous: WorkoutExercise,
  draft: WorkoutExercise,
  verified: ExerciseTemplate | undefined
): WorkoutExercise {
  const mismatchedEquipment = Boolean(draft.visualEquipment && draft.equipment !== draft.visualEquipment)
    || Boolean(verified && draft.equipment !== verified.equipment);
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
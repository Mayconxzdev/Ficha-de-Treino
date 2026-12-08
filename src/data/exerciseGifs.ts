import type { WorkoutExercise } from '../types/workout';
import { inferMovementPattern, type MovementPattern } from '../utils/exerciseInterpreter';

export const EXERCISE_GIF_DB_BASE =
  'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';

/**
 * Templates where real step-by-step gym photos accurately show the exact equipment/position
 * (e.g. mobility stick pass-through or passive dead hang) and ExerciseGymGifsDB lacks an
 * exact visual match — we intentionally omit GIFs here rather than showing a mismatched motion.
 */
export const PHOTO_ONLY_TEMPLATES = new Set<string>([
  'mobilidade-ombro-bastao',
  'pendurada-passiva',
]);

/**
 * Verified HTTP 200 animated exercise GIFs from the open-source
 * JahelCuadrado/ExerciseGymGifsDB@v1.1.0 dataset served via jsDelivr CDN.
 */
export const TEMPLATE_GIF_PATHS: Record<string, string> = {
  // Peito
  'supino-reto-barra': 'pectorals/barbell-bench-press.gif',
  'supino-inclinado-halteres': 'pectorals/dumbbell-incline-bench-press.gif',
  'supino-inclinado-barra': 'pectorals/barbell-incline-bench-press.gif',
  'supino-declinado': 'pectorals/barbell-decline-bench-press.gif',
  'supino-reto-halteres': 'pectorals/dumbbell-bench-press.gif',
  'supino-maquina': 'pectorals/lever-chest-press.gif',
  'crucifixo-maquina': 'pectorals/lever-seated-fly.gif',
  'crossover-polia': 'pectorals/cable-middle-fly.gif',
  'crucifixo-halteres': 'pectorals/dumbbell-fly.gif',
  'pullover-banco': 'lats/barbell-pullover.gif',
  'flexao-bracos': 'pectorals/push-up.gif',
  'paralelas-peito': 'pectorals/chest-dip.gif',

  // Ombros & Trapézio
  'desenvolvimento-halteres': 'delts/dumbbell-seated-shoulder-press.gif',
  'desenvolvimento-militar': 'delts/barbell-standing-wide-military-press.gif',
  'desenvolvimento-maquina': 'delts/lever-shoulder-press.gif',
  'desenvolvimento-arnold': 'delts/dumbbell-arnold-press.gif',
  'elevacao-lateral': 'delts/dumbbell-lateral-raise.gif',
  'elevacao-lateral-polia': 'delts/cable-lateral-raise.gif',
  'elevacao-frontal': 'delts/dumbbell-front-raise.gif',
  'crucifixo-inverso': 'delts/dumbbell-reverse-fly.gif',
  'voador-inverso': 'delts/cable-standing-cross-over-high-reverse-fly.gif',
  'face-pull': 'delts/cable-rear-delt-row-with-rope.gif',
  'manguito-externo': 'delts/cable-standing-shoulder-external-rotation.gif',
  'encolhimento-ombros': 'traps/barbell-shrug.gif',
  'remada-alta': 'delts/barbell-upright-row.gif',

  // Tríceps
  'triceps-corda': 'triceps/cable-pushdown-with-rope-attachment.gif',
  'triceps-pulley-barra': 'triceps/cable-pushdown.gif',
  'triceps-testa': 'triceps/barbell-lying-triceps-extension-skull-crusher.gif',
  'triceps-testa-w': 'triceps/ez-bar-lying-close-grip-triceps-extension-behind-head.gif',
  'triceps-frances': 'triceps/ez-bar-standing-french-press.gif',
  'triceps-frances-polia': 'triceps/cable-overhead-triceps-extension-rope-attachment.gif',
  'triceps-coice': 'triceps/dumbbell-kickback.gif',
  'triceps-banco': 'triceps/bench-dip-knees-bent.gif',

  // Costas
  'puxada-aberta': 'lats/cable-lat-pulldown-full-range-of-motion.gif',
  'puxada-triangulo': 'lats/cable-pulldown-pro-lat-bar.gif',
  'barra-fixa': 'lats/pull-up.gif',
  'barra-fixa-supinada': 'lats/chin-up.gif',
  'remada-baixa': 'upper-back/cable-seated-row.gif',
  'remada-maquina-aberta': 'upper-back/lever-seated-row.gif',
  'remada-curvada': 'upper-back/barbell-bent-over-row.gif',
  'remada-serrote': 'upper-back/dumbbell-one-arm-bent-over-row.gif',
  'remada-cavalinho': 'upper-back/lever-t-bar-row.gif',
  'pulldown-bracos-estendidos': 'lats/cable-straight-arm-pulldown.gif',
  'levantamento-terra': 'glutes/barbell-deadlift.gif',
  'terra-sumo': 'glutes/barbell-sumo-deadlift.gif',
  'bom-dia': 'glutes/barbell-stiff-leg-good-morning.gif',

  // Bíceps & Antebraço
  'rosca-direta-barra': 'biceps/barbell-curl.gif',
  'rosca-direta-w': 'biceps/ez-barbell-curl.gif',
  'rosca-alternada': 'biceps/dumbbell-alternate-biceps-curl.gif',
  'rosca-inclinada': 'biceps/dumbbell-incline-curl.gif',
  'rosca-martelo': 'biceps/dumbbell-hammer-curl.gif',
  'rosca-scott': 'biceps/barbell-preacher-curl.gif',
  'rosca-scott-maquina': 'biceps/lever-preacher-curl.gif',
  'rosca-concentrada': 'biceps/dumbbell-concentration-curl.gif',
  'rosca-inversa': 'biceps/barbell-reverse-curl.gif',
  'flexao-punho': 'biceps/dumbbell-over-bench-neutral-wrist-curl.gif',

  // Pernas & Glúteos
  'agachamento-livre': 'glutes/barbell-full-squat.gif',
  'agachamento-frontal': 'glutes/barbell-front-squat.gif',
  'agachamento-smith': 'glutes/smith-squat.gif',
  'agachamento-sumo': 'glutes/smith-sumo-squat.gif',
  'agachamento-goblet': 'quads/dumbbell-goblet-squat.gif',
  'leg-press-45': 'glutes/sled-45-leg-press-side-pov.gif',
  'agachamento-hack': 'glutes/sled-hack-squat.gif',
  'cadeira-extensora': 'quads/lever-leg-extension.gif',
  'mesa-flexora': 'hamstrings/lever-lying-leg-curl.gif',
  'cadeira-flexora': 'hamstrings/lever-seated-leg-curl.gif',
  'flexao-joelho-em-pe': 'hamstrings/lever-kneeling-leg-curl.gif',
  'stiff-barra': 'glutes/barbell-romanian-deadlift.gif',
  'elevacao-pelvica': 'glutes/barbell-glute-bridge.gif',
  'gluteo-polia': 'glutes/cable-standing-hip-extension.gif',
  'gluteo-quatro-apoios': 'glutes/lever-hip-extension-v-2.gif',
  'subida-banco': 'glutes/dumbbell-step-up.gif',
  'afundo-passada': 'glutes/dumbbell-lunge.gif',
  'agachamento-bulgaro': 'quads/dumbbell-single-leg-split-squat.gif',
  'cadeira-abdutora': 'abductors/lever-seated-hip-abduction.gif',
  'cadeira-adutora': 'adductors/lever-seated-hip-adduction.gif',
  'panturrilha-em-pe': 'calves/lever-standing-calf-raise.gif',
  'panturrilha-sentado': 'calves/lever-seated-calf-raise.gif',
  'panturrilha-smith': 'calves/smith-standing-leg-calf-raise.gif',
  'panturrilha-leg-press': 'calves/sled-45-calf-press.gif',

  // Abdômen, Core, Funcional, Mobilidade & Cardio
  'abdominal-supra': 'abs/crunch-floor.gif',
  'abdominal-polia': 'abs/cable-kneeling-crunch.gif',
  'abdominal-infra': 'abs/hanging-leg-raise.gif',
  'abdominal-remador': 'abs/cocoons.gif',
  'abdominal-canoa': 'abs/v-sit-on-floor.gif',
  'abdominal-bicicleta': 'abs/air-bike.gif',
  'abdominal-giro-russo': 'abs/russian-twist.gif',
  'roda-abdominal': 'abs/wheel-rollerout.gif',
  'dead-bug': 'abs/dead-bug.gif',
  'prancha-isometrica': 'abs/weighted-front-plank.gif',
  'prancha-lateral': 'abs/bodyweight-incline-side-plank.gif',
  'banco-romano-lombar': 'spine/hyperextension.gif',
  'mobilidade-psoas': 'quads/intermediate-hip-flexor-and-quad-stretch.gif',
  'kettlebell-swing': 'glutes/kettlebell-swing.gif',
  'farmers-walk': 'quads/farmers-walk.gif',
  'burpee': 'cardio/burpee.gif',
  'polichinelo': 'cardio/jack-jump-male.gif',
  'escalador': 'cardio/mountain-climber.gif',
  'pular-corda': 'cardio/jump-rope.gif',
  'corrida-hiit': 'cardio/run.gif',
  'corrida-continua': 'cardio/run-equipment.gif',
  'caminhada-inclinada': 'cardio/walking-on-incline-treadmill.gif',
  'bike-ergometrica': 'cardio/stationary-bike-run-v-3.gif',
  'eliptico': 'cardio/walk-elliptical-cross-trainer.gif',
  'escada-simulador': 'cardio/walking-on-stepmill.gif',
};

/**
 * Fallback GIF ONLY when a custom uncatalogued exercise genuinely matches a clear
 * biomechanical pattern (never defaults blindly to bench press for unknown exercises).
 */
export const PATTERN_FALLBACK_GIF: Record<MovementPattern, string> = {
  bench_press: 'pectorals/barbell-bench-press.gif',
  chest_fly: 'pectorals/lever-seated-fly.gif',
  shoulder_press: 'delts/dumbbell-seated-shoulder-press.gif',
  lateral_raise: 'delts/dumbbell-lateral-raise.gif',
  rear_delt_fly: 'delts/dumbbell-reverse-fly.gif',
  triceps_skullcrusher: 'triceps/ez-bar-lying-close-grip-triceps-extension-behind-head.gif',
  triceps_overhead: 'triceps/cable-overhead-triceps-extension-rope-attachment.gif',
  triceps_pushdown: 'triceps/cable-pushdown-with-rope-attachment.gif',
  pulldown: 'lats/cable-lat-pulldown-full-range-of-motion.gif',
  row: 'upper-back/cable-seated-row.gif',
  upright_row: 'delts/barbell-upright-row.gif',
  biceps_curl: 'biceps/barbell-curl.gif',
  squat: 'glutes/barbell-full-squat.gif',
  lunge: 'glutes/dumbbell-lunge.gif',
  hinge: 'glutes/barbell-romanian-deadlift.gif',
  glute_kickback: 'glutes/cable-standing-hip-extension.gif',
  leg_extension: 'quads/lever-leg-extension.gif',
  leg_curl: 'hamstrings/lever-lying-leg-curl.gif',
  hip_abduction: 'abductors/lever-seated-hip-abduction.gif',
  calf_raise: 'calves/lever-standing-calf-raise.gif',
  core_crunch: 'abs/crunch-floor.gif',
  isometric_hold: 'abs/weighted-front-plank.gif',
  mobility: 'quads/intermediate-hip-flexor-and-quad-stretch.gif',
  cardio_run: 'cardio/run.gif',
  cardio_bike: 'cardio/stationary-bike-run-v-3.gif',
  cardio_functional: 'cardio/burpee.gif',
};

export function getGifPathForTemplate(templateId?: string): string | undefined {
  if (!templateId || PHOTO_ONLY_TEMPLATES.has(templateId)) return undefined;
  return TEMPLATE_GIF_PATHS[templateId];
}

export function resolveExerciseGifPath(exercise: WorkoutExercise): string | null {
  if (exercise.templateId && PHOTO_ONLY_TEMPLATES.has(exercise.templateId)) {
    return null;
  }
  if (exercise.templateId && TEMPLATE_GIF_PATHS[exercise.templateId]) {
    return TEMPLATE_GIF_PATHS[exercise.templateId];
  }
  // No broad biomechanical fallback: a barbell, machine or dumbbell variation is
  // NOT the same demonstration. Unknown exercises intentionally have no GIF.
  // Manual media URLs are not treated as verified catalog media.
  return null;
}

export function getExerciseGifUrl(exercise: WorkoutExercise): string | null {
  const path = resolveExerciseGifPath(exercise);
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `${EXERCISE_GIF_DB_BASE}${path}`;
}
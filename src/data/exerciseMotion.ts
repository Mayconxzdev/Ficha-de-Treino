import { EXERCISE_CATALOG, resolveCatalogVisual } from './exerciseCatalog';
import type { WorkoutExercise } from '../types/workout';

/** Explicit raw motion IDs, never motionSpecFor(): the latter can substitute machines
 * or infer a different exercise. Reuse only exact catalog identity/equipment. */
export const CONTINUOUS_MOTIONS: Readonly<Record<string, string>> = Object.freeze({
  'supino-reto-barra': 'e-bench',
  'supino-inclinado-halteres': 'e-dbincline',
  'supino-inclinado-barra': 'e-inclinebench',
  'supino-reto-halteres': 'e-dbbench',
  'supino-maquina': 'e-chestpress',
  'crucifixo-maquina': 'e-pecdeck',
  'crucifixo-halteres': 'e-dbfly',
  'flexao-bracos': 'e-pushup',
  'desenvolvimento-halteres': 'e-dbpress',
  'desenvolvimento-militar': 'e-ohp',
  'elevacao-lateral': 'e-lateral',
  'elevacao-frontal': 'e-frontraise',
  'face-pull': 'e-facepull',
  'triceps-pulley-barra': 'e-pushdown',
  'puxada-aberta': 'e-pulldown',
  'puxada-triangulo': 'e-closepulldown',
  'remada-baixa': 'e-cablerow',
  'remada-cavalinho': 'e-tbarrow',
  'remada-curvada': 'e-bbrow',
  'remada-serrote': 'e-dbrow',
  'pulldown-bracos-estendidos': 'e-straightpd',
  'levantamento-terra': 'e-deadlift',
  'rosca-direta-barra': 'e-bbcurl',
  'agachamento-livre': 'e-squat',
  'leg-press-45': 'e-legpress',
  'agachamento-hack': 'e-hacksquat',
  'cadeira-extensora': 'e-legext',
  'mesa-flexora': 'e-lycurl',
  'cadeira-flexora': 'e-legcurl',
  'stiff-barra': 'e-rdl',
  'elevacao-pelvica': 'e-hipthrust',
  'afundo-passada': 'e-lunge',
  'cadeira-abdutora': 'e-abduct',
  'cadeira-adutora': 'e-adduct',
  'panturrilha-em-pe': 'e-calfraise',
  'panturrilha-sentado': 'e-seatcalf',
  'abdominal-supra': 'e-crunch',
  'abdominal-polia': 'e-cablecrunch',
  'prancha-isometrica': 'e-plank',
  'banco-romano-lombar': 'e-hyperext',
  'pendurada-passiva': 'e-deadhang',
  'desenvolvimento-maquina': 'e-shpressm',
  'triceps-frances-polia': 'e-ohcableext',
  'rosca-scott-maquina': 'e-curlm',
  'agachamento-smith': 'e-smithsquat',
  'abdominal-canoa': 'e-hollow',
  'prancha-lateral': 'e-sideplank',
  'agachamento-bulgaro': 'e-splitsquat',
  'agachamento-goblet': 'e-kbgoblet',
  'desenvolvimento-arnold': 'e-arnold',
  'rosca-direta-w': 'e-ezcurl',
  'voador-inverso': 'e-reversefly',
  'triceps-banco': 'e-benchdip',
  'barra-fixa-supinada': 'e-chinup',
  'agachamento-frontal': 'e-frontsquat',
  'subida-banco': 'e-stepup',
  'abdominal-giro-russo': 'e-russiantwist',
  'dead-bug': 'e-deadbug',
  'kettlebell-swing': 'e-kbswing',
  'farmers-walk': 'e-farmer',
  'burpee': 'e-burpee',
  'escalador': 'e-mountain',
  'bike-ergometrica': 'e-bike',
  'eliptico': 'e-elliptical',
  'escada-simulador': 'e-stairs',
});

export function resolveContinuousMotion(exercise: Pick<WorkoutExercise, 'name'> & Partial<WorkoutExercise>): string | null {
  const match = resolveCatalogVisual(exercise);
  if (!match) return null;
  if (match.id === 'agachamento-goblet' && exercise.equipment === 'Halteres') return 'e-gobletsquat';
  if (CONTINUOUS_MOTIONS[match.id]) return CONTINUOUS_MOTIONS[match.id];
  // Identical source photograph pair + equipment, not approximate names or muscles.
  if (!match.id.startsWith('open:') || !match.imagePaths?.length) return null;
  const curated = EXERCISE_CATALOG.find(item => item.equipment === match.equipment &&
    item.imagePaths?.length === match.imagePaths?.length &&
    item.imagePaths?.every((path, index) => path === match.imagePaths?.[index]));
  return curated ? CONTINUOUS_MOTIONS[curated.id] ?? null : null;
}

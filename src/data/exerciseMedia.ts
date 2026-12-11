import type { EquipmentType, WorkoutExercise } from '../types/workout';
import { WORKOUT_GUIDE_BASE, WORKOUT_GUIDE_MANIFEST_URL, WORKOUT_GUIDE_SOURCE_BASE } from './catalogSources';
import { resolveCatalogVisual } from './exerciseCatalog';
import { cachedExtendedCatalog, EXTENDED_PREFIX } from './extendedCatalog';

export interface AnatomicalAnimationAsset {
  templateId: string;
  slug: string;
  url: string;
  frameUrls: readonly string[];
  kind: 'anatomical';
  format: 'mp4' | 'webm' | 'webp' | 'gif' | 'svg-sequence';
  author: string;
  license: 'CC0' | 'CC-BY 4.0' | 'CC-BY-SA 4.0' | 'CC-BY-SA 3.0' | 'Unlicense';
  licenseUrl: string;
  sourceName: string;
  equipment: EquipmentType;
}

const CC_BY_SA_4_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
/** Same pinned movement when a local SVG unexpectedly fails. Never substitute a different exercise. */
export function pinnedAnatomicalFallback(url:string|null|undefined):string|null{
 if(!url?.startsWith(WORKOUT_GUIDE_BASE))return null;
 const path=url.slice(WORKOUT_GUIDE_BASE.length);
 return /^assets\/[a-z0-9-]+\/frame-[123]\.svg$/.test(path)?WORKOUT_GUIDE_SOURCE_BASE+path:null;
}

function workoutGuideAsset(
  templateId: string,
  slug: string,
  equipment: EquipmentType
): AnatomicalAnimationAsset {
  const frameUrls = [
    `${WORKOUT_GUIDE_BASE}assets/${slug}/frame-1.svg`,
    `${WORKOUT_GUIDE_BASE}assets/${slug}/frame-2.svg`,
    `${WORKOUT_GUIDE_BASE}assets/${slug}/frame-3.svg`,
  ] as const;
  return {
    templateId,
    slug,
    url: frameUrls[0],
    frameUrls,
    kind: 'anatomical',
    format: 'svg-sequence',
    author: 'Bryl Lim · Everkinetic',
    license: 'CC-BY-SA 4.0',
    licenseUrl: CC_BY_SA_4_URL,
    sourceName: 'workout-guide / Everkinetic',
    equipment,
  };
}

/**
 * Curated anatomical 3-frame SVG animation sequences from `bryllim/workout-guide`
 * (MIT code / CC BY-SA 4.0 visual assets derived from Everkinetic).
 * Every entry below was matched by movement biomechanics, grip, angle, and equipment.
 * Intentional omissions (e.g. `rosca-scott-barra-h`, `remada-cavalinho`, `rosca-direta-barra`,
 * `flexao-punho`) remain unmapped rather than displaying a mismatched machine/equipment asset.
 */
const CURATED_WORKOUT_GUIDE_SLUGS: ReadonlyArray<[string, string, EquipmentType]> = [
  ['supino-reto-barra', 'bench-press', 'Barra'],
  ['supino-inclinado-halteres', 'incline-dumbbell-press', 'Halteres'],
  ['supino-inclinado-barra', 'incline-bench-press', 'Barra'],
  ['supino-reto-halteres', 'dumbbell-bench-press', 'Halteres'],
  ['supino-maquina', 'machine-chest-press', 'Máquina'],
  ['crucifixo-maquina', 'pec-deck', 'Máquina'],
  ['crossover-polia', 'cable-fly', 'Polia'],
  ['crucifixo-halteres', 'dumbbell-fly', 'Halteres'],
  ['flexao-bracos', 'push-up', 'Peso corporal'],
  ['paralelas-peito', 'chest-dip', 'Peso corporal'],
  ['desenvolvimento-halteres', 'seated-dumbbell-press', 'Halteres'],
  ['desenvolvimento-militar', 'overhead-press', 'Barra'],
  ['elevacao-lateral', 'lateral-raise', 'Halteres'],
  ['elevacao-frontal', 'front-raise', 'Halteres'],
  ['crucifixo-inverso', 'rear-delt-fly', 'Halteres'],
  ['face-pull', 'face-pull', 'Polia'],
  ['encolhimento-ombros', 'shrug', 'Barra'],
  ['triceps-corda', 'rope-tricep-pushdown', 'Polia'],
  ['triceps-pulley-barra', 'tricep-pushdown', 'Polia'],
  ['triceps-testa', 'skull-crusher', 'Barra W'],
  ['triceps-frances', 'dumbbell-overhead-tricep-extension', 'Halteres'],
  ['puxada-aberta', 'wide-grip-lat-pulldown', 'Polia'],
  ['puxada-triangulo', 'close-grip-lat-pulldown', 'Polia'],
  ['barra-fixa', 'pull-up', 'Peso corporal'],
  ['remada-baixa', 'seated-row', 'Polia'],
  ['remada-curvada', 'barbell-row', 'Barra'],
  ['remada-serrote', 'one-arm-dumbbell-row', 'Halteres'],
  ['pulldown-bracos-estendidos', 'straight-arm-pulldown', 'Polia'],
  ['levantamento-terra', 'deadlift', 'Barra'],
  ['rosca-alternada', 'bicep-curl', 'Halteres'],
  ['rosca-martelo', 'hammer-curl', 'Halteres'],
  ['rosca-concentrada', 'concentration-curl', 'Halteres'],
  ['agachamento-livre', 'squat', 'Barra'],
  ['leg-press-45', 'leg-press', 'Máquina'],
  ['agachamento-hack', 'hack-squat', 'Máquina'],
  ['cadeira-extensora', 'leg-extension', 'Máquina'],
  ['mesa-flexora', 'lying-leg-curl', 'Máquina'],
  ['cadeira-flexora', 'seated-leg-curl', 'Máquina'],
  ['stiff-barra', 'romanian-deadlift', 'Barra'],
  ['elevacao-pelvica', 'hip-thrust', 'Barra'],
  ['afundo-passada', 'walking-lunge', 'Halteres'],
  ['cadeira-abdutora', 'hip-abduction-machine', 'Máquina'],
  ['cadeira-adutora', 'hip-adduction-machine', 'Máquina'],
  ['panturrilha-em-pe', 'standing-calf-raise', 'Máquina'],
  ['panturrilha-sentado', 'seated-calf-raise', 'Máquina'],
  ['abdominal-supra', 'crunch', 'Peso corporal'],
  ['abdominal-polia', 'cable-crunch', 'Polia'],
  ['abdominal-infra', 'hanging-leg-raise', 'Peso corporal'],
  ['prancha-isometrica', 'plank', 'Peso corporal'],
  ['banco-romano-lombar', 'back-extension', 'Peso corporal'],
  ['pendurada-passiva', 'dead-hang', 'Peso corporal'],
  ['desenvolvimento-maquina', 'machine-shoulder-press', 'Máquina'],
  ['triceps-testa-w', 'skull-crusher', 'Barra W'],
  ['triceps-frances-polia', 'overhead-tricep-extension', 'Polia'],
  ['remada-maquina-aberta', 'machine-row', 'Máquina'],
  ['rosca-scott-maquina', 'preacher-curl', 'Máquina'],
  ['remada-alta', 'upright-row', 'Barra'],
  ['mobilidade-psoas', 'kneeling-hip-flexor-stretch', 'Peso corporal'],
  ['agachamento-smith', 'smith-machine-squat', 'Smith'],
  ['abdominal-canoa', 'hollow-body-hold', 'Peso corporal'],
  ['prancha-lateral', 'side-plank', 'Peso corporal'],
  ['corrida-hiit', 'running', 'Esteira'],
  ['corrida-continua', 'running', 'Esteira'],
  ['agachamento-bulgaro', 'bulgarian-split-squat', 'Halteres'],
  ['agachamento-goblet', 'goblet-squat', 'Halteres'],
  ['desenvolvimento-arnold', 'arnold-press', 'Halteres'],
  ['rosca-direta-w', 'ez-bar-curl', 'Barra W'],
  ['supino-declinado', 'decline-bench-press', 'Barra'],
  ['voador-inverso', 'reverse-pec-deck', 'Máquina'],
  ['triceps-coice', 'tricep-kickback', 'Halteres'],
  ['triceps-banco', 'bench-dip', 'Peso corporal'],
  ['barra-fixa-supinada', 'chin-up', 'Peso corporal'],
  ['terra-sumo', 'sumo-deadlift', 'Barra'],
  ['bom-dia', 'good-morning', 'Barra'],
  ['rosca-inclinada', 'incline-dumbbell-curl', 'Halteres'],
  ['rosca-inversa', 'reverse-curl', 'Barra'],
  ['agachamento-frontal', 'front-squat', 'Barra'],
  ['agachamento-sumo', 'dumbbell-sumo-squat', 'Halteres'],
  ['gluteo-polia', 'cable-kickback', 'Polia'],
  ['gluteo-quatro-apoios', 'donkey-kick', 'Peso corporal'],
  ['subida-banco', 'step-up', 'Halteres'],
  ['panturrilha-leg-press', 'leg-press-calf-raise', 'Máquina'],
  ['abdominal-bicicleta', 'bicycle-crunch', 'Peso corporal'],
  ['abdominal-giro-russo', 'russian-twist', 'Peso corporal'],
  ['roda-abdominal', 'ab-wheel', 'Acessório'],
  ['dead-bug', 'dead-bug', 'Peso corporal'],
  ['kettlebell-swing', 'kettlebell-swing', 'Kettlebell'],
  ['farmers-walk', 'farmer-carry', 'Halteres'],
  ['burpee', 'burpee', 'Peso corporal'],
  ['polichinelo', 'jumping-jack', 'Peso corporal'],
  ['escalador', 'mountain-climber', 'Peso corporal'],
  ['pular-corda', 'jump-rope', 'Cardio'],
  ['caminhada-inclinada', 'treadmill-incline-walk', 'Esteira'],
  ['bike-ergometrica', 'cycling', 'Cardio'],
  ['eliptico', 'elliptical', 'Cardio'],
  ['escada-simulador', 'stair-climber', 'Cardio'],
];

export const VERIFIED_ANATOMICAL_ANIMATIONS: Readonly<Record<string, AnatomicalAnimationAsset>> =
  Object.fromEntries(
    CURATED_WORKOUT_GUIDE_SLUGS.map(([templateId, slug, equipment]) => [
      templateId,
      workoutGuideAsset(templateId, slug, equipment),
    ])
  );

/** Alias kept for compatibility with existing callers/tests. */
export const VERIFIED_EXERCISE_VIDEOS = VERIFIED_ANATOMICAL_ANIMATIONS;

interface ManifestEntry {
  slug?: string;
  name?: string;
  equipment?: string;
  frames?: unknown[];
}

const manifestEquipmentMap: Record<string, EquipmentType[]> = {
  barbell: ['Barra'],
  dumbbell: ['Halteres'],
  machine: ['Máquina'],
  cable: ['Polia'],
  bodyweight: ['Peso corporal'],
  'pull-up bar': ['Peso corporal'],
  kettlebell: ['Kettlebell'],
  cardio: ['Cardio'],
  'resistance band': ['Acessório'],
};

const normalizeEn = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

let cachedWorkoutGuideIndex: Map<string, AnatomicalAnimationAsset> | null = null;
let pendingWorkoutGuideLoad: Promise<Map<string, AnatomicalAnimationAsset>> | null = null;

export async function loadWorkoutGuideIndex(): Promise<Map<string, AnatomicalAnimationAsset>> {
  if (cachedWorkoutGuideIndex) return cachedWorkoutGuideIndex;
  if (pendingWorkoutGuideLoad) return pendingWorkoutGuideLoad;

  pendingWorkoutGuideLoad = fetch(WORKOUT_GUIDE_MANIFEST_URL)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
    .catch(()=>fetch(WORKOUT_GUIDE_SOURCE_BASE+'manifest.json').then(res=>res.ok?res.json():Promise.reject(new Error('Pinned anatomical manifest unavailable'))))
    .then((data: { exercises?: Record<string, ManifestEntry> } | Record<string, ManifestEntry>) => {
      const entries = Object.values((data as { exercises?: Record<string, ManifestEntry> }).exercises ?? data);
      const index = new Map<string, AnatomicalAnimationAsset>();
      for (const item of entries) {
        if (!item?.slug || !item?.name || !Array.isArray(item.frames) || item.frames.length === 0) continue;
        const eqKey = (item.equipment ?? '').trim().toLowerCase();
        const mappedEquipments = manifestEquipmentMap[eqKey];
        if (!mappedEquipments) continue;
        const normalizedName = normalizeEn(item.name);
        if (!normalizedName) continue;
        const asset = workoutGuideAsset(`wg:${item.slug}`, item.slug, mappedEquipments[0]);
        for (const eq of mappedEquipments) {
          index.set(`${eq}::${normalizedName}`, asset);
        }
      }
      cachedWorkoutGuideIndex = index;
      return index;
    })
    .catch(() => new Map<string, AnatomicalAnimationAsset>())
    .finally(() => {
      pendingWorkoutGuideLoad = null;
    });

  return pendingWorkoutGuideLoad;
}

export function resolveExerciseAnimation(
  exercise: Pick<WorkoutExercise, 'name'> & Partial<WorkoutExercise>,
  dynamicIndex?: Map<string, AnatomicalAnimationAsset> | null
): AnatomicalAnimationAsset | null {
  const matched = resolveCatalogVisual(exercise);
  if (matched) {
    const asset = VERIFIED_ANATOMICAL_ANIMATIONS[matched.id];
    if (asset && asset.kind === 'anatomical' && asset.equipment === (exercise.equipment ?? matched.equipment)) return asset;
  }

  if (dynamicIndex && exercise.equipment && (matched?.id.startsWith(EXTENDED_PREFIX)||matched?.id.startsWith('gymgif:'))) {
    const extendedMatch = exercise.templateId
      ? cachedExtendedCatalog().find((item) => item.id === exercise.templateId)
      : undefined;
    const idFallback = exercise.templateId?.startsWith(EXTENDED_PREFIX)
      ? exercise.templateId.slice(EXTENDED_PREFIX.length).replace(/[_-]+/g, ' ')
      : undefined;
    const candidateNames = [matched?.englishName, extendedMatch?.englishName, idFallback].filter(
      (value): value is string => typeof value === 'string' && value.trim().length > 0
    );
    for (const candidate of candidateNames) {
      const key = `${exercise.equipment}::${normalizeEn(candidate)}`;
      const found = dynamicIndex.get(key);
      if (found) return found;
    }
  }

  return null;
}

export const resolveExerciseVideo = (
  exercise: Pick<WorkoutExercise, 'name'> & Partial<WorkoutExercise>
): AnatomicalAnimationAsset | null => resolveExerciseAnimation(exercise);

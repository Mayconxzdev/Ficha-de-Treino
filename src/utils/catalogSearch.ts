import type { EquipmentType, ExerciseTemplate, MuscleGroup } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { normalizeText } from './textNormalization';

export interface CatalogSearchFilters {
  muscles?: readonly MuscleGroup[];
  equipment?: EquipmentType | '';
}

const GYM_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  sup: ['supino'],
  desenv: ['desenvolvimento'],
  agach: ['agachamento'],
  elev: ['elevacao'],
  pant: ['panturrilha'],
  abd: ['abdominal', 'abdomen', 'abdutora'],
  add: ['adutora'],
  tri: ['triceps'],
  bi: ['biceps'],
  maq: ['maquina'],
  hal: ['halteres', 'halter'],
  halter: ['halteres'],
  cabo: ['polia'],
  pulley: ['polia', 'puxada'],
  puxador: ['puxada', 'polia'],
  rdl: ['stiff', 'romeno'],
  cavalinho: ['remada cavalinho barra t'],
  tbar: ['remada cavalinho barra t'],
  peck: ['crucifixo peck deck'],
  voador: ['crucifixo peck deck voador'],
  scott: ['rosca scott'],
  frances: ['triceps frances'],
  coice: ['triceps coice gluteo'],
  bulgaro: ['agachamento bulgaro'],
  smith: ['smith'],
  aerobico: ['cardio esteira bike corrida'],
  costas: ['dorsal costas medias lombar'],
  peito: ['peitoral'],
  perna: ['quadriceps posterior de coxa gluteos panturrilha'],
  pernas: ['quadriceps posterior de coxa gluteos panturrilha'],
  bracos: ['biceps triceps antebraco'],
  braco: ['biceps triceps antebraco'],
};

const CURATED_POPULAR_IDS = [
  'supino-reto-barra',
  'supino-inclinado-halteres',
  'crucifixo-maquina',
  'puxada-aberta',
  'puxada-triangulo',
  'remada-baixa',
  'remada-curvada',
  'desenvolvimento-halteres',
  'elevacao-lateral',
  'agachamento-livre',
  'leg-press-45',
  'cadeira-extensora',
  'mesa-flexora',
  'stiff-barra',
  'elevacao-pelvica',
  'panturrilha-em-pe',
  'rosca-direta-barra',
  'triceps-corda',
  'prancha-abdominal',
  'corrida-continua',
  'bike-ergometrica',
];

function tokenizeNormalized(text: string): string[] {
  return normalizeText(text).split(/\s+/).filter(Boolean);
}

/** Bounded Damerau-Levenshtein distance for short gym typo tolerance. */
function boundedEditDistance(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[m][n];
}

function expandTokens(tokens: string[]): string[][] {
  return tokens.map((tok) => {
    const extra = GYM_SYNONYMS[tok];
    if (!extra) return [tok];
    return [tok, ...extra.flatMap((phrase) => phrase.split(/\s+/))];
  });
}

function scoreTemplate(tpl: ExerciseTemplate, queryNorm: string, queryGroups: string[][]): number {
  const nameNorm = normalizeText(tpl.name);
  const enNorm = normalizeText(tpl.englishName);
  const aliasesNorm = tpl.aliases.map(normalizeText);
  const equipNorm = normalizeText(tpl.equipment);
  const muscleText = normalizeText([
    ...tpl.primaryMuscles.map((m) => MUSCLE_LABELS_PT[m]),
    ...tpl.secondaryMuscles.map((m) => MUSCLE_LABELS_PT[m]),
  ].join(' '));

  if (nameNorm === queryNorm || enNorm === queryNorm || aliasesNorm.includes(queryNorm)) {
    return 1000;
  }
  if (nameNorm.startsWith(queryNorm)) return 750;
  if (aliasesNorm.some((a) => a.startsWith(queryNorm)) || enNorm.startsWith(queryNorm)) return 680;
  if (nameNorm.includes(queryNorm)) return 580;
  if (aliasesNorm.some((a) => a.includes(queryNorm)) || enNorm.includes(queryNorm)) return 520;

  const targetTokens = [
    ...tokenizeNormalized(tpl.name),
    ...tokenizeNormalized(tpl.englishName),
    ...tpl.aliases.flatMap(tokenizeNormalized),
    ...tokenizeNormalized(equipNorm),
    ...tokenizeNormalized(muscleText),
  ];

  let score = 0;
  let matchedGroups = 0;

  for (const variants of queryGroups) {
    let bestTokenScore = 0;
    for (const q of variants) {
      if (q.length < 2) continue;
      if (targetTokens.some((t) => t === q)) {
        bestTokenScore = Math.max(bestTokenScore, 140);
      } else if (targetTokens.some((t) => t.startsWith(q))) {
        bestTokenScore = Math.max(bestTokenScore, 110);
      } else if (q.length >= 3 && targetTokens.some((t) => t.includes(q))) {
        bestTokenScore = Math.max(bestTokenScore, 85);
      } else if (q.length >= 4) {
        const maxDist = q.length >= 7 ? 2 : 1;
        for (const t of targetTokens) {
          if (Math.abs(t.length - q.length) > maxDist) continue;
          const dist = boundedEditDistance(q, t, maxDist);
          if (dist <= maxDist) {
            bestTokenScore = Math.max(bestTokenScore, dist === 1 ? 55 : 35);
          }
        }
      }
    }
    if (bestTokenScore > 0) {
      matchedGroups++;
      score += bestTokenScore;
    }
  }

  // Require all query token groups to match cleanly (or almost all for 3+ tokens)
  const required = queryGroups.length <= 2 ? queryGroups.length : queryGroups.length - 1;
  if (matchedGroups < required) return 0;

  // Small reward for primary muscle/equipment match or having curated guide media
  if (equipNorm && queryGroups.some((g) => g.some((q) => equipNorm.includes(q)))) score += 25;
  if (tpl.imagePaths?.length) score += 10;
  if (matchedGroups === queryGroups.length) score += 60;

  return score;
}

export function searchExerciseCatalog(
  catalog: readonly ExerciseTemplate[],
  query: string,
  filters: CatalogSearchFilters = {},
  limit = 60,
): ExerciseTemplate[] {
  const queryNorm = normalizeText(query);
  const filteredPool = catalog.filter((tpl) => {
    if (filters.equipment && tpl.equipment !== filters.equipment && !tpl.compatibleEquipment?.includes(filters.equipment)) {
      return false;
    }
    if (filters.muscles?.length) {
      const hasMuscle = filters.muscles.some((m) => tpl.primaryMuscles.includes(m));
      if (!hasMuscle) return false;
    }
    return true;
  });

  if (!queryNorm) {
    if (filters.muscles?.length || filters.equipment) {
      return filteredPool.slice(0, limit);
    }
    const popularSet = new Set(CURATED_POPULAR_IDS);
    const popular = CURATED_POPULAR_IDS
      .map((id) => filteredPool.find((tpl) => tpl.id === id))
      .filter((tpl): tpl is ExerciseTemplate => Boolean(tpl));
    const rest = filteredPool.filter((tpl) => !popularSet.has(tpl.id));
    return [...popular, ...rest].slice(0, limit);
  }

  const tokens = tokenizeNormalized(queryNorm).filter((t) => t.length >= 2 || /^\d+$/.test(t));
  if (tokens.length === 0) return filteredPool.slice(0, limit);
  const queryGroups = expandTokens(tokens);

  const ranked: { tpl: ExerciseTemplate; score: number; idx: number }[] = [];
  for (let i = 0; i < filteredPool.length; i++) {
    const tpl = filteredPool[i];
    const score = scoreTemplate(tpl, queryNorm, queryGroups);
    if (score > 0) ranked.push({ tpl, score, idx: i });
  }

  ranked.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return ranked.slice(0, limit).map((r) => r.tpl);
}

/** Suggests clean sensible defaults when selecting a template so incompatible settings aren't carried over. */
export function buildDraftFromTemplate(
  tpl: ExerciseTemplate,
  existingId?: string
): {
  id: string;
  templateId: string;
  visualEquipment: EquipmentType;
  name: string;
  sets: number;
  reps: string;
  restSeconds: number;
  weightKg: string;
  hideWeightInput?: boolean;
  equipment: EquipmentType;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  imagePaths?: [string, string, ...string[]];
  steps: string[];
  tip: string;
} {
  const norm = normalizeText(tpl.name+' '+tpl.englishName);
  const isCardio = (tpl.equipment === 'Esteira' || tpl.equipment === 'Cardio' || /\b(run|treadmill|elliptical)\b/.test(norm)) && !/burpee|polichinelo|pular corda|escalador|jump rope|jumping jack|jack jump|mountain climber|air bike|abdominal bicicleta/.test(norm);
  const isIsometric = /\b(?:prancha|isometr|hollow|plank|dead hang)\b/.test(norm);

  return {
    id: existingId ?? `custom-${tpl.id}-${crypto.randomUUID()}`,
    templateId: tpl.id,
    visualEquipment: tpl.equipment,
    name: tpl.name,
    sets: isCardio ? 1 : 3,
    reps: isCardio ? '20 min' : isIsometric ? '30 s' : '10–12',
    restSeconds: isCardio ? 0 : isIsometric ? 45 : 60,
    weightKg: '',
    hideWeightInput: isCardio || isIsometric || tpl.equipment === 'Peso corporal' ? true : undefined,
    equipment: tpl.equipment,
    primaryMuscles: [...tpl.primaryMuscles],
    secondaryMuscles: [...tpl.secondaryMuscles],
    imagePaths: tpl.imagePaths ? [...tpl.imagePaths] as [string, string, ...string[]] : undefined,
    steps: [...tpl.steps],
    tip: tpl.tip,
  };
}

import {defaultSelections} from './exerciseMetrics';
import {measurementGoals,mergeSelections} from './measurementInference';
import {getPrescription,parseSeconds} from './trainingPrescription';
import {inferTrainingMethod} from './setTracking';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import {cachedExtendedCatalog} from '../data/extendedCatalog';
import {cachedGymGifCatalog} from '../data/gymGifCatalog';
import type {
  ExercisePhase,
  ExerciseTemplate,
  MuscleGroup,
  WorkoutExercise,
  WorkoutPlan,
  WorkoutSplit,
} from '../types/workout';
import { detectExerciseExplanations } from './gymGlossary';

import { normalizeText } from './textNormalization';
import { isEquipmentCompatible } from './exerciseMediaSafety';
export { normalizeText } from './textNormalization';

const STOP_WORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'com',
  'na',
  'no',
  'nas',
  'nos',
  'em',
  'para',
  'por',
  'a',
  'o',
  'as',
  'os',
  'e',
  'c',
  'maq',
  'ou',
  'ao',
  'ate',
]);

/**
 * Equipment/position modifier tokens that refine a match (e.g. polia vs halter)
 * but MUST NEVER trigger a match on their own without a shared movement/anatomy word.
 */
const GENERIC_MODIFIER_TOKENS = new Set([
  'polia',
  'cabo',
  'corda',
  'barra',
  'halter',
  'halteres',
  'maquina',
  'articulada',
  'articulado',
  'banco',
  'smith',
  'unilateral',
  'bilateral',
  'inclinado',
  'inclinada',
  'declinado',
  'declinada',
  'sentado',
  'sentada',
  'deitado',
  'deitada',
  'livre',
  'aberta',
  'aberto',
  'fechada',
  'fechado',
  'neutra',
  'neutro',
  'pronada',
  'pronado',
  'pron',
  'supinada',
  'supinado',
  'sup',
  'solo',
  'reto',
  'reta',
  'alta',
  'alto',
  'baixa',
  'baixo',
  'frente',
  'lado',
  'lados',
  'cada',
  'duplo',
  'dupla',
  'curta',
  'longa',
  'media',
  'hbc',
  'hbw',
  'hbm',
  'hbl',
  'hbh',
  'kb',
  'peso',
  'corporal',
  'elastico',
  'miniband',
  'caneleira',
  'anilha',
  'step',
  'caixa',
  'chao',
  'rack',
  'triangulo',
  'estendidos',
  'estendido',
  'fletido',
  'tronco',
  'aquecimento',
  'cluster',
  'sets',
  'tabata',
  'drop',
  'set',
  'biset',
  'superset',
  'triset',
  'rest',
  'pause',
  'fst',
  'gvt',
  'emom',
  'amrap',
]);

const ANATOMY_COMPATIBILITY: Array<{ pattern: RegExp; allowed: MuscleGroup[] }> = [
  { pattern: /\bgluteo\b/, allowed: ['glutes', 'quadriceps', 'hamstrings', 'abductors'] },
  { pattern: /\btriceps\b/, allowed: ['triceps', 'chest'] },
  { pattern: /\bbiceps\b/, allowed: ['biceps', 'forearms', 'lats'] },
  { pattern: /\bpeito\b|\bpeitoral\b/, allowed: ['chest'] },
  { pattern: /\bpanturrilha\b|\bgemeos\b|\bsoleo\b/, allowed: ['calves'] },
  { pattern: /\babdom\w*\b|\bobliquo\b/, allowed: ['abdominals'] },
  { pattern: /\bantebraco\b|\bpunho\b/, allowed: ['forearms', 'biceps'] },
  { pattern: /\bquadriceps\b/, allowed: ['quadriceps', 'glutes'] },
  { pattern: /\bposterior\s+de\s+coxa\b|\bisquiotib/, allowed: ['hamstrings', 'glutes'] },
  { pattern: /\bposterior\s+de\s+ombro\b/, allowed: ['shoulders', 'middle_back'] },
];

function isAnatomyCompatible(queryNorm: string, tpl: ExerciseTemplate): boolean {
  const tplMuscles = new Set<MuscleGroup>([
    ...tpl.primaryMuscles,
    ...tpl.secondaryMuscles,
  ]);
  for (const rule of ANATOMY_COMPATIBILITY) {
    if (rule.pattern.test(queryNorm)) {
      const hasAnyAllowed = rule.allowed.some((m) => tplMuscles.has(m));
      if (!hasAnyAllowed) return false;
    }
  }
  return true;
}

function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function hasWholePhrase(haystack: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(haystack);
}

/** Only equipment explicitly named in the prescription constrains automatic media matching.
 * A different implementation is NOT a valid demonstration (barbell vs dumbbell, Smith vs free weight).
 */
function explicitEquipment(name: string): ExerciseTemplate['equipment'] | null {
  const norm = normalizeText(name);
  if (/\bsmith\b/.test(norm)) return 'Smith';
  if (/\b(?:esteira|treadmill)\b/.test(norm)) return 'Esteira';
  // A barra W pode ser um acessório de uma estação de cabos; a estação define a animação.
  if (/\b(?:polia|cabo|cable)\b/.test(norm) ||
      (/\bcorda\b/.test(norm) && /\b(?:triceps|puxada|pulldown|remada|face\s*pull|rosca)\b/.test(norm))) return 'Polia';
  if (/\bbarra\s*h\b|\bhbh\b/.test(norm)) return 'Barra H';
  if (/\bbarra\s*(?:w|ez)\b/.test(norm)) return 'Barra W';
  if (/\b(?:barra\s*t|t[-\s]*bar|cavalinho)\b/.test(norm)) return 'Barra T';
  if (/\b(?:halteres?|dumbbells?)\b/.test(norm)) return 'Halteres';
  if (/\b(?:maquina|maquinas|machine)\b/.test(norm)) return 'Máquina';
  // A pull-up/dead-hang bar is a bodyweight support, not a barbell implement.
  if (/\b(?:pendurada|pendurado|pendurar|dead\s*hang)\b/.test(norm)) return null;
  // "barra fixa" is a movement, not a barbell implement.
  if (/\bbarra\b/.test(norm) && !/\bbarra\s+fixa\b/.test(norm)) return 'Barra';
  return null;
}

export function matchCatalogExercise(rawName: string): ExerciseTemplate | undefined {
  const norm = normalizeText(rawName);
  if (!norm || norm.length < 3) return undefined;
  const equipment = explicitEquipment(rawName);

  let bestMatch: ExerciseTemplate | undefined;
  let bestScore = 0;

  const queryTokens = tokenize(rawName);
  const queryCoreTokens = queryTokens.filter((t) => !GENERIC_MODIFIER_TOKENS.has(t));

  for (const tpl of EXERCISE_CATALOG) {
    if (equipment && !isEquipmentCompatible(tpl, equipment)) continue;
    if (!isAnatomyCompatible(norm, tpl)) continue;

    const candidates = [tpl.name, tpl.englishName, ...tpl.aliases];
    let tplScore = 0;

    for (const candidate of candidates) {
      const candNorm = normalizeText(candidate);
      if (!candNorm) continue;
      if (candNorm === norm) {
        return tpl;
      }

      const candTokens = tokenize(candidate);
      const candCoreTokens = candTokens.filter((t) => !GENERIC_MODIFIER_TOKENS.has(t));

      // Whole-phrase containment (ignoring single generic modifiers)
      if (
        candNorm.length >= 4 &&
        candCoreTokens.length > 0 &&
        hasWholePhrase(norm, candNorm)
      ) {
        // Bonus when equipment/position tokens also align
        let modBonus = 0;
        for (const qt of queryTokens) {
          if (GENERIC_MODIFIER_TOKENS.has(qt) && candTokens.includes(qt)) {
            modBonus += 6;
          }
        }
        tplScore = Math.max(tplScore, 85 + candNorm.length + modBonus);
        continue;
      }

      if (
        norm.length >= 4 &&
        queryCoreTokens.length > 0 &&
        hasWholePhrase(candNorm, norm)
      ) {
        tplScore = Math.max(tplScore, 75 + norm.length);
        continue;
      }

      if (candTokens.length > 0 && queryTokens.length > 0) {
        let coreOverlap = 0;
        let modifierOverlap = 0;

        for (const qt of queryTokens) {
          const isMatch = candTokens.some(
            (ct) =>
              ct === qt ||
              (ct.length >= 4 && qt.startsWith(ct)) ||
              (qt.length >= 4 && ct.startsWith(qt))
          );
          if (!isMatch) continue;
          if (GENERIC_MODIFIER_TOKENS.has(qt)) {
            modifierOverlap += 1;
          } else {
            coreOverlap += 1;
          }
        }

        // CRITICAL: Never match solely on equipment/position words like "polia", "halter", "maquina", "banco"
        if (coreOverlap > 0) {
          const denom = Math.max(candCoreTokens.length, queryCoreTokens.length, 1);
          const coreRatio = coreOverlap / denom;
          const score = coreOverlap * 28 + coreRatio * 35 + modifierOverlap * 9;
          tplScore = Math.max(tplScore, score);
        }
      }
    }

    if (tplScore > bestScore) {
      bestScore = tplScore;
      bestMatch = tpl;
    }
  }

  const exactExtended=[...cachedGymGifCatalog(),...cachedExtendedCatalog()].filter(t=>(!equipment||isEquipmentCompatible(t,equipment))&&[t.name,t.englishName,...t.aliases].some(n=>normalizeText(n)===norm));
  if(exactExtended.length===1)return exactExtended[0];
  return bestScore >= 46 ? bestMatch : undefined;
}

const SPLIT_HEADER_REGEX =
  /^(?:treino|ficha|divis[aã]o|dia|sess[aã]o)\s*([a-z0-9]{1,2})\b(?:\s*[-:–—|]\s*(.+))?$/i;

const WEEKDAY_HEADER_REGEX =
  /^(segunda(?:-feira)?|ter[cç]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[aá]bado|domingo)\b(?:\s*[-:–—|]\s*(.+))?$/i;

const NAMED_SPLIT_HEADER_REGEX =
  /^(upper|lower|push|pull|legs|full\s*body)(?:\s*([a-z0-9]{1,2}))?\b(?:\s*[-:–—|]\s*(.+))?$/i;

const WARMUP_COMPOUND_REGEX =
  /(\d)\s*[x×]\s*(\d{1,2})\s*\+\s*(\d)\s*[x×]\s*(\d{1,2})(?:\s*\+\s*(\d)\s*[x×]\s*(\d{1,2}))?/i;
const CLUSTER_REGEX = /(\d{1,2})\s*[x×]\s*\((\d+(?:\+\d+)+)\)/i;
const PYRAMID_REGEX = /(\d{1,2})\s*[x×]\s*-?\s*((?:\d{1,2}-){2,5}\d{1,2})/i;
const TABATA_REGEX = /(?:(\d{1,2})\s*(?:s|seg|")\s*[-·x×]\s*(\d{1,2})\s*[x×]|tabata\s*(\d{1,2})\s*[x×]\s*(\d{1,2})\s*(?:s|seg|")?)/i;
const EMOM_REGEX = /\bemom\s*(\d{1,2})\s*(?:min|minutos|')/i;
const AMRAP_REGEX = /\bamrap\s*(\d{1,2})\s*(?:min|minutos|')/i;
const HIIT_TIROS_REGEX = /(\d{1,2})\s*tiros?\s*(?:de\s*)?(\d{1,2}\s*(?:min|s|seg|m))/i;
const MAX_REPS_REGEX = /(\d{1,2})\s*[x×]\s*(m[aá]x\.?|falha|at[eé]\s+a\s+falha)/i;
const DISTANCE_SETS_REGEX = /(\d{1,3})\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(km|metros?|m\b)(?!\s*\/)/i;
function distanceMatch(line:string){const m=line.match(DISTANCE_SETS_REGEX);if(!m)return null;
 return m[3].toLowerCase()!=='m'||Number(m[2].replace(',','.'))>=20||/dist[aâ]ncia|corrida|nada[cç][aã]o|carry|carregada|tren[oó]|sled|remo/i.test(line)?m:null;
}
const TIME_SETS_REGEX = /(\d{1,2})\s*[x×]\s*(\d{1,3})\s*(?:"|''|(?:seg|min|s)\b)(?:\s*(?:\/\s*lado|cada\s+lado))?/i;
const VERBOSE_SETS_REGEX =
  /(\d{1,2})\s*s[eé]ries?\s*(?:de\s*)?(\d{1,3}(?:\s*[-–/a]\s*\d{1,3})?)(?:\s*reps?|\s*repeti[cç][oõ]es)?/i;
const SETS_REPS_REGEX =
  /(\d{1,2})\s*[x×]\s*(\d{1,3}(?:\s*[-–/a]\s*\d{1,3})?(?:\s*(?:s|seg|min|reps?))?)(?:\s*(?:\/\s*lado|cada\s+lado|cada\s+perna))?/i;
const CARDIO_DURATION_REGEX = /\b(\d{1,2})\s*(?:min|minutos)\b/i;

const REST_REGEX =
  /(?:desc(?:anso)?\.?|int(?:ervalo)?\.?|pausa|rest)?\s*(?:de\s*|:?\s*)?(?:\b(\d)\s*(?:min(?:utos?)?\b|['’]|m(?=\s|\d|$))\s*(\d{1,2})?\s*(?:segundos\b|seg\b|s\b|"|'')?|\b(\d{2,3})\s*(?:segundos\b|seg\b|s\b|"|''))/i;

const WEIGHT_REGEX = /(\d+(?:[.,]\d+)?)\s*kg\b/i;
const SPEED_REGEX = /(\d+(?:\s*(?:ou|a|-)\s*\d+)?\s*km\/h)/i;
const INCLINE_REGEX = /(inclina[cç][aã]o\s*\d+(?:[.,]\d+)?%?|\d+\s*%\s*(?:de\s*)?inclina[cç][aã]o)/i;

interface ParsedPrescription {
  sets: number;
  reps: string;
  setLabels?: string[];
  prescriptionLabel?: string;
  hideWeightInput?: boolean;
  matched: boolean;
}

function parsePrescription(line: string): ParsedPrescription {
  // 1. Compound warmup: 1x15 + 1x12 or 1x20 + 1x15 + 1x10
  const warmMatch = line.match(WARMUP_COMPOUND_REGEX);
  if (warmMatch) {
    const stages: Array<[number, string]> = [
      [parseInt(warmMatch[1], 10), warmMatch[2]],
      [parseInt(warmMatch[3], 10), warmMatch[4]],
    ];
    if (warmMatch[5] && warmMatch[6]) {
      stages.push([parseInt(warmMatch[5], 10), warmMatch[6]]);
    }
    const labels = stages.flatMap(([cnt, r]) => Array.from({ length: cnt }, () => r));
    return {
      sets: labels.length,
      reps: stages.map(([, r]) => r).join(' + '),
      setLabels: labels,
      prescriptionLabel: stages.map(([cnt, r]) => `${cnt}x${r}`).join(' + '),
      matched: true,
    };
  }

  // 2. Cluster sets: 3x(5+5+5), 4x(3+3+3), etc.
  const clusterMatch = line.match(CLUSTER_REGEX);
  if (clusterMatch) {
    const sets = Math.min(30, Math.max(1, parseInt(clusterMatch[1], 10)));
    const block = clusterMatch[2];
    return {
      sets,
      reps: `(${block})`,
      setLabels: Array.from({ length: sets }, () => block),
      prescriptionLabel: `${sets}x (${block})`,
      matched: true,
    };
  }

  // 3. Pyramid: 3x12-10-8, 4x15-12-10-8, 4x8-10-12-15, etc.
  const pyrMatch = line.match(PYRAMID_REGEX);
  if (pyrMatch) {
    const seq = pyrMatch[2].split('-');
    return {
      sets: seq.length,
      reps: pyrMatch[2],
      setLabels: seq,
      prescriptionLabel: `${seq.length}x ${pyrMatch[2]}`,
      matched: true,
    };
  }

  // 4. Tabata: 20s - 8x or Tabata 8x20s
  const tabataMatch = line.match(TABATA_REGEX);
  if (tabataMatch) {
    const secs = tabataMatch[1] ?? tabataMatch[4] ?? '20';
    const rounds = Math.min(30, Math.max(1, parseInt(tabataMatch[2] ?? tabataMatch[3] ?? '8', 10)));
    return {
      sets: rounds,
      reps: `${secs}s`,
      setLabels: Array.from({ length: rounds }, (_, i) => `R${i + 1}`),
      prescriptionLabel: `${secs}s · ${rounds}x (Tabata)`,
      hideWeightInput: true,
      matched: true,
    };
  }

  // 5. EMOM / AMRAP
  const emomMatch = line.match(EMOM_REGEX);
  if (emomMatch) {
    const mins = Math.min(30, Math.max(1, parseInt(emomMatch[1], 10)));
    const taskReps=line.match(/\b(\d{1,3})\s*(?:reps?\b|repeti[cç][oõ]es\b)/i)?.[1];
    return {
      sets: mins,
      reps: taskReps ?? `${emomMatch[1]} min`,
      setLabels: Array.from({ length: mins }, (_, i) => taskReps??`M${i + 1}`),
      prescriptionLabel: `EMOM ${emomMatch[1]} min`,
      hideWeightInput: true,
      matched: true,
    };
  }

  const amrapMatch = line.match(AMRAP_REGEX);
  if (amrapMatch) {
    return {
      sets: 1,
      reps: `${amrapMatch[1]} min`,
      setLabels: [`${amrapMatch[1]}m`],
      prescriptionLabel: `AMRAP ${amrapMatch[1]} min`,
      hideWeightInput: true,
      matched: true,
    };
  }

  // 6. HIIT: 4 tiros de 1min, 8 tiros de 30s
  const hiitMatch = line.match(HIIT_TIROS_REGEX);
  if (hiitMatch) {
    const tiros = Math.min(30, Math.max(1, parseInt(hiitMatch[1], 10)));
    const dur = hiitMatch[2].replace(/\s+/g, ' ');
    return {
      sets: tiros,
      reps: dur,
      setLabels: Array.from({ length: tiros }, (_, i) => `T${i + 1}`),
      prescriptionLabel: `${tiros} tiros de ${dur}`,
      hideWeightInput: true,
      matched: true,
    };
  }

  // 7. Max reps: 3x máx. / 4x até a falha
  const maxMatch = line.match(MAX_REPS_REGEX);
  if (maxMatch) {
    const sets = Math.min(30, Math.max(1, parseInt(maxMatch[1], 10)));
    return {
      sets,
      reps: 'máx.',
      setLabels: Array.from({ length: sets }, () => 'Máx'),
      prescriptionLabel: `${sets}x máx.`,
      matched: true,
    };
  }

  const distance=distanceMatch(line);
  if(distance){const count=Math.min(30,Math.max(1,Number(distance[1]))),unit=distance[3].toLowerCase()==='km'?'km':'m';
   return {sets:count,reps:distance[2]+' '+unit,prescriptionLabel:count+'× '+distance[2]+' '+unit,matched:true};
  }
  // 8. Timed sets: 2x30", 4x25", 3x45s, 3x40s/lado
  const timeMatch = line.match(TIME_SETS_REGEX);
  if (timeMatch) {
    const sets = Math.min(30, Math.max(1, parseInt(timeMatch[1], 10)));
    const amount = timeMatch[2];
    const isMin = /min/i.test(timeMatch[0]);
    const perSide = /lado/i.test(timeMatch[0]);
    const label = isMin ? `${amount}m` : `${amount}s`;
    return {
      sets,
      reps: isMin
        ? `${amount} min${perSide ? '/lado' : ''}`
        : `${amount}"${perSide ? '/lado' : ''}`,
      setLabels: Array.from({ length: sets }, () => label),
      prescriptionLabel: `${sets}x${label}${perSide ? '/lado' : ''}`,
      hideWeightInput: true,
      matched: true,
    };
  }

  // 9. Verbose Portuguese sets: "3 séries de 12", "4 series de 8-10"
  const verboseMatch = line.match(VERBOSE_SETS_REGEX);
  if (verboseMatch) {
    const sets = Math.min(30, Math.max(1, parseInt(verboseMatch[1], 10)));
    const reps = verboseMatch[2].replace(/\s+/g, '');
    return { sets, reps, matched: true };
  }

  // 10. Standard sets × reps (up to 10 sets for GVT 10x10)
  const stdMatch = line.match(SETS_REPS_REGEX);
  if (stdMatch) {
    const sets = Math.min(30, Math.max(1, parseInt(stdMatch[1], 10)));
    const reps = stdMatch[2].replace(/\s+/g, '');
    return {
      sets,
      reps,
      matched: true,
    };
  }

  // 11. Standalone cardio duration (e.g. "Bike ergométrica 30 min", "Escada 15 min")
  const cardioKeyword =
    /esteira|corrida|caminhada|bike|bicicleta|spinning|el[ií]ptico|transport|escada|stairmaster|corda|ergom[eé]trica|aer[oó]b/i;
  const durMatch = line.match(CARDIO_DURATION_REGEX);
  if (durMatch && cardioKeyword.test(line)) {
    const mins = durMatch[1];
    return {
      sets: 1,
      reps: `${mins} min`,
      setLabels: [`${mins}m`],
      prescriptionLabel: `${mins} min contínuos`,
      hideWeightInput: true,
      matched: true,
    };
  }

  return { sets: 3, reps: '10–12', matched: false };
}

function parseRestSeconds(line: string): { seconds: number; customLabel?: string; missing?:boolean } {
  // General Cluster dual rest: e.g. 10" entre reps e 3', 15s entre blocos e 2 min
  const clusterDual = line.match(
    /(\d{1,2})\s*(?:"|seg\b|s\b)\s*entre\s*(?:reps|blocos|mini(?:-?blocos)?)\s*(?:e|\/)\s*(\d)\s*(?:min(?:utos?)?\b|'|m\b)/i
  );
  if (clusterDual) {
    const micro = clusterDual[1];
    const mins = parseInt(clusterDual[2], 10);
    return {
      seconds: Math.min(36000, Math.max(0, mins * 60)),
      customLabel: `${micro}" entre blocos e ${mins} min`,
    };
  }

  const twoSides = line.match(
    /(?:(\d)\s*(?:min(?:utos?)?\b|'|m\b)|(\d{2,3})\s*(?:"|seg\b|s\b))\s*ap[oó]s\s*(?:completar\s*)?(?:os\s*)?2\s*lados/i
  );
  if (twoSides) {
    const secs = twoSides[1] ? parseInt(twoSides[1], 10) * 60 : parseInt(twoSides[2], 10);
    return {
      seconds: Math.min(36000, Math.max(0, secs)),
      customLabel: `${twoSides[1] ? `${twoSides[1]} min` : `${secs}s`} após 2 lados`,
    };
  }

  const hiitRest = line.match(
    /(?:(\d)\s*(?:min(?:utos?)?\b|'|m\b)|(\d{2,3})\s*(?:"|seg\b|s\b))\s*(?:entre\s*(?:os\s*)?tiros|caminhando|trotando|leve)/i
  );
  if (hiitRest) {
    const secs = hiitRest[1] ? parseInt(hiitRest[1], 10) * 60 : parseInt(hiitRest[2], 10);
    return {
      seconds: Math.min(36000, Math.max(0, secs)),
      customLabel: `${hiitRest[1] ? `${hiitRest[1]} min` : `${secs}s`} entre tiros`,
    };
  }

  const explicit=line.match(/(?:\bdesc(?:anso)?\b|\bpausa\b|\bintervalo\b)\s*(?:de\s*|:\s*)?(\d{1,3}\s*(?:min(?:utos?)?|seg(?:undos?)?|s\b|"|')(?:\s*\d{1,2}\s*(?:seg(?:undos?)?|s\b|"))?)/i);
  if(explicit){const seconds=parseSeconds(explicit[1]);if(seconds!==undefined)return {seconds};if(/^0/.test(explicit[1]))return {seconds:0};}
  if(/\bsem\s+(?:descanso|pausa)\b/i.test(line))return {seconds:0};
  // Remove the prescription part first so "20s - 8x" or "30 min" doesn't get confused with rest
  const stripped = line
    .replace(WARMUP_COMPOUND_REGEX, ' ')
    .replace(CLUSTER_REGEX, ' ')
    .replace(PYRAMID_REGEX, ' ')
    .replace(TABATA_REGEX, ' ')
    .replace(EMOM_REGEX, ' ')
    .replace(AMRAP_REGEX, ' ')
    .replace(HIIT_TIROS_REGEX, ' ')
    .replace(distanceMatch(line)?.[0]??'\u0000', ' ')
    .replace(TIME_SETS_REGEX, ' ')
    .replace(VERBOSE_SETS_REGEX, ' ')
    .replace(SETS_REPS_REGEX, ' ')
    .replace(CARDIO_DURATION_REGEX, (m, mins) => {
      // Keep short rest durations like "2 min" or "3 min", strip long cardio durations like "25 min"
      return parseInt(mins, 10) >= 6 ? ' ' : m;
    });

  const match = stripped.match(REST_REGEX);
  if (!match) return { seconds: 60, missing:true };
  if (match[1]) {
    const mins = parseInt(match[1], 10);
    const secs = match[2] ? parseInt(match[2], 10) : 0;
    const total = mins * 60 + secs;
    if (total >= 0 && total <= 36000) return { seconds: total };
  }
  if (match[3]) {
    const secs = parseInt(match[3], 10);
    if (secs >= 0 && secs <= 36000) return { seconds: secs };
  }
  return { seconds: 60 };
}

function extractTrainerNotes(line: string): string | undefined {
  const cues: string[] = [];

  // Capture parenthetical instructions (excluding pure rest like "(90s)" or "(Tabata)")
  const parens = Array.from(line.matchAll(/\(([^()]{3,60})\)/g));
  for (const m of parens) {
    const content = m[1].trim();
    if (/^\d+(?:\+\d+)+$/.test(content)) continue; // Cluster block
    if (/^(?:\d{2,3}\s*(?:s|seg|")|\d\s*(?:min|'))$/i.test(content)) continue; // Pure rest
    if (/^aquecimento$/i.test(content)) continue;
    cues.push(content);
  }

  // Capture explicit method/cue keywords if not already in parens
  const explicitPatterns = [
    /\bdrop[\s-]*set(?:\s+na\s+[uú]ltima)?/i,
    /\bbi[\s-]*set\b/i,
    /\bsuper[\s-]*set\b/i,
    /\btri[\s-]*set\b/i,
    /\brest[\s-]*pause\b/i,
    /\bfst[\s-]*7\b/i,
    /\bgvt\b/i,
    /\brpe\s*\d+(?:[.,]\d+)?/i,
    /\brir\s*\d+/i,
    /\bcad[eê]ncia\s*\d(?:-\d){3}|\bcad[eê]ncia\s*\d{4}\b|\btempo\s*\d(?:-\d){3}/i,
    /\bcada\s+(?:lado|perna)\b/i,
    /\bpico\s+de\s+contra[cç][aã]o\b/i,
    INCLINE_REGEX,
  ];

  const joinedLower = cues.join(' ').toLowerCase();
  for (const pat of explicitPatterns) {
    const m = line.match(pat);
    if (m && !joinedLower.includes(m[0].toLowerCase())) {
      cues.push(m[0].trim());
    }
  }

  if (cues.length === 0) return undefined;
  return Array.from(new Set(cues)).join(' · ');
}

function cleanExerciseName(line: string): string {
  return line
    .replace(/^\s*(?:\d+[.)-]?|\u2022|-|\*)\s+/, '')
    .replace(/^\s*(?:bi[\s-]*set|super[\s-]*set|tri[\s-]*set)\s*[:–—-]\s*/i, '')
    .replace(WARMUP_COMPOUND_REGEX, ' ')
    .replace(CLUSTER_REGEX, ' ')
    .replace(PYRAMID_REGEX, ' ')
    .replace(TABATA_REGEX, ' ')
    .replace(EMOM_REGEX, ' ')
    .replace(AMRAP_REGEX, ' ')
    .replace(HIIT_TIROS_REGEX, ' ')
    .replace(MAX_REPS_REGEX, ' ')
    .replace(distanceMatch(line)?.[0]??'\u0000', ' ')
    .replace(TIME_SETS_REGEX, ' ')
    .replace(VERBOSE_SETS_REGEX, ' ')
    .replace(SETS_REPS_REGEX, ' ')
    .replace(
      /\d{1,2}\s*(?:"|seg\b|s\b)\s*entre\s*(?:reps|blocos|mini(?:-?blocos)?)\s*(?:e|\/)\s*\d\s*(?:min(?:utos?)?\b|'|m\b)/gi,
      ' '
    )
    .replace(
      /(?:\d\s*(?:min(?:utos?)?\b|'|m\b)|\d{2,3}\s*(?:"|seg\b|s\b))\s*(?:entre\s*(?:os\s*)?tiros|caminhando|trotando|leve)/gi,
      ' '
    )
    .replace(
      /(?:\d\s*(?:min(?:utos?)?\b|'|m\b)|\d{2,3}\s*(?:"|seg\b|s\b))\s*ap[oó]s\s*(?:completar\s*)?(?:os\s*)?2\s*lados/gi,
      ' '
    )
    .replace(/\((?:[^()]{1,60})\)/g, (full, _g, _o) => {
      // Keep meaningful exercise qualifiers like (aquecimento) or (Tabata), strip method/rest parens
      if (/\((?:aquecimento|tabata|barra\s*w|smith|halteres?)\)/i.test(full)) {
        return full;
      }
      return ' ';
    })
    .replace(CARDIO_DURATION_REGEX, ' ')
    .replace(REST_REGEX, ' ')
    .replace(WEIGHT_REGEX, ' ')
    .replace(SPEED_REGEX, ' ')
    .replace(INCLINE_REGEX, ' ')
    .replace(
      /\b(?:drop[\s-]*set(?:\s+na\s+[uú]ltima)?|rest[\s-]*pause|bi[\s-]*set|super[\s-]*set|tri[\s-]*set|fst[\s-]*7|gvt|rpe\s*\d+(?:[.,]\d+)?|rir\s*\d+|cad[eê]ncia\s*\d(?:-\d){3}|cad[eê]ncia\s*\d{4}|tempo\s*\d(?:-\d){3}|leve\s+e\s+progres\.?|s[eé]ries?|reps?|repeti[cç][oõ]es|carga|descanso|desc\.?|intervalo|int\.?|cada\s+lado|cada\s+perna)\b/gi,
      ' '
    )
    .replace(/\s*\+\s*$/g, ' ')
    .replace(/[|•·–—:,+-]+$/g, ' ')
    .replace(/^[\s|•·–—:,+-]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatWeekdayCode(raw: string): string {
  const norm = normalizeText(raw);
  if (norm.startsWith('segunda')) return 'Segunda';
  if (norm.startsWith('terca')) return 'Terça';
  if (norm.startsWith('quarta')) return 'Quarta';
  if (norm.startsWith('quinta')) return 'Quinta';
  if (norm.startsWith('sexta')) return 'Sexta';
  if (norm.startsWith('sabado')) return 'Sábado';
  if (norm.startsWith('domingo')) return 'Domingo';
  return raw;
}

export interface ParseResult {
  plan: WorkoutPlan;
  totalExercises: number;
  matchedVisuals: number;
  warnings: string[];
}

export function parseWorkoutText(
  rawText: string,
  options?: { studentName?: string; source?: 'pdf' | 'text'; sourceFileName?: string }
): ParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const splits: WorkoutSplit[] = [];
  let currentSplit: WorkoutSplit | null = null;
  let currentPhase: ExercisePhase = 'workout';
  let totalExercises = 0;
  let matchedVisuals = 0;
  const warnings: string[] = [];
  let detectedStudent = options?.studentName || 'Ficha personalizada';
  let detectedGoal: string | undefined;
  let detectedCycle: string | undefined;

  const ensureSplit = () => {
    if (!currentSplit) {
      currentSplit = {
        id: 'treino-a',
        code: 'Treino A',
        title: 'Ficha importada',
        focus: 'Treino principal',
        exercises: [],
      };
      splits.push(currentSplit);
    }
    return currentSplit;
  };

  for (const line of lines) {
    if (line.length < 3) continue;
    if (line.startsWith('Conferir: ')) {
      warnings.push('Não foi possível interpretar esta linha da tabela: '+line.slice('Conferir: '.length,180)+'. Confira e ajuste na prévia antes de aplicar.');
      continue;
    }

    // Extract student metadata from ANY trainer header format
    const studentHeader = line.match(
      /^(?:ficha\s+de\s+treino\s*[-–:]|alun[oa]\s*:|nome\s*:|paciente\s*:|treino\s+de\s+)\s*(.+)$/i
    );
    if (studentHeader) {
      const cleanedStudent = studentHeader[1]
        .split(/\s*[|·]\s*/)[0]
        .replace(/\s+(?:objetivo|ciclo|validade|data|prof(?:essor)?|personal)\s*:.*/i, '')
        .trim();
      if (cleanedStudent.length >= 2) {
        detectedStudent = cleanedStudent;
      }
      // Also check if Objetivo/Ciclo is on the same line
      const sameLineGoal = line.match(
        /\bobjetivo\s*:\s*([^|·]+?)(?=\s+ciclo\s*:|\s+validade\s*:|\s+dura[cç][aã]o\s*:|\s+prof|\s*$)/i
      );
      const sameLineCycle = line.match(
        /\b(?:ciclo|dura[cç][aã]o|frequ[eê]ncia)\s*:\s*([^|·]+?)(?=\s+validade\s*:|\s+prof|\s*$)/i
      );
      if (sameLineGoal) detectedGoal = sameLineGoal[1].trim();
      if (sameLineCycle) detectedCycle = sameLineCycle[1].trim();
      continue;
    }

    const goalHeader = line.match(
      /\bobjetivo\s*:\s*([^|·]+?)(?=\s+ciclo\s*:|\s+validade\s*:|\s+dura[cç][aã]o\s*:|\s+prof|\s*$)/i
    );
    const cycleHeader = line.match(
      /\b(?:ciclo|dura[cç][aã]o|frequ[eê]ncia)\s*:\s*([^|·]+?)(?=\s+validade\s*:|\s+prof|\s*$)/i
    );
    if (goalHeader || cycleHeader) {
      if (goalHeader) detectedGoal = goalHeader[1].trim();
      if (cycleHeader) detectedCycle = cycleHeader[1].trim();
      if (/^(?:objetivo|ciclo|dura[cç][aã]o|frequ[eê]ncia)\s*:/i.test(line)) {
        continue;
      }
    }

    // Skip table header rows / noise
    if (
      /^(?:#\s+exerc[ií]cio|exerc[ií]cio\s+s[eé]ries|p[aá]gina\s*\d+|personal\s*:|professor\s*:|data\s*:|validade\s*:|observa[cç][oõ]es?:?|qualquer\s+d[uú]vida)/i.test(
        line
      )
    ) {
      continue;
    }

    // Detect Aquecimento / Treino dividers (including numbered PDF rows like "1 -- Aquecimento --")
    const strippedNum = line.replace(/^\d+\s+/, '').replace(/[-\s":•]+/g, ' ').trim();
    if (/^(?:aquecimento|mobilidade|prepara[cç][aã]o|ativa[cç][aã]o)$/i.test(strippedNum)) {
      currentPhase = 'warmup';
      continue;
    }
    if (/^(?:treino|parte\s+principal|treino\s+principal|bloco\s+principal)$/i.test(strippedNum)) {
      currentPhase = 'workout';
      continue;
    }

    // Split headers: TREINO A, FICHA B, DIA 1, SESSÃO 2
    const splitMatch = line.match(SPLIT_HEADER_REGEX);
    if (splitMatch && !parsePrescription(line).matched) {
      const codeChar = splitMatch[1].toUpperCase();
      const titleText = splitMatch[2]?.trim() || `Sessão ${codeChar}`;
      currentPhase = 'workout';
      currentSplit = {
        id: `treino-${codeChar.toLowerCase()}-${splits.length + 1}`,
        code: `Treino ${codeChar}`,
        title: titleText,
        focus: titleText,
        exercises: [],
      };
      splits.push(currentSplit);
      continue;
    }

    // Weekday split headers: SEGUNDA-FEIRA - Pernas, QUARTA - Costas
    const weekdayMatch = line.match(WEEKDAY_HEADER_REGEX);
    if (weekdayMatch && !parsePrescription(line).matched) {
      const code = formatWeekdayCode(weekdayMatch[1]);
      const titleText = weekdayMatch[2]?.trim() || code;
      currentPhase = 'workout';
      currentSplit = {
        id: `dia-${normalizeText(code)}-${splits.length + 1}`,
        code,
        title: titleText,
        focus: titleText,
        exercises: [],
      };
      splits.push(currentSplit);
      continue;
    }

    // Named split headers: UPPER A, LOWER 1, PUSH, PULL, LEGS, FULL BODY A
    const namedSplitMatch = line.match(NAMED_SPLIT_HEADER_REGEX);
    if (namedSplitMatch && !parsePrescription(line).matched && line.length <= 60) {
      const base = namedSplitMatch[1]
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const suffix = namedSplitMatch[2] ? ` ${namedSplitMatch[2].toUpperCase()}` : '';
      const code = `${base}${suffix}`;
      const titleText = namedSplitMatch[3]?.trim() || code;
      currentPhase = 'workout';
      currentSplit = {
        id: `split-${normalizeText(code).replace(/\s+/g, '-')}-${splits.length + 1}`,
        code,
        title: titleText,
        focus: titleText,
        exercises: [],
      };
      splits.push(currentSplit);
      continue;
    }

    // Text from table cells may include column separators. Keep split headers above intact.
    const exerciseLine=line.replace(/\|/g,' ').replace(/\s+/g,' ').trim();
    const presc = parsePrescription(exerciseLine);
    const cleanedName = cleanExerciseName(exerciseLine);
    const matchedTemplate = matchCatalogExercise(cleanedName);

    // Accept line as exercise if it has a prescription OR matches our verified catalog
    if ((presc.matched && cleanedName.length >= 3) || (matchedTemplate && cleanedName.length >= 4)) {
      const targetSplit = ensureSplit();
      if(!presc.matched)warnings.push(`Sem séries/repetições identificadas: ${cleanedName}. Valor provisório 3×10–12; confira a ficha original.`);
      const rest = parseRestSeconds(exerciseLine);
      const weightMatch = line.match(WEIGHT_REGEX);
      const speedMatch = line.match(SPEED_REGEX);
      const inclineMatch = line.match(INCLINE_REGEX);
      const isWarmLoad = /leve\s+e\s+progres/i.test(line);
      const extractedNotes = extractTrainerNotes(line);

      if (matchedTemplate) {
        matchedVisuals += 1;
      }

      const finalName = cleanedName.length >= 3 ? cleanedName : matchedTemplate?.name ?? line;
      const prescribedLoad = speedMatch
        ? speedMatch[1]
        : inclineMatch
        ? inclineMatch[1]
        : weightMatch
        ? weightMatch[1]+' kg'
        : isWarmLoad
        ? 'Leve e progressiva'
        : undefined;

      const explanations = detectExerciseExplanations({
        name: finalName,
        reps: presc.reps,
        prescriptionLabel: presc.prescriptionLabel,
        restLabel: rest.customLabel,
        prescribedLoad,
        notes: extractedNotes ?? line,
      });

      const plainSubtitle =
        explanations.length === 1
          ? `${explanations[0].term}: ${explanations[0].meaning.split('—')[0].split('.')[0].trim()}`
          : explanations.length > 1
          ? explanations.map((e) => e.term).slice(0, 3).join(' · ')
          : undefined;

      const isCardioOrMobility =
        !weightMatch && (presc.hideWeightInput ||
        /corrida|esteira|bike|bicicleta|el[ií]ptico|escada|pular\s+corda|burpee|polichinelo|escalador|mobilidade|along\.|prancha|pendurada|dead\s*bug/i.test(
          finalName
        ));

      const exercise: WorkoutExercise = {
        id: `${targetSplit.id}-ex-${targetSplit.exercises.length + 1}`,
        templateId: matchedTemplate?.id,
        phase: currentPhase,
        name: finalName,
        plainSubtitle,
        sets: presc.sets,
        reps: presc.reps,
        setLabels: presc.setLabels,
        prescriptionLabel: presc.prescriptionLabel,
        restSeconds: rest.seconds,
        restLabel: rest.customLabel,
        prescribedLoad,
        weightKg: '',
        hideWeightInput: isCardioOrMobility,
        notes: extractedNotes,
        explanations: explanations.length > 0 ? explanations : undefined,
        equipment: matchedTemplate?.equipment,
        primaryMuscles: matchedTemplate?.primaryMuscles,
        secondaryMuscles: matchedTemplate?.secondaryMuscles,
        imagePaths: matchedTemplate?.imagePaths,
        gifPath: matchedTemplate?.gifPath,
        steps: matchedTemplate?.steps,
        tip: matchedTemplate?.tip,
      };

      // Parse technique from the original line, never from a possibly cleaned name alone.
      exercise.trainingMethod=inferTrainingMethod({...exercise,notes:[exercise.notes,exerciseLine].filter(Boolean).join(' ')});
      const rule=getPrescription(exercise);
      const sourceCount=exerciseLine.match(/(?:^|\s)(\d{1,3})\s*(?:x|×|tiros?|s[eé]ries?)/i);
      if(sourceCount&&Number(sourceCount[1])>30)warnings.push(finalName+': mais de 30 séries/blocos; divida em exercícios e confira a ficha.');
      const prescription:NonNullable<WorkoutExercise['prescription']>={};
      if(rule.protocol){
        prescription.protocol=rule.protocol;
        if(rule.protocol!=='emom'&&rule.rows[0]?.workSeconds!==undefined)prescription.workSeconds=rule.rows[0].workSeconds;
        if(rule.protocol==='emom'){exercise.restSeconds=0;exercise.restLabel=undefined;}
        else if(rule.protocol==='amrap'&&rest.missing){exercise.restSeconds=0;exercise.restLabel=undefined;}
        else if(rest.missing){prescription.needsReview=true;warnings.push(finalName+': recuperação não identificada. Confirme o intervalo no editor antes de iniciar o cronômetro.');}
        else prescription.recoverySeconds=rest.seconds;
      }
      if(rule.microRestSeconds!==undefined)prescription.microRestSeconds=rule.microRestSeconds;
      if(rule.stageTargets.length)prescription.stageTargets=rule.stageTargets;
      if(rule.sideMode==='per-side')prescription.sideMode='per-side';
      const tempoMatch=exerciseLine.match(/(?:cad[eê]ncia|tempo)\s*(\d(?:-\d){3}|\d{4})/i);
      if(tempoMatch)prescription.tempo=tempoMatch[1];
      const distance=distanceMatch(exerciseLine);
      const explicit=measurementGoals(exerciseLine);
      if(distance){
       const id=distance[3].toLowerCase()==='km'?'distanceKm':'distanceM';
       prescription.endCondition={type:'metric',fieldId:id,value:distance[2],operator:'atLeast'};
       const base=defaultSelections(exercise).filter(f=>f.id!=='loadKg'||weightMatch!==null);
       prescription.fields=mergeSelections(base,explicit);
       if(weightMatch)prescription.fields=mergeSelections(prescription.fields,[{id:'loadKg',goal:{value:weightMatch[1]}}]);
       // A distance step is not a timed HIIT step; recovery may still be timed.
       prescription.needsReview=Boolean(rest.missing);
       if(rest.missing)warnings.push(finalName+': distância identificada, mas recuperação não informada. Confira a ficha.');
      }else if(explicit.length){
       const base=defaultSelections(exercise);
       prescription.fields=mergeSelections(base,explicit);
       if(weightMatch)prescription.fields=mergeSelections(prescription.fields,[{id:'loadKg',goal:{value:weightMatch[1]}}]);
      }
      prescription.sourceText=exerciseLine.slice(0,2000);
      if(Object.keys(prescription).length)exercise.prescription=prescription;
      targetSplit.exercises.push(exercise);
      totalExercises += 1;
    }
  }

  const nonEmptySplits = splits.filter((s) => s.exercises.length > 0);

  return {
    plan: {
      id: `imported-${Date.now()}`,
      studentName: detectedStudent,
      goal: detectedGoal,
      cycle: detectedCycle,
      planTitle: (options?.sourceFileName
        ? options.sourceFileName.replace(/\.pdf$/i, '')
        : 'Ficha personalizada').trim().slice(0, 180) || 'Ficha personalizada',
      source: options?.source ?? 'text',
      sourceFileName: options?.sourceFileName,
      updatedAt: new Date().toISOString().slice(0, 10),
      splits: nonEmptySplits,
    },
    totalExercises,
    matchedVisuals,
    warnings,
  };
}
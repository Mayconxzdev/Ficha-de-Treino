/** Weekly media-integrity audit against pinned public-domain and Creative Commons datasets.
 * No authentication, user data or database access. Never changes plans or photos.
 */
import { EXERCISE_CATALOG } from '../src/data/exerciseCatalog';
import {readFile} from 'node:fs/promises';
import { VERIFIED_ANATOMICAL_ANIMATIONS } from '../src/data/exerciseMedia';
import {
  EXTENDED_CATALOG_URL,
  PTBR_CATALOG_URL,
  WORKOUT_GUIDE_MANIFEST_URL,
} from '../src/data/catalogSources';

const [extRes, ptRes] = await Promise.all([
  fetch(EXTENDED_CATALOG_URL, { signal: AbortSignal.timeout(30000) }),
  fetch(PTBR_CATALOG_URL, { signal: AbortSignal.timeout(30000) }),
]);

if (!extRes.ok) throw new Error('Não foi possível carregar free-exercise-db');
if (!ptRes.ok) throw new Error('Não foi possível carregar exercicios-bd-ptbr');
if(!WORKOUT_GUIDE_MANIFEST_URL.startsWith('/demonstracoes/anatomical-v1/'))throw new Error('Manifest anatômico não está no espelho local fixado');

const extData: unknown = await extRes.json();
const ptData: unknown = await ptRes.json();
const wgData: unknown = JSON.parse(await readFile('public'+WORKOUT_GUIDE_MANIFEST_URL,'utf8'));

if (!Array.isArray(extData)) throw new Error('Formato inválido de free-exercise-db');
if (!Array.isArray(ptData) || ptData.length < 800) {
  throw new Error(`Catálogo PT-BR abaixo do esperado: ${Array.isArray(ptData) ? ptData.length : 'inválido'}`);
}

const sourceImages = new Set<string>();
for (const entry of extData) {
  if (typeof entry !== 'object' || entry === null) continue;
  const paths = (entry as { images?: unknown }).images;
  if (Array.isArray(paths)) {
    for (const path of paths) if (typeof path === 'string') sourceImages.add(path);
  }
}

const missingPhotos: string[] = [];
let totalPhotos = 0;
for (const exercise of EXERCISE_CATALOG) {
  if (!exercise.imagePaths) continue;
  for (const path of new Set(exercise.imagePaths)) {
    totalPhotos++;
    if (!sourceImages.has(path)) missingPhotos.push(`${exercise.id} → ${path}`);
  }
}

const wgRaw =
  (wgData as { exercises?: unknown }).exercises ?? wgData;
const wgList = Array.isArray(wgRaw)
  ? (wgRaw as Array<{ slug?: string; frames?: unknown[] }>)
  : Object.values(wgRaw as Record<string, { slug?: string; frames?: unknown[] }>);
const wgBySlug = new Map(wgList.filter((e) => e?.slug).map((e) => [e.slug!, e]));

const missingAnimations: string[] = [];
const animationEntries = Object.values(VERIFIED_ANATOMICAL_ANIMATIONS);
for (const asset of animationEntries) {
  const entry = wgBySlug.get(asset.slug);
  if (!entry || !Array.isArray(entry.frames) || entry.frames.length !== 3) {
    missingAnimations.push(`${asset.templateId} → ${asset.slug}`);
  }
}

console.log(
  `Fotos curadas verificadas: ${totalPhotos} (ausentes: ${missingPhotos.length}) | Animações anatômicas: ${animationEntries.length} (ausentes: ${missingAnimations.length}) | Traduções PT-BR: ${ptData.length}`
);

for (const item of missingPhotos.slice(0, 50)) console.warn(`MÍDIA NÃO ENCONTRADA: ${item}`);
for (const item of missingAnimations.slice(0, 50)) console.warn(`ANIMAÇÃO NÃO ENCONTRADA: ${item}`);

if (missingPhotos.length || missingAnimations.length) {
  throw new Error(
    `Falha de integridade: ${missingPhotos.length} fotos ausentes, ${missingAnimations.length} animações ausentes.`
  );
}

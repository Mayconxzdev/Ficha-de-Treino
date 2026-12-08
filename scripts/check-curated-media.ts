/** Weekly media-integrity audit against the one pinned public-domain dataset.
 * No authentication, user data or database access. Never changes plans or photos.
 */
import { EXERCISE_CATALOG } from '../src/data/exerciseCatalog';
import { EXTENDED_CATALOG_URL } from '../src/data/catalogSources';

const response = await fetch(EXTENDED_CATALOG_URL, {signal:AbortSignal.timeout(30000)});
if (!response.ok) throw new Error('Não foi possível carregar a fonte fixa de imagens');
const data: unknown = await response.json();
if (!Array.isArray(data)) throw new Error('Formato inválido da fonte externa');

const sourceImages = new Set<string>();
for (const entry of data) {
  if (typeof entry !== 'object' || entry === null) continue;
  const paths = (entry as {images?: unknown}).images;
  if (Array.isArray(paths)) for (const path of paths) if (typeof path === 'string') sourceImages.add(path);
}
const missing: string[] = [];
let total = 0;
for (const exercise of EXERCISE_CATALOG) {
  if (!exercise.imagePaths) continue;
  for (const path of new Set(exercise.imagePaths)) {
    total++;
    if (!sourceImages.has(path)) missing.push(`${exercise.id} → ${path}`);
  }
}
console.log(`Verificados ${total} caminhos usados pelo TreinoFicha; ausentes no manifesto externo: ${missing.length}`);
for (const item of missing.slice(0,50)) console.warn(`MÍDIA NÃO ENCONTRADA: ${item}`);
if (missing.length) throw new Error(`${missing.length} caminhos precisam de revisão (a URL da foto está vinculada ao free-exercise-db)`);

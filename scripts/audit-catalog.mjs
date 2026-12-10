// Reproducible inventory of all 1,323 exercise entries (§12 & §22).
// No network requests, no rights or biomechanical approvals fabricated.
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
const read = async (name) => JSON.parse(await readFile(new URL('../src/data/generated/' + name, import.meta.url), 'utf8'));
const [catalog, names, pairs, optimized, illustrated, stills] = await Promise.all([
  'gymGifCatalog.json',
  'gymNamesPt.json',
  'reviewedPhotoPairs.json',
  'optimizedAnimations.json',
  'stageIllustrations.json',
  'stageStills.json',
].map(read));

const ids = new Set(catalog.map((x) => x.id));
if (ids.size !== catalog.length) throw Error('Duplicate exercise IDs');
for (const id of [...Object.keys(pairs), ...optimized]) {
  if (!ids.has(id)) throw Error('Orphan mapping: ' + id);
}
const exists = async (relative) => {
  try {
    return (await stat(new URL('../public/' + relative, import.meta.url))).size > 0;
  } catch {
    return false;
  }
};

const ptCounts = new Map();
for (const r of catalog) {
  const pt = (names[r.id] ?? '').trim().toLowerCase();
  if (pt) ptCounts.set(pt, (ptCounts.get(pt) ?? 0) + 1);
}

const optimizedSet = new Set(optimized);
const illustratedSet = new Set(illustrated);
const stillSet = new Set(stills);
if (illustratedSet.size !== illustrated.length) throw Error('Duplicate illustrated stage IDs');
for (const id of illustratedSet) if (!ids.has(id)) throw Error('Unknown illustrated stage ID: '+id);
const rows = [];
for (const r of catalog) {
  const photos = [...new Set(pairs[r.id] ?? r.f ?? [])];
  const photoPathsValid = photos.every((p) => typeof p === 'string' && /^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i.test(p) && !p.includes('..'));
  const sameDirectory = new Set(photos.map((p) => p.slice(0, p.lastIndexOf('/')))).size === 1;
  const posterRel = 'demonstracoes/gif-v1/' + r.id + '.webp';
  const poster = await exists(posterRel);
  const animRel = 'demonstracoes/animation-v1/' + r.id + '.webp';
  const stillRel = 'demonstracoes/animation-v1/' + r.id + '-still.webp';
  const optimizedPresent = optimizedSet.has(r.id) && (await exists(animRel)) && (await exists(stillRel));
  const illustratedRel = 'demonstracoes/stages-v1/' + r.id;
  const illustratedPresent = illustratedSet.has(r.id) && (await exists(illustratedRel + '-0.webp')) && (await exists(illustratedRel + '-1.webp'));
  const singleStillPresent=stillSet.has(r.id)&&await exists(illustratedRel+'-still.webp');
  const pairCandidate = photos.length >= 2 && photoPathsValid && sameDirectory;
  if (illustratedSet.has(r.id) && pairCandidate) throw Error('Photographic identity overwritten by illustration: '+r.id);
  const ptName = names[r.id] ?? null;

  rows.push({
    id: r.id,
    englishName: r.n,
    namePt: ptName,
    duplicatePtName: Boolean(ptName && (ptCounts.get(ptName.trim().toLowerCase()) ?? 0) > 1),
    equipment: r.e,
    category: r.c,
    formats: [
      ...(optimizedPresent ? ['webp-local'] : []),
      ...(poster ? ['webp-poster-local'] : []),
      ...(illustratedPresent ? ['webp-two-illustrated-stages-local'] : []),
      ...(singleStillPresent ? ['webp-single-position-local'] : []),
      ...(photos.length >= 2 ? ['jpg-remote-pair'] : []),
      'gif-cdn-legacy-reference',
    ],
    sourceUrls: {
      gifCdn: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/' + r.id + '.gif',
      photoUrls: photos.map((p) => 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/' + p),
    },
    localFiles: [
      ...(poster ? ['/demonstracoes/gif-v1/' + r.id + '.webp'] : []),
      ...(optimizedPresent ? ['/demonstracoes/animation-v1/' + r.id + '.webp', '/demonstracoes/animation-v1/' + r.id + '-still.webp'] : []),
      ...(illustratedPresent ? ['/demonstracoes/stages-v1/'+r.id+'-0.webp', '/demonstracoes/stages-v1/'+r.id+'-1.webp'] : []),
      ...(singleStillPresent ? ['/demonstracoes/stages-v1/'+r.id+'-still.webp'] : []),
    ],
    offlineCapable: poster || optimizedPresent,
    photoPaths: photos,
    photoPair: photos.length >= 2 && photoPathsValid && sameDirectory,
    illustratedStagePair: illustratedPresent,
    singleIllustratedStill:singleStillPresent,
    illustrationMethod: illustratedPresent ? 'different-GIF-frames-not-real-photos' : null,
    photoPathIssue: photos.length > 0 && (!photoPathsValid || !sameDirectory),
    poster,
    optimizedPresent,
    fallbackBehavior: pairCandidate ? 'photos-and-instructions' : illustratedPresent ? 'local-illustrated-positions-and-instructions' : poster ? 'local-poster-and-instructions' : 'instructions-only-verified',
    rights: 'unverified-in-this-inventory',
    movementReview: 'unverified-in-this-inventory',
  });
}

const report = {
  total: rows.length,
  pairs: rows.filter((r) => r.photoPair).length,
  withoutPairs: rows.filter((r) => !r.photoPair).length,
  illustratedStagePairs: rows.filter((r) => r.illustratedStagePair).length,
  withoutAnyTwoPositionMedia: rows.filter((r) => !r.photoPair && !r.illustratedStagePair).length,
  singleIllustratedStills:rows.filter((r)=>r.singleIllustratedStill).length,
  withoutAnyVisual:rows.filter((r)=>!r.photoPair&&!r.illustratedStagePair&&!r.singleIllustratedStill&&!r.poster).length,
  missingSingleFiles:stills.length-rows.filter((r)=>r.singleIllustratedStill).length,
  missingIllustratedStageFiles: illustrated.length - rows.filter((r) => r.illustratedStagePair).length,
  withEitherTwoPositionType: rows.filter((r) => r.photoPair || r.illustratedStagePair).length,
  pathIssues: rows.filter((r) => r.photoPathIssue).length,
  posters: rows.filter((r) => r.poster).length,
  optimized: rows.filter((r) => r.optimizedPresent).length,
  offlineCapable: rows.filter((r) => r.offlineCapable).length,
  ptLabels: rows.filter((r) => r.namePt).length,
  duplicatePtNames: rows.filter((r) => r.duplicatePtName).length,
  rightsApprovedByInventory: 0,
  notes: 'Same directory is a structural check, not proof of same person or permission. Zero approvals by this script does not imply all sources are unlicensed.',
};

await mkdir(new URL('../artifacts/', import.meta.url), { recursive: true });
await writeFile(new URL('../artifacts/catalog-audit.json', import.meta.url), JSON.stringify({ summary: report, rows }, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
if (report.pathIssues || report.posters !== report.total || report.optimized !== optimizedSet.size || report.missingIllustratedStageFiles || report.missingSingleFiles) process.exitCode = 1;

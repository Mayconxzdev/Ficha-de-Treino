import { mediaUrl } from './mediaBase';

/** Free and public-domain / Creative Commons image and data sources, pinned to reviewed commits.
 * Change versions only after catalog QA (never implicitly follow main).
 */
export const FREE_EXERCISE_DB_REVISION = '1932bd844ae839ec2d9bcdc95be43f49636ee0d4';
const BASE = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${FREE_EXERCISE_DB_REVISION}`;
export const FREE_EXERCISE_DB_BASE = `${BASE}/exercises/`;
export const EXTENDED_CATALOG_URL = `${BASE}/dist/exercises.json`;

/** Brazilian Portuguese translations (CC0-1.0) paired 1:1 with free-exercise-db IDs. */
export const PTBR_CATALOG_REVISION = '6bb9118e46cf8d0ee98b42e0285bae5036d04a19';
export const PTBR_CATALOG_URL = `https://cdn.jsdelivr.net/gh/gugeldev/exercicios-bd-ptbr@${PTBR_CATALOG_REVISION}/exercises/exercises-ptbr-minimal.json`;

/** Rights-cleared anatomical SVG exercise sequences (MIT code / CC BY-SA 4.0 Everkinetic + Bryl Lim). */
export const WORKOUT_GUIDE_REVISION = 'aac599224bb9780305239607ef98540b7e0ce389';
export const WORKOUT_GUIDE_SOURCE_BASE = `https://cdn.jsdelivr.net/gh/bryllim/workout-guide@${WORKOUT_GUIDE_REVISION}/packages/workout-guide/`;
// All 302 exact, attributed SVG demonstrations are pinned and mirrored locally (or on R2 via VITE_MEDIA_BASE_URL).
export const WORKOUT_GUIDE_BASE = mediaUrl('/demonstracoes/anatomical-v1/');
export const WORKOUT_GUIDE_MANIFEST_URL = `${WORKOUT_GUIDE_BASE}manifest.json`;

/** Free and public-domain image/data source, pinned to one reviewed commit.
 * Change the version only after catalog QA (never implicitly follow main).
 */
export const FREE_EXERCISE_DB_REVISION = '1932bd844ae839ec2d9bcdc95be43f49636ee0d4';
const BASE = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${FREE_EXERCISE_DB_REVISION}`;
export const FREE_EXERCISE_DB_BASE = `${BASE}/exercises/`;
export const EXTENDED_CATALOG_URL = `${BASE}/dist/exercises.json`;

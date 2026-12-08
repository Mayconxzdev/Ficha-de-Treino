#!/usr/bin/env node
/** Weekly upstream check. Does not modify the catalog or any user data. */
const url = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const response = await fetch(url, {
  headers: { 'Accept': 'application/json' },
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error(`Fonte indisponível (HTTP ${response.status})`);
const data = await response.json();
if (!Array.isArray(data) || data.length < 700) throw new Error('Fonte mudou de formato ou perdeu cobertura');
const ids = new Set();
let validPhotos = 0;
let knownEquipment = 0;
const equipment = new Set(['barbell','dumbbell','machine','cable','body only','kettlebells','bands','medicine ball','exercise ball','other','e-z curl bar','foam roll']);
for (const item of data) {
  if (typeof item.id !== 'string' || !/^[a-z0-9_-]{2,110}$/i.test(item.id)) throw new Error('ID externo inválido');
  if (ids.has(item.id)) throw new Error(`ID externo duplicado: ${item.id}`);
  ids.add(item.id);
  if (typeof item.name !== 'string' || !item.name.trim()) throw new Error(`Sem nome: ${item.id}`);
  if (equipment.has((item.equipment || '').toLowerCase())) knownEquipment++;
  if (Array.isArray(item.images) && item.images.length >= 1 && item.images.every(p => typeof p === 'string' && /^[\w./-]+\.(jpg|jpeg|png)$/i.test(p) && !p.includes('..'))) validPhotos++;
}
if (validPhotos < 700) throw new Error(`Menos de 700 entradas com mídia válida: ${validPhotos}`);
const summary = `free-exercise-db: ${data.length} registros, ${knownEquipment} equipamentos conhecidos, ${validPhotos} imagens válidas. Nenhuma ficha foi alterada.`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) {
  const fs = await import('node:fs/promises');
  await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `### TreinoFicha · Integridade da fonte externa\n\n${summary}\n`);
}

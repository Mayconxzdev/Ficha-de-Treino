// Stable media cache, shared by app and service worker. No account content.
import {gymGifUrl,gymGifPosterUrl,loadGymGifCatalog} from './gymGifCatalog';
import {getExerciseImageUrls,resolveCatalogVisual} from './exerciseCatalog';
import {loadExtendedCatalog} from './extendedCatalog';
import type {WorkoutExercise} from '../types/workout';
import optimized from './generated/optimizedAnimations.json';
const optimizedSet=new Set<string>(optimized);
const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const second:Readonly<Record<string,string>>={'triceps-testa-w':'ez-bar-skullcrusher','triceps-testa':'ez-bar-skullcrusher','desenvolvimento-militar':'military-press','elevacao-pelvica':'barbell-hip-thrust'};
export const SECONDARY_SOURCE='https://github.com/namnq/workout-free-videos/tree/v2.0.0';
export function optimizedAnimation(gif:string|null|undefined){
 if(!gif?.startsWith(base))return null;
 const id=gif.slice(base.length,-4);
 return gif.endsWith('.gif')&&optimizedSet.has(id)?{url:'/demonstracoes/animation-v1/'+id+'.webp',still:'/demonstracoes/animation-v1/'+id+'-still.webp'}:null;
}
export function resolveDemonstration(ex:Pick<WorkoutExercise,'name'>&Partial<WorkoutExercise>){
 const match=resolveCatalogVisual(ex),gif=gymGifUrl(match,ex.equipment);
 const slug=match&&!gif?second[match.id]:undefined;
 const video=slug?'/demonstracoes/secondary-v2/'+slug+'.mp4':null;
 const photos=getExerciseImageUrls(match?.imagePaths)??[];
 const local=optimizedAnimation(gif);
 return {match,gif,local,video,photos,poster:gymGifPosterUrl(gif),source:gif?'primary':video?'secondary':null};
}
export async function mediaUrlsForExercises(exercises:readonly WorkoutExercise[]):Promise<string[]>{
 await Promise.all([loadGymGifCatalog(),loadExtendedCatalog()]);
 const urls=new Set<string>();
 for(const ex of exercises){
  const m=resolveDemonstration(ex);
  if(m.local){urls.add(m.local.url);urls.add(m.local.still)}
  if(m.gif&&(!m.local||m.photos.length<2))urls.add(m.gif);
  if(m.video)urls.add(m.video);
  for(const p of m.photos)urls.add(p);
 }
 return [...urls];
}

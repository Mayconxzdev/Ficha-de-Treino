// Stable media cache, shared by app and service worker. No account content.
import {gymGifUrl,gymGifPosterUrl,loadGymGifCatalog,gymGifSourceId,cachedGymGifTemplate,GYM_GIF_PREFIX} from './gymGifCatalog';
import {getExerciseImageUrls,resolveCatalogVisual} from './exerciseCatalog';
import {loadExtendedCatalog} from './extendedCatalog';
import type {WorkoutExercise} from '../types/workout';
import {loadWorkoutGuideIndex,resolveExerciseAnimation} from './exerciseMedia';
import {WORKOUT_GUIDE_MANIFEST_URL} from './catalogSources';
import optimized from './generated/optimizedAnimations.json';
import {illustratedFramesForGif,illustratedStillForGif} from './illustratedStagePairs';
import {manualSchematicFrames} from './manualIllustrations';
import {mediaUrl} from './mediaBase';
const optimizedSet=new Set<string>(optimized);
const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/';
const second:Readonly<Record<string,string>>={'triceps-testa-w':'ez-bar-skullcrusher','triceps-testa':'ez-bar-skullcrusher','desenvolvimento-militar':'military-press','elevacao-pelvica':'barbell-hip-thrust'};
export const SECONDARY_SOURCE='https://github.com/namnq/workout-free-videos/tree/v2.0.0';
export function optimizedAnimation(gif:string|null|undefined){
 if(!gif?.startsWith(base))return null;
 const id=gif.slice(base.length,-4);
 return gif.endsWith('.gif')&&optimizedSet.has(id)?{url:mediaUrl('/demonstracoes/animation-v1/'+id+'.webp'),still:mediaUrl('/demonstracoes/animation-v1/'+id+'-still.webp')}:null;
}
export function resolveDemonstration(ex:Pick<WorkoutExercise,'name'>&Partial<WorkoutExercise>){
 const match=resolveCatalogVisual(ex),gif=gymGifUrl(match,ex.equipment);
 const slug=match&&!gif?second[match.id]:undefined;
 const video=slug?mediaUrl('/demonstracoes/secondary-v2/'+slug+'.mp4'):null;
 // A curated exercise may share a reviewed GIF identity but lack photos of its own.
 const sourceId=match&&gif?gymGifSourceId(match,ex.equipment):null;
 const sourceTemplate=sourceId?cachedGymGifTemplate(GYM_GIF_PREFIX+sourceId):undefined;
 const paired=sourceTemplate?.equipment===(ex.equipment??match?.equipment)?sourceTemplate?.imagePaths:undefined;
 const photos=getExerciseImageUrls(match?.imagePaths?.length?match.imagePaths:paired)??[];
 // Only the matched GIF ID supplies illustrated frames; never borrow another exercise.
 const illustrations=photos.length>=2?[]:illustratedFramesForGif(gif);
 const singleIllustration=photos.length>=2?null:illustratedStillForGif(gif);
 const manualFrames=photos.length>=2?[]:manualSchematicFrames(match?.id,ex.equipment??match?.equipment);
 const videoFrames=video?[video.replace(/\.mp4$/,'-0.jpg'),video.replace(/\.mp4$/,'-1.jpg')]:[];
 const local=optimizedAnimation(gif);
 return {match,gif,local,video,videoFrames,photos,illustrations,singleIllustration,manualFrames,poster:gymGifPosterUrl(gif),source:gif?'primary':video?'secondary':manualFrames.length?'manual':null};
}
export async function mediaUrlsForExercises(exercises:readonly WorkoutExercise[]):Promise<string[]>{
 await Promise.all([loadGymGifCatalog(),loadExtendedCatalog()]);
 const urls=new Set<string>();
 let guideIndex:Awaited<ReturnType<typeof loadWorkoutGuideIndex>>|undefined;
 for(const ex of exercises){
  const m=resolveDemonstration(ex);
  if(m.local){urls.add(m.local.url);urls.add(m.local.still)}
  if(m.gif&&(!m.local||m.photos.length<2))urls.add(m.gif);
  if(m.poster)urls.add(m.poster);
  if(m.video){urls.add(m.video);for(const frame of m.videoFrames)urls.add(frame);}
  if(!m.video)for(const p of m.photos)urls.add(p);
  for(const frame of m.illustrations)urls.add(frame);
  if(m.singleIllustration)urls.add(m.singleIllustration);
  for(const frame of m.manualFrames)urls.add(frame);
  if(!m.gif&&!m.video&&m.match&&!['pendurada-passiva','rosca-scott-barra-h','mobilidade-ombro-bastao'].includes(m.match.id)){
   let illustration=resolveExerciseAnimation(ex);
   if(!illustration&&(m.match.id.startsWith('open:')||m.match.id.startsWith('gymgif:'))){
    urls.add(WORKOUT_GUIDE_MANIFEST_URL);
    guideIndex??=await loadWorkoutGuideIndex();
    illustration=resolveExerciseAnimation(ex,guideIndex);
   }
   if(illustration)for(const frame of illustration.frameUrls)urls.add(frame);
  }
 }
 return [...urls];
}

import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ExerciseVisualStage} from '../components/ExerciseVisualStage';
import {EXERCISE_CATALOG} from '../data/exerciseCatalog';
import {loadGymGifCatalog} from '../data/gymGifCatalog';
import {loadExtendedCatalog} from '../data/extendedCatalog';
import {resolveDemonstration} from '../data/exerciseDemonstrations';
import {resolveExerciseAnimation} from '../data/exerciseMedia';
import type {ExerciseTemplate, WorkoutExercise} from '../types/workout';
import '../index.css';

type Row={kind:'curated'|'gym'|'open'; template:ExerciseTemplate;exercise:WorkoutExercise;hasPhotos:boolean;hasAnimation:boolean};
type Controller={total:number;rows:{kind:string;id:string;name:string;photos:boolean;animation:boolean}[];go:(index:number)=>void};
declare global{interface Window{__qaCatalog?:Controller;}}
function makeRows(kind:Row['kind'],templates:ExerciseTemplate[]):Row[]{
 return templates.map(template=>{
  const exercise:WorkoutExercise={id:template.id,templateId:template.id,name:template.name,equipment:template.equipment,sets:3,reps:'12',restSeconds:60};
  const demo=resolveDemonstration(exercise);
  const anatomical=resolveExerciseAnimation(exercise);
  const hasPhotos=Boolean(demo.photos.length||demo.illustrations.length||demo.singleIllustration||demo.manualFrames.length||demo.videoFrames.length||anatomical?.format==='svg-sequence');
  return {kind,template,exercise,hasPhotos,hasAnimation:Boolean(demo.gif||demo.video||anatomical)};
 });
}
function Harness(){
 const [rows,setRows]=useState<Row[]>([]);
 const [index,setIndex]=useState(0);
 const [error,setError]=useState('');
 useEffect(()=>{
  let mounted=true;
  void (async()=>{
   const gym=await loadGymGifCatalog();
   const open=(await loadExtendedCatalog()).filter(t=>t.id.startsWith('open:'));
   if(mounted)setRows([...makeRows('curated',EXERCISE_CATALOG),...makeRows('gym',gym),...makeRows('open',open)]);
  })().catch(err=>{if(mounted)setError(String(err))});
  return()=>{mounted=false};
 },[]);
 const row=rows[index];
 useEffect(()=>{
  if(rows.length){
   window.__qaCatalog={total:rows.length,
    rows:rows.map(r=>({id:r.template.id,name:r.template.name,kind:r.kind,photos:r.hasPhotos,animation:r.hasAnimation})),
    go:(next:number)=>{if(Number.isInteger(next)&&next>=0&&next<rows.length)setIndex(next);}
   };
  }
  return()=>{delete window.__qaCatalog;};
 },[rows]);
 return <div style={{maxWidth:610,margin:'2rem auto',padding:12}}>
  <h1>QA visual local · catálogo completo</h1>
  {error&&<p id="qa-error">{error}</p>}
  <p>{index+1} de {rows.length}: {row?.template.id}</p>
  {row&&<div id="qa-current" data-id={row.template.id} data-kind={row.kind}>
   <ExerciseVisualStage exercise={row.exercise}/>
  </div>}
 </div>
}
createRoot(document.getElementById('root')!).render(<Harness/>);

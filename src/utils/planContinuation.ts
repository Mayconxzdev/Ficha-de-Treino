import type {WorkoutPlan} from '../types/workout';
import type {WorkoutSession} from '../types/diary';
import {isRecoveredDraft} from './sessionStatus';

export type CycleComparison = {
  retained:number;
  newMovements:number;
  lastLoads:{name:string;loadKg:string;date:string}[];
};
/** Only exact catalog movement AND equipment can carry comparable historical context.
 * Loads here are observations; they must NEVER become prescribed weights automatically.
 */
export function compareTrainingCycles(previous:WorkoutPlan,newPlan:WorkoutPlan,sessions:WorkoutSession[]):CycleComparison {
 const oldKeys=new Set(previous.splits.flatMap(s=>s.exercises).filter(e=>e.templateId)
   .map(e=>e.templateId+'|'+(e.equipment??'')));
 const current=[...new Map(newPlan.splits.flatMap(s=>s.exercises)
   .filter(e=>e.templateId).map(e=>[e.templateId+'|'+(e.equipment??''),e])).values()];
 const retained=current.filter(e=>oldKeys.has(e.templateId+'|'+(e.equipment??''))).length;
 const lastLoads:{name:string;loadKg:string;date:string}[]=[];
 const recorded=[...sessions].filter(s=>!isRecoveredDraft(s)).sort((a,b)=>b.date.localeCompare(a.date)||b.finishedAt.localeCompare(a.finishedAt));
 for(const e of current){
  const matching=recorded.flatMap(s=>s.exercises.filter(x=>x.templateId===e.templateId&&x.equipment===e.equipment&&x.setsCompleted>0)
     .map(x=>({x,date:s.date})));
  const found=matching.find(({x})=>x.setEntries?.some(set=>set.completed&&Number(set.loadKg?.replace(',','.'))>0)||
    Number(x.weightKg?.replace(',','.'))>0);
  if(!found)continue;
  const measured=[...(found.x.setEntries??[])].reverse().find(set=>set.completed&&Number(set.loadKg?.replace(',','.'))>0)?.loadKg??found.x.weightKg;
  if(measured&&lastLoads.length<6)lastLoads.push({name:e.name,loadKg:measured,date:found.date});
 }
 return {retained,newMovements:current.length-retained,lastLoads};
}

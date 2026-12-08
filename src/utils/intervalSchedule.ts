import type {WorkoutExercise} from '../types/workout';
import {getPrescription} from './trainingPrescription';
export interface IntervalPhase{round:number;kind:'work'|'recovery';seconds:number;}
export function intervalSchedule(ex:WorkoutExercise):IntervalPhase[]{
 const p=getPrescription(ex);if(!p.canTimer)return [];
 return p.rows.flatMap((r,i)=>{
  const phases:IntervalPhase[]=[{round:i,kind:'work',seconds:r.endCondition.type==='time'?r.endCondition.seconds:r.workSeconds!}];
  if(r.recoverySeconds>0)phases.push({round:i,kind:'recovery',seconds:r.recoverySeconds});
  return phases;
 });
}
/** Elapsed wall-clock time, including when a background tab throttles ticks.
 * A timer does not prove that the athlete performed the exercise. */
export function intervalPosition(phases:IntervalPhase[],elapsed:number){
 let remaining=Math.max(0,Math.floor(elapsed));
 for(let i=0;i<phases.length;i++){if(remaining<phases[i].seconds)return {index:i,remaining:phases[i].seconds-remaining};remaining-=phases[i].seconds;}
 return {index:phases.length,remaining:0};
}

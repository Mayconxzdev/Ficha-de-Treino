import type { WorkoutSplit } from '../types/workout';
/** Return the first free alphabetical Treino label, not a numeric placeholder. */
export function nextSplitCode(splits: Pick<WorkoutSplit,'code'>[]):string {
  const used = new Set(splits.map(x=>x.code.trim().toUpperCase()));
  for (let index=0;index<702;index++) {
    let n=index+1, suffix='';
    while(n>0){ n-=1;suffix=String.fromCharCode(65+(n%26))+suffix;n=Math.floor(n/26); }
    const code=`Treino ${suffix}`;
    if(!used.has(code.toUpperCase()))return code;
  }
  return `Treino ${splits.length+1}`;
}
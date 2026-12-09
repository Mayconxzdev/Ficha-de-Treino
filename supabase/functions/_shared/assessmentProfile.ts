// Shared and bounded profile contract for both the guided editor and public assessments.
// Keep the legacy scalar fields for previously submitted assessments.
export type Goal = 'muscle' | 'strength' | 'fitness' | 'health';
export type FocusGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'glutes' | 'core' | 'calves';
export type EquipmentChoice = 'machine' | 'cable' | 'barbell' | 'dumbbells' | 'bodyweight';
export type Profile = {
 goal?: Goal; goals?: Goal[];
 experience?: 'new' | 'return' | 'regular';
 days?: number; minutes?: number;
 place?: 'gym' | 'dumbbells' | 'home';
 focus?: 'upper' | 'lower' | 'balanced'; focusGroups?: FocusGroup[];
 equipment?: EquipmentChoice[];
 cardio?: 'none' | 'light' | 'yes';
 adult?: 'yes' | 'no' | 'unknown';
 screening?: 'none' | 'review' | 'unknown';
};
export const choices = {
 goal:['muscle','strength','fitness','health'],
 goals:['muscle','strength','fitness','health'],
 experience:['new','return','regular'],
 place:['gym','dumbbells','home'],
 focus:['upper','lower','balanced'],
 focusGroups:['chest','back','shoulders','arms','legs','glutes','core','calves'],
 equipment:['machine','cable','barbell','dumbbells','bodyweight'],
 cardio:['none','light','yes'],
 adult:['yes','no','unknown'],
 screening:['none','review','unknown'],
} as const;
export const consentVersion='assessment-v1';
const includes=(values:readonly string[],value:unknown)=>typeof value==='string' && values.includes(value);
function boundedUnique(values:unknown,allowed:readonly string[],limit:number):values is string[]{
 return Array.isArray(values) && values.length<=limit && new Set(values).size===values.length && values.every(v=>includes(allowed,v));
}
export function parseProfile(input:unknown):Profile|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const data=input as Record<string,unknown>;
 if(Object.keys(data).length>12 || JSON.stringify(data).length>900)return null;
 for(const [k,v] of Object.entries(data)){
  if(v===undefined)continue;
  if(k==='days'){if(!Number.isInteger(v)||Number(v)<1||Number(v)>7)return null;continue;}
  if(k==='minutes'){if(!Number.isInteger(v)||Number(v)<15||Number(v)>240)return null;continue;}
  if(k==='goals'){if(!boundedUnique(v,choices.goals,2))return null;continue;}
  if(k==='focusGroups'){if(!boundedUnique(v,choices.focusGroups,3))return null;continue;}
  if(k==='equipment'){if(!boundedUnique(v,choices.equipment,5))return null;continue;}
  const options=choices[k as keyof typeof choices];
  if(!options || !includes(options,v))return null;
 }
 if(data.goal && Array.isArray(data.goals) && data.goals.length && data.goal!==data.goals[0])return null;
 return data as Profile;
}
export function canSubmitAssessment(p:Profile){return p.adult==='yes' && p.screening!==undefined && parseProfile(p)!==null;}
export function readAssessmentHash(hash:string):string|null{
 if(!hash.startsWith('#assessment='))return null;
 const token=new URLSearchParams(hash.slice(1)).get('assessment');
 return token && /^[a-f0-9]{64}$/.test(token)?token:null;
}

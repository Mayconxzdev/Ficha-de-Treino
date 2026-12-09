// Shared contract: browser and server accept the same bounded questionnaire values.
export type Profile={goal?:'muscle'|'strength'|'fitness'|'health';experience?:'new'|'return'|'regular';days?:number;minutes?:number;place?:'gym'|'dumbbells'|'home';focus?:'upper'|'lower'|'balanced';adult?:'yes'|'no'|'unknown';screening?:'none'|'review'|'unknown'};
export const choices={goal:['muscle','strength','fitness','health'],experience:['new','return','regular'],days:[1,2,3,4,5,6],minutes:[20,30,45,60],place:['gym','dumbbells','home'],focus:['upper','lower','balanced'],adult:['yes','no','unknown'],screening:['none','review','unknown']} as const;
export const consentVersion='assessment-v1';
export function parseProfile(input:unknown):Profile|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const entries=Object.entries(input);
 if(entries.some(([key,value])=>!Object.hasOwn(choices,key)||!(choices[key as keyof typeof choices] as readonly unknown[]).includes(value)))return null;
 return Object.fromEntries(entries) as Profile;
}
export function canSubmitAssessment(p:Profile){return p.adult==='yes'&&p.screening!==undefined;}
export function readAssessmentHash(hash:string):string|null{
 if(!hash.startsWith('#assessment='))return null;
 const token=new URLSearchParams(hash.slice(1)).get('assessment');
 return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
}

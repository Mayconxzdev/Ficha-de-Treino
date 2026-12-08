import type {FieldGoal,FieldSelection} from './metricDefinitions';
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const number='(\\d+(?:[.,]\\d+)?)';
const range=number+'(?:\\s*(?:[-–—]|a|ate)\\s*'+number+')?';
function goal(m:RegExpMatchArray):FieldGoal{
 const a=m[1].replace(',','.'),b=m[2]?.replace(',','.');
 return b!==undefined&&Number(b)>=Number(a)?{min:a,max:b}:{value:b!==undefined?a+'–'+b:a};
}
/** Conservative recognition of explicit units; never extrapolate from a technique name. */
export function measurementGoals(source:string):FieldSelection[]{
 const text=normalized(source),result:FieldSelection[]=[];
 const patterns:[string,RegExp][]=[
  ['speedKmh',new RegExp(range+'\\s*km\\s*/\\s*h\\b')],
  ['power',new RegExp(range+'\\s*(?:w|watts?)\\b')],
  ['heartRate',new RegExp(range+'\\s*bpm\\b')],
  ['heartRateZone',new RegExp('\\b(?:zona|z)\\s*'+range+'\\b')],
  ['incline',new RegExp('(?:inclinacao\\s*(?:de\\s*)?'+range+'\\s*%)')],
  ['cadence',new RegExp(range+'\\s*rpm\\b')],
  ['stepCadence',new RegExp(range+'\\s*passos\\s*/\\s*min\\b')],
  ['percentFTP',new RegExp(range+'\\s*%\\s*(?:do\\s*)?ftp\\b')],
  ['percent1RM',new RegExp(range+'\\s*%\\s*(?:de\\s*)?1rm\\b')],
  ['percentHRmax',new RegExp(range+'\\s*%\\s*(?:da\\s*)?(?:fc\\s*max(?:ima)?|hrmax)\\b')],
  ['rpe',new RegExp('\\brpe\\s*'+range+'\\b')],
  ['rir',new RegExp('\\brir\\s*'+range+'\\b')],
  ['floors',new RegExp(range+'\\s*andares\\b')],
  ['steps',new RegExp(range+'\\s*passos\\b(?!\\s*/)')],
  ['calories',new RegExp(range+'\\s*kcal\\b')],
  ['jumpHeight',new RegExp('(?:altura\\s*(?:do salto)?\\s*(?:de\\s*)?)'+range+'\\s*cm\\b')],
  ['strokes',new RegExp(range+'\\s*(?:bracadas|remadas)\\b')],
  ['resistanceLevel',new RegExp('\\b(?:nivel|resistencia)\\s*(?:de\\s*)?'+range+'\\b')],
 ];
 for(const [id,pattern] of patterns){const m=text.match(pattern);if(m)result.push({id,goal:goal(m),optional:true});}
 const pace=text.match(/\b(\d{1,2}:[0-5]\d)\s*min\s*\/\s*km\b/);
 if(pace){const [m,s]=pace[1].split(':').map(Number);result.push({id:'pace',goal:{value:String(Math.round((m+s/60)*1000)/1000)},optional:true});}
 const reverse=text.match(new RegExp(range+'\\s*%\\s*(?:de\\s*)?inclinacao'));
 if(reverse&&!result.some(f=>f.id==='incline'))result.push({id:'incline',goal:goal(reverse),optional:true});
 return result;
}
export function mergeSelections(base:FieldSelection[],additional:FieldSelection[]):FieldSelection[]{
 const fields=[...base];
 for(const f of additional){const i=fields.findIndex(v=>v.id===f.id);if(i<0)fields.push(f);else fields[i]={...fields[i],...f,optional:fields[i].optional??f.optional};}
 return fields;
}

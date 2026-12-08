/** A field is independent of the movement, method, and other fields. */
export type FieldKind='decimal'|'integer'|'text';
export type FieldGoal={value?:string;min?:string;max?:string;note?:string};
export interface FieldDefinition { id:string; label:string; unit:string; kind:FieldKind; direction?:'higher'|'lower'|'neutral'; aggregate?:'sum'|'max'|'min'|'none'; }
export interface FieldSelection { id:string; goal?:FieldGoal; optional?:boolean; }
const define=(id:string,label:string,unit:string,kind:FieldKind='decimal',direction:FieldDefinition['direction']='neutral',aggregate:FieldDefinition['aggregate']='none'):FieldDefinition=>({id,label,unit,kind,direction,aggregate});
export const BUILTIN_FIELDS:readonly FieldDefinition[]=[
 define('loadKg','Carga','kg','decimal','higher','max'),
 define('actualReps','Repetições','reps','integer','higher','sum'),
 define('durationSeconds','Tempo','s','integer','neutral','sum'),
 define('speedKmh','Velocidade','km/h','decimal','neutral','max'),
 define('distanceKm','Distância','km','decimal','neutral','sum'),
 define('actualRounds','Voltas','voltas','integer','higher','sum'),
 define('assistanceKg','Assistência','kg','decimal','lower','min'),
 define('distanceM','Distância','m','decimal','neutral','sum'),
 define('pace','Ritmo','min/km','decimal'),
 define('swimPace','Ritmo de natação','s/100 m','decimal'),
 define('heartRate','Frequência cardíaca','bpm','integer'),
 define('heartRateZone','Zona cardíaca','zona','integer'),
 define('power','Potência','W','decimal'),
 define('cadence','Cadência','rpm','decimal'),
 define('stepCadence','Cadência de passos','passos/min','integer'),
 define('incline','Inclinação','%','decimal'),
 define('elevation','Desnível','m','decimal','neutral','sum'),
 define('resistanceLevel','Nível de resistência','nível','decimal'),
 define('band','Faixa elástica','','text'),
 define('rpe','RPE','0–10','decimal'),
 define('rir','RIR','reps','integer'),
 define('percent1RM','Percentual de 1RM','%','decimal'),
 define('percentFTP','Percentual de FTP','%','decimal'),
 define('percentHRmax','Percentual da FC máxima','%','decimal'),
 define('calories','Energia indicada','kcal','decimal','neutral','sum'),
 define('steps','Passos','passos','integer','neutral','sum'),
 define('floors','Andares','andares','integer','neutral','sum'),
 define('strokes','Braçadas/remadas','movimentos','integer','neutral','sum'),
 define('strokeRate','Frequência de braçadas/remadas','mov/min','decimal'),
 define('jumpHeight','Altura do salto','cm','decimal','higher','max'),
 define('boxHeight','Altura da caixa','cm','decimal'),
 define('rangeOfMotion','Amplitude','°','decimal'),
 define('holds','Sustentações','vezes','integer','neutral','sum'),
 define('tempo','Cadência de execução','','text'),
 define('side','Lado','','text'),
 define('quality','Qualidade de execução','','text'),
 define('pain','Desconforto informado','0–10','decimal'),
 define('notes','Observação','','text')
];
const builtins=new Map(BUILTIN_FIELDS.map(f=>[f.id,f]));
export const MAX_FIELDS=20;
export function definition(id:string,custom:readonly FieldDefinition[]=[]):FieldDefinition|undefined{return builtins.get(id)??custom.find(f=>f.id===id);}
const boundedText=(x:unknown,n:number)=>typeof x==='string'&&x.length<=n;
export function validDefinition(x:unknown):x is FieldDefinition{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const f=x as FieldDefinition;
 return typeof f.id==='string'&&/^custom-[a-z0-9-]{1,70}$/.test(f.id)&&boundedText(f.label,60)&&Boolean(f.label.trim())&&boundedText(f.unit,24)&&['decimal','integer','text'].includes(f.kind)&&
 (f.direction===undefined||['higher','lower','neutral'].includes(f.direction))&&(f.aggregate===undefined||['sum','max','min','none'].includes(f.aggregate))&&
 (f.kind!=='text'||(!f.aggregate||f.aggregate==='none'));
}
export function validGoal(x:unknown):x is FieldGoal{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const g=x as FieldGoal;return [g.value,g.min,g.max,g.note].every(v=>v===undefined||boundedText(v,100));
}
export function validSelections(x:unknown,custom:readonly FieldDefinition[]=[]):x is FieldSelection[]{
 if(!Array.isArray(x)||x.length>MAX_FIELDS)return false;
 const seen=new Set<string>();
 return x.every(f=>f&&typeof f==='object'&&typeof f.id==='string'&&Boolean(definition(f.id,custom))&&!seen.has(f.id)&&!!seen.add(f.id)&&(f.goal===undefined||validGoal(f.goal))&&(f.optional===undefined||typeof f.optional==='boolean'));
}
export function validCustomDefinitions(x:unknown):x is FieldDefinition[]{
 return Array.isArray(x)&&x.length<=MAX_FIELDS&&x.every(validDefinition)&&new Set(x.map(f=>f.id)).size===x.length;
}
export function formatGoal(goal:FieldGoal|undefined,unit:string):string{
 if(!goal)return '';
 const low=goal.min?.trim(),high=goal.max?.trim();
 const target=goal.value?.trim()||(low&&high?low+'–'+high:low?'≥ '+low:high?'≤ '+high:'');
 return [target?target+(unit?' '+unit:''):'',goal.note?.trim()].filter(Boolean).join(' · ');
}
export function normalizeFieldValue(raw:string,f:FieldDefinition):string{
 if(f.kind==='text')return raw.slice(0,160);
 const s=raw.replace(',','.');
 if(s==='')return '';
 if(f.kind==='integer')return /^\d{0,7}$/.test(s)?s:'';
 return /^-?\d{0,7}(?:\.\d{0,4})?$/.test(s)?s:'';
}
export function fieldNumber(value:unknown):number|null{
 if(typeof value!=='string'||!value.trim()||!/^[-+]?\d+(?:[.,]\d+)?$/.test(value.trim()))return null;
 const n=Number(value.replace(',','.'));return Number.isFinite(n)?n:null;
}
export function goalStatus(value:string,goal:FieldGoal|undefined):'within'|'outside'|undefined{
 if(!goal)return;
 const n=fieldNumber(value);if(n===null)return;
 const low=fieldNumber(goal.min),high=fieldNumber(goal.max),exact=fieldNumber(goal.value);
 if(low!==null&&high!==null&&low>high)return;
 if(low!==null||high!==null)return (low===null||n>=low)&&(high===null||n<=high)?'within':'outside';
 if(exact!==null)return n===exact?'within':'outside';
}

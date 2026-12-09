import {validCondition,validStages,type EndCondition,type PrescribedStage} from './trainingStructure';
import type { WorkoutExercise, SetEntry, WorkoutSplit, ProgressMap } from '../types/workout';
import { inferTrainingMethod, setTarget, formatPreviousSet, previousCompletedSet } from './setTracking';
import {validSelections,validCustomDefinitions,definition,formatGoal,type FieldDefinition,type FieldSelection} from './metricDefinitions';
import type { LoggedExercise } from '../types/diary';

export type Metric = 'load-reps'|'reps'|'duration'|'duration-reps'|'cardio'|'load-duration'|'assisted-reps'|'duration-rounds'|'load-duration-reps';
export type Protocol = 'hiit'|'tabata'|'interval'|'emom'|'amrap';
export type SetKind = "work"|"warmup"|"failure"|"drop";
export interface PrescribedSet { fields?:FieldSelection[]; stages?:PrescribedStage[]; recordParent?:boolean; endCondition?:EndCondition; label?:string; kind?:SetKind; target?:string; load?:string; durationSeconds?:number; recoverySeconds?:number; }
export interface Prescription {
 fields?:FieldSelection[]; customFields?:FieldDefinition[]; methodName?:string; sourceText?:string;
 stages?:PrescribedStage[]; recordParent?:boolean; endCondition?:EndCondition; rowLabel?:string;
 metric?:Metric; protocol?:Protocol; workSeconds?:number; recoverySeconds?:number; includeFinalRecovery?:boolean;
 microRestSeconds?:number; targets?:PrescribedSet[]; sideMode?:"per-side"|"together"; needsReview?:boolean; tempo?:string; group?:string; stageTargets?:string[];
}
export type MetricField = 'loadKg'|'actualReps'|'durationSeconds'|'speedKmh'|'distanceKm'|'actualRounds';
export const METRIC_FIELDS:Record<MetricField,{label:string;placeholder:string;unit:string;decimal:boolean}> = {
 loadKg:{label:'Carga (kg)',placeholder:'kg',unit:'kg',decimal:true},
 actualReps:{label:'Reps feitas',placeholder:'reps',unit:'reps',decimal:false},
 durationSeconds:{label:'Tempo (s)',placeholder:'seg',unit:'s',decimal:false},
 speedKmh:{label:'Velocidade (km/h)',placeholder:'km/h',unit:'km/h',decimal:true},
 distanceKm:{label:'Distância (km)',placeholder:'km',unit:'km',decimal:true},
 actualRounds:{label:'Voltas feitas',placeholder:'voltas',unit:'voltas',decimal:false},
};
export const METRIC_LABELS:Record<Metric,string>={'load-reps':'Carga + repetições',reps:'Repetições sem carga',duration:'Duração', 'duration-reps':'Duração + repetições',cardio:'Cardio: duração, velocidade, distância','load-duration':'Carga + duração','assisted-reps':'Assistência + repetições','duration-rounds':'Duração + voltas','load-duration-reps':'Carga + duração + repetições'};
const fields:Record<Metric,MetricField[]>={'load-reps':['loadKg','actualReps'],reps:['actualReps'],duration:['durationSeconds'],'duration-reps':['durationSeconds','actualReps'],cardio:['durationSeconds','speedKmh','distanceKm'],'load-duration':['loadKg','durationSeconds'],'assisted-reps':['loadKg','actualReps'],'duration-rounds':['durationSeconds','actualRounds'],'load-duration-reps':['loadKg','durationSeconds','actualReps']};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const bounded=(v:unknown,min=0,max=36000):number|undefined=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max?v:undefined;
export function parseSeconds(raw:string):number|undefined{
 const s=normalize(raw).trim();
 const colon=s.match(/^(\d{1,3}):([0-5]\d)$/);if(colon)return bounded(Number(colon[1])*60+Number(colon[2]),1);
 const combined=s.match(/^(\d{1,3})\s*(?:min(?:utos?)?|m|')\s*(\d{1,2})\s*(?:seg(?:undos?)?\.?|s|")/);if(combined)return bounded(Number(combined[1])*60+Number(combined[2]),1);
 const m=s.match(/^(\d{1,5})\s*(min(?:utos?)?|m\b|'|seg(?:undos?)?\.?|s\b|")/);if(!m)return undefined;
 return bounded(Number(m[1])*(/^(m|')/.test(m[2])?60:1),1);
}
export function getPrescription(ex:WorkoutExercise){
 const p=validPrescription(ex.prescription)?ex.prescription??{}:{},method=inferTrainingMethod(ex);
 const text=normalize([ex.name,ex.templateId,ex.reps,ex.prescriptionLabel,ex.plainSubtitle,ex.notes,ex.restLabel,ex.methodNotes].join(' '));
 const movement=normalize([ex.name,ex.templateId?.startsWith('gymgif:')?ex.templateId.split('/').at(-1):ex.templateId,ex.equipment==='Esteira'?'esteira':''].join(' ')).replace(/[-_]/g,' ');
 const isRepConditioning=/burpee|polichinelo|pular corda|escalador|jump rope|jumping jack|jack jump|mountain climber|air bike|abdominal bicicleta/.test(movement);
 const cardio=!isRepConditioning&&(ex.equipment==='Cardio'||ex.equipment==='Esteira'||/corrida|caminhada|esteira|bicicleta|ergometrica|\bbike\b|eliptico|escada|stairmaster|spinning|remo ergometrico|ergometro|\bcardio\b|\brun\b|treadmill|elliptical/.test(movement));
 const assisted=/graviton|assistid[oa]|assistencia/.test(movement);
 const explicitLoad=Boolean(ex.prescribedLoad?.match(/\d\s*kg/i)||ex.weightKg?.trim()||/\bweighted\b|\blastread[oa]\b/.test(movement)||/\b\d+(?:[.,]\d+)?\s*kg\b|\blastro\b|\bcom peso\b/.test(text));
 const resistanceEquipment=['Barra','Halteres','Máquina','Polia','Barra W','Barra H','Barra T','Smith','Kettlebell'].includes(ex.equipment??'');
 const knownNoLoad=!explicitLoad&&(ex.hideWeightInput||['Peso corporal','Bastão','Esteira','Cardio'].includes(ex.equipment??'')||(!resistanceEquipment&&/mobilidade|alongamento|prancha|pendurada|abdominal|flexao de bracos|burpee|polichinelo|pular corda/.test(movement)));
 const work=bounded(p.workSeconds,1)??parseSeconds(ex.reps);
 const protocol:Protocol|undefined=method==='interval'?(p.protocol==='tabata'||p.protocol==='hiit'||p.protocol==='interval'?p.protocol:/\btabata\b/.test(text)?'tabata':/\bhiit\b|tiros?\s+de/.test(text)?'hiit':'interval'):method==='emom'?'emom':method==='amrap'?'amrap':undefined;
 const metric=p.metric&&Object.hasOwn(fields,p.metric)?p.metric:cardio?'cardio':assisted?'assisted-reps':method==='isometric'?(explicitLoad?'load-duration':'duration'):protocol==='emom'?(knownNoLoad?'reps':'load-reps'):protocol==='tabata'?(method==='interval'&&/isometr|prancha|canoa|hollow/.test(movement)?(explicitLoad?'load-duration':'duration'):(explicitLoad||resistanceEquipment?'load-duration-reps':'duration-reps')):protocol==='amrap'?(/\bvoltas?\b|\brodadas?\b/.test(text)?'duration-rounds':'duration-reps'):protocol==='interval'||protocol==='hiit'?(explicitLoad||resistanceEquipment?'load-duration-reps':'duration-reps'):work!==undefined?(knownNoLoad?'duration':'load-duration'):knownNoLoad?'reps':'load-reps';
 const recovery=bounded(p.recoverySeconds)??bounded(ex.restSeconds)??0;
 const micro=bounded(p.microRestSeconds)??(()=>{const m=text.match(/(\d{1,3})\s*(?:s\b|seg\b|")\s*(?:entre\s*(?:reps|blocos|miniblocos)|de\s*micropausa)/);return m?bounded(Number(m[1])):undefined;})();
 const finalRecovery=p.includeFinalRecovery??protocol==='tabata';
 const sideMode=p.sideMode??(/cada\s+(?:lado|perna|braco)|\/\s*lado|apos\s*(?:completar\s*)?2\s*lados/.test(text)?'per-side':'together');
 const rows=Array.from({length:Math.max(1,Math.min(30,Math.trunc(ex.sets)||1))},(_,i)=>{
  const t=p.targets?.[i];
  const configured=t?.endCondition??p.endCondition;
  const legacySeconds=protocol==='emom'?60:bounded(t?.durationSeconds,1)??work;
  const endCondition:EndCondition=configured??(protocol&&legacySeconds!==undefined?{type:'time',seconds:legacySeconds}:method==='failure'?{type:'failure'}:{type:'manual'});
  const workSeconds=configured?(configured.type==='time'?configured.seconds:undefined):legacySeconds;
  const recoverySeconds=(protocol==='emom'||(i===ex.sets-1&&protocol&&!finalRecovery))?0:bounded(t?.recoverySeconds)??recovery;
  const selected=t?.fields??p.fields;
  const structured=selected!==undefined||Boolean(t?.stages?.length??p.stages?.length)||configured!==undefined;
  const rawTarget=t?.target?.trim()||(structured?(selected?.some(f=>f.id==='actualReps'&&!f.goal)&&!t?.stages?.length&&!p.stages?.length?setTarget(ex,i):''):setTarget(ex,i));
  const target=structured&&!rawTarget?(workSeconds&&endCondition.type==='time'?durationLabel(workSeconds):t?.stages?.length||p.stages?.length?'Etapas prescritas':''):protocol==='emom'?(t?.target?.trim()||(parseSeconds(ex.reps)!==undefined?'Reps conforme ficha':ex.reps)):protocol&&workSeconds?(t?.target?.trim()?t.target.trim()+' · '+durationLabel(workSeconds):durationLabel(workSeconds)):rawTarget;
  const load=t?.load??ex.prescribedLoad??(fields[metric].includes('loadKg')&&ex.weightKg?ex.weightKg+' kg':undefined);
  const kind=t?.kind??(ex.phase==='warmup'?'warmup':method==='failure'?'failure':'work');
  return {target,load,workSeconds,recoverySeconds,kind,endCondition,label:t?.label,stages:t?.stages??p.stages};
 });
 const segmentText=ex.reps.replace(/^\(|\)$/g,'').trim();
 const steps=p.stageTargets?.filter(t=>typeof t==='string'&&t.trim()).slice(0,30)??(method==='method21'?['7 reps · primeira metade','7 reps · segunda metade','7 reps · amplitude completa']:method==='cluster'&&/^\d+(?:\s*\+\s*\d+)+$/.test(segmentText)?segmentText.split('+').map(t=>t.trim()):[]);
 const timed=rows.some(r=>r.endCondition.type==='time')||protocol==='tabata'||protocol==='hiit'||protocol==='interval'||protocol==='emom'||protocol==='amrap';
 return {method,protocol,metric,fields:fields[metric],rows,microRestSeconds:micro,tempo:p.tempo,group:p.group,stageTargets:steps,sideMode,needsReview:p.needsReview??false,timed,canTimer:timed&&!p.needsReview&&rows.every(r=>r.endCondition.type==='time'&&!r.stages?.length),rowName:p.rowLabel?.trim()||(protocol==='hiit'?'Tiro':protocol==='tabata'?'Rodada':protocol==='emom'?'Minuto':protocol==='amrap'?'Bloco':protocol==='interval'?'Intervalo':'Série')};
}
export function durationLabel(seconds:number):string{
 const min=Math.floor(seconds/60),sec=seconds%60;
 return min?min+' min'+(sec?' '+sec+' s':''):sec+' s';
}
export function restAfterSet(ex:WorkoutExercise,index:number):number{
 const p=getPrescription(ex);if(p.needsReview||p.protocol==='emom'||p.rows[index+1]?.kind==='drop'||(p.metric==='cardio'&&index===p.rows.length-1&&!p.protocol))return 0;
 return p.rows[index]?.recoverySeconds??0;
}
export function fieldLabel(metric:Metric,f:MetricField):string{return metric==='assisted-reps'&&f==='loadKg'?'Assistência (kg)':METRIC_FIELDS[f].label;}
export function formatActual(entry:SetEntry|undefined|null,metric:Metric):string{
 if(!entry)return '—';
 return fields[metric].flatMap(f=>{const value=entry[f];return typeof value==='string'&&value!==''?[value.replace('.',',')+' '+(metric==='assisted-reps'&&f==='loadKg'?'kg assistência':METRIC_FIELDS[f].unit)]:[];}).join(' · ')||'—';
}
export function formatPreviousPrescription(last:LoggedExercise|null|undefined,i:number,ex:WorkoutExercise):string{
 const p=getPrescription(ex);
 if(last?.metric&&last.metric!==p.metric)return '—';
 if(p.metric==='load-reps')return formatPreviousSet(last,i,'load');
 return formatActual(previousCompletedSet(last,i),p.metric);
}
export function validPrescription(p:unknown):boolean{
 if(p===undefined)return true;if(!p||typeof p!=='object'||Array.isArray(p))return false;
 const x=p as Prescription;
 if(x.customFields!==undefined&&!validCustomDefinitions(x.customFields))return false;
 if(x.fields!==undefined&&!validSelections(x.fields,x.customFields))return false;
 if(x.endCondition!==undefined&&!validCondition(x.endCondition,x.customFields))return false;
 if(x.recordParent!==undefined&&typeof x.recordParent!=="boolean")return false;
 if(x.stages!==undefined&&!validStages(x.stages,x.customFields))return false;
 if(x.rowLabel!==undefined&&(typeof x.rowLabel!=="string"||x.rowLabel.length>40))return false;
 if(x.sourceText!==undefined&&(typeof x.sourceText!=="string"||x.sourceText.length>2000))return false;
 if(x.methodName!==undefined&&(typeof x.methodName!=="string"||x.methodName.length>100))return false;
 return (x.metric===undefined||Object.hasOwn(fields,x.metric))&&(x.protocol===undefined||['hiit','tabata','interval','emom','amrap'].includes(x.protocol))&&
 (x.workSeconds===undefined||bounded(x.workSeconds,1)!==undefined)&&(x.recoverySeconds===undefined||bounded(x.recoverySeconds)!==undefined)&&(x.microRestSeconds===undefined||bounded(x.microRestSeconds)!==undefined)&&
 (x.includeFinalRecovery===undefined||typeof x.includeFinalRecovery==='boolean')&&(x.needsReview===undefined||typeof x.needsReview==='boolean')&&(x.sideMode===undefined||['per-side','together'].includes(x.sideMode))&&
 (x.tempo===undefined||typeof x.tempo==='string'&&x.tempo.length<=80)&&(x.group===undefined||typeof x.group==='string'&&x.group.length<=60)&&
 (x.targets===undefined||Array.isArray(x.targets)&&x.targets.length<=30&&x.targets.every(t=>t&&typeof t==='object'&&(t.fields===undefined||validSelections(t.fields,x.customFields))&&(t.endCondition===undefined||validCondition(t.endCondition,x.customFields))&&(t.stages===undefined||validStages(t.stages,x.customFields))&&(t.recordParent===undefined||typeof t.recordParent==="boolean")&&(t.label===undefined||typeof t.label==='string'&&t.label.length<=80)&&(t.kind===undefined||['work','warmup','failure','drop'].includes(t.kind))&&(t.target===undefined||typeof t.target==='string'&&t.target.length<=100)&&(t.load===undefined||typeof t.load==='string'&&t.load.length<=80)&&(t.durationSeconds===undefined||bounded(t.durationSeconds,1)!==undefined)&&(t.recoverySeconds===undefined||bounded(t.recoverySeconds)!==undefined)))&&
 (x.stageTargets===undefined||Array.isArray(x.stageTargets)&&x.stageTargets.length<=30&&x.stageTargets.every(t=>typeof t==='string'&&t.length<=100));
}

/** Only explicitly grouped, consecutive resistance exercises share a round. */
export function restForGroupedSet(split:WorkoutSplit|undefined|null,ex:WorkoutExercise,index:number,progress:ProgressMap):number {
 const rule=getPrescription(ex),group=rule.group?.trim();
 if(!split||!group)return restAfterSet(ex,index);
 const matches=(e:WorkoutExercise)=>(e.phase??'workout')===(ex.phase??'workout')&&getPrescription(e).group?.trim()===group;
 const at=split.exercises.findIndex(e=>e.id===ex.id);if(at<0)return restAfterSet(ex,index);
 let first=at,last=at;while(first>0&&matches(split.exercises[first-1]))first--;while(last+1<split.exercises.length&&matches(split.exercises[last+1]))last++;
 const members=split.exercises.slice(first,last+1).filter(e=>e.sets>index);
 if(members.length<2)return restAfterSet(ex,index);
 if(!members.every(e=>Boolean(progress[e.id]?.setEntries?.[index]?.completed??progress[e.id]?.completedSets?.[index])))return 0;
 return restAfterSet(members[members.length-1],index);
}

/** Summaries are derived from exactly the same prescription that renders the form. */
export function prescriptionHeadline(ex:WorkoutExercise):string {
 const p=getPrescription(ex);
 if(p.protocol){if(p.protocol==="emom")return p.rows.length+" min · EMOM";const times=[...new Set(p.rows.map(r=>r.workSeconds))];const title=p.protocol==="hiit"?"HIIT":p.protocol==="tabata"?"Tabata":p.protocol==="amrap"?"AMRAP":"Intervalado";return p.rows.length+"× "+(times.length===1&&times[0]!==undefined?durationLabel(times[0]):times.length>1?"tempos variados":ex.reps)+" · "+title;}
 if(ex.prescription?.fields!==undefined||ex.prescription?.stages?.length||ex.prescription?.targets?.some(t=>t.fields!==undefined||t.stages?.length||t.endCondition)||ex.prescription?.endCondition){
  const selected=ex.prescription.fields??[];
  const goals=selected.flatMap(s=>{const f=definition(s.id,ex.prescription?.customFields);const g=f?formatGoal(s.goal,f.unit):'';return g?[g]:[];}).slice(0,3);
  return p.rows.length+' '+(ex.prescription.rowLabel?.trim()||'bloco(s)')+(goals.length?' · '+goals.join(' · '):'')+(ex.prescription.methodName?' · '+ex.prescription.methodName:'');
 }
 if(ex.prescription?.targets?.some(t=>t.target||t.durationSeconds!==undefined))return p.rows.length+" séries · "+p.rows.map(r=>r.target).join(" / ");
 return ex.prescriptionLabel??(ex.sets+"×"+ex.reps);
}
export function recoveryHeadline(ex:WorkoutExercise):string {
 const p=getPrescription(ex);if(p.protocol==="emom")return "Recuperação dentro do minuto";if(p.needsReview)return "Intervalos a confirmar";
 if(p.protocol||ex.prescription?.targets?.some(t=>t.recoverySeconds!==undefined)){const values=[...new Set(p.rows.map(r=>r.recoverySeconds).filter(s=>s>0))];return values.length>1?"Pausas variadas":values.length===1?durationLabel(values[0])+(p.protocol&&!p.rows.at(-1)?.recoverySeconds?" entre blocos":" de pausa"):"Sem pausa";}
 return ex.restLabel??(ex.restSeconds?durationLabel(ex.restSeconds):"Sem pausa");
}

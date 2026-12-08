import {definition,validSelections,type FieldDefinition,type FieldSelection} from './metricDefinitions';
/** Completion condition is a separate axis from performance targets and method. */
export type EndCondition={type:'manual'}|{type:'time';seconds:number}|{type:'metric';fieldId:string;value:string;operator?:'atLeast'|'atMost'|'equals'}|{type:'failure'};
export type StagePurpose='work'|'recovery'|'warmup'|'cooldown'|'transition';
export interface PrescribedStage{
 id:string;name:string;purpose:StagePurpose;fields?:FieldSelection[];endCondition:EndCondition;recoverySeconds?:number;note?:string;
}
export const STAGE_PURPOSE:Record<StagePurpose,string>={work:'Execução',recovery:'Recuperação',warmup:'Aquecimento',cooldown:'Volta à calma',transition:'Transição'};
export function validCondition(c:unknown,custom:readonly FieldDefinition[]=[]):c is EndCondition{
 if(!c||typeof c!=='object'||Array.isArray(c))return false;
 const x=c as EndCondition;
 if(x.type==='manual'||x.type==='failure')return true;
 if(x.type==='time')return Number.isInteger(x.seconds)&&x.seconds>0&&x.seconds<=36000;
 if(x.type==='metric')return typeof x.fieldId==='string'&&Boolean(definition(x.fieldId,custom))&&typeof x.value==='string'&&x.value.length<=100&&Boolean(x.value.trim())&&(x.operator===undefined||['atLeast','atMost','equals'].includes(x.operator));
 return false;
}
export function validStages(value:unknown,custom:readonly FieldDefinition[]=[]):value is PrescribedStage[]{
 if(!Array.isArray(value)||value.length>30)return false;
 const seen=new Set<string>();
 return value.every(s=>s&&typeof s==='object'&&typeof s.id==='string'&&/^[a-zA-Z0-9-]{1,90}$/.test(s.id)&&!seen.has(s.id)&&!!seen.add(s.id)&&typeof s.name==='string'&&s.name.length<=100&&Boolean(s.name.trim())&&Object.hasOwn(STAGE_PURPOSE,s.purpose)&&validCondition(s.endCondition,custom)&&(s.fields===undefined||validSelections(s.fields,custom))&&(s.recoverySeconds===undefined||Number.isInteger(s.recoverySeconds)&&s.recoverySeconds>=0&&s.recoverySeconds<=36000)&&(s.note===undefined||typeof s.note==='string'&&s.note.length<=500));
}
export function conditionLabel(c:EndCondition|undefined,custom:readonly FieldDefinition[]=[]):string{
 if(!c||c.type==='manual')return 'Conclusão manual';
 if(c.type==='failure')return 'Até a falha conforme a ficha';
 if(c.type==='time'){const min=Math.floor(c.seconds/60),sec=c.seconds%60;return min?min+' min'+(sec?' '+sec+' s':''):sec+' s';}
 const f=definition(c.fieldId,custom);return (c.operator==='atMost'?'≤ ':c.operator==='equals'?'':'≥ ')+c.value+(f?.unit?' '+f.unit:'')+(f?' · '+f.label:'');
}

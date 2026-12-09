import {findCatalogExerciseById} from '../../data/exerciseCatalog';
import {loadGymGifCatalog} from '../../data/gymGifCatalog';
import type {WorkoutPlan,WorkoutExercise} from '../../types/workout';
import type {Profile} from '../../../supabase/functions/_shared/assessmentProfile';
export type {Profile} from '../../../supabase/functions/_shared/assessmentProfile';
export const defaultProfile:Profile={};
export const goals={muscle:'Ganhar massa muscular',strength:'Ganhar força',fitness:'Melhorar o condicionamento',health:'Saúde e bem-estar'} as const;
export const profileTemplates:ReadonlyArray<{id:string;name:string;description:string;profile:Profile}>=[
 {id:'gym-start',name:'Academia · primeiros passos',description:'Corpo inteiro, 3 dias, 30 min',profile:{goal:'health',experience:'new',days:3,minutes:30,place:'gym'}},
 {id:'gym-upper-lower',name:'Academia · superior e inferior',description:'4 dias, 45 min',profile:{goal:'muscle',experience:'regular',days:4,minutes:45,place:'gym'}},
 {id:'home',name:'Em casa · sem aparelhos',description:'3 dias, 30 min',profile:{goal:'health',experience:'new',days:3,minutes:30,place:'home'}},
 {id:'dumbbells',name:'Em casa · halteres',description:'3 dias, 30 min',profile:{goal:'muscle',experience:'return',days:3,minutes:30,place:'dumbbells'}}
];
export function screeningStatus(p:Profile){return p.adult==='yes'&&p.screening==='none'?'eligible':'review';}
type Pattern='squat'|'hinge'|'push'|'pull'|'core'|'shoulder'|'arm'|'calf';
const choices:Record<NonNullable<Profile['place']>,Record<Pattern,string[]>>={
 gym:{squat:['leg-press-45','agachamento-hack','cadeira-extensora'],hinge:['mesa-flexora','cadeira-flexora'],push:['supino-maquina','supino-reto-halteres'],pull:['remada-baixa','puxada-aberta'],core:['dead-bug','abdominal-supra'],shoulder:['desenvolvimento-maquina','elevacao-lateral'],arm:['rosca-alternada','triceps-corda'],calf:['panturrilha-em-pe','panturrilha-sentado']},
 dumbbells:{squat:['afundo-passada','agachamento-sumo'],hinge:['gymgif:glutes/low-glute-bridge-on-floor','gluteo-quatro-apoios'],push:['flexao-bracos'],pull:['gymgif:upper-back/dumbbell-bent-over-row'],core:['dead-bug','abdominal-supra'],shoulder:['gymgif:delts/dumbbell-standing-overhead-press','elevacao-lateral'],arm:['rosca-alternada','triceps-frances'],calf:['gymgif:calves/bodyweight-standing-calf-raise']},
 home:{squat:['gymgif:quads/split-squats'],hinge:['gymgif:glutes/low-glute-bridge-on-floor','gluteo-quatro-apoios'],push:['flexao-bracos'],pull:[],core:['dead-bug','abdominal-supra'],shoulder:[],arm:[],calf:['gymgif:calves/bodyweight-standing-calf-raise']}
};
const upper:Pattern[]=['push','pull','shoulder','arm','core'];
const lower:Pattern[]=['squat','hinge','calf','core'];
const full:Pattern[]=['squat','push','hinge','pull','core','shoulder','calf','arm'];
export type GuidedDraft={plan:WorkoutPlan;notes:string[];minutes:number;days:number;reviewRequired:true};
export async function generateDraft(p:Profile,name='Minha ficha'):Promise<GuidedDraft>{
 if(screeningStatus(p)!=='eligible')throw Error('Conclua a triagem de segurança com um profissional antes de gerar uma sugestão.');
 await loadGymGifCatalog();
 const goal=p.goal&&Object.hasOwn(goals,p.goal)?p.goal:'health';
 const place=p.place&&Object.hasOwn(choices,p.place)?p.place:'home';
 const regular=p.experience==='regular';
 const requested=Number.isInteger(p.days)&&p.days!>=1&&p.days!<=6?p.days!:3;
 // Conservative scope: no more than 3 sessions for a beginner/returning profile.
 const days=Math.min(requested,regular&&place!=='home'?5:3);
 const minutes=[20,30,45,60].includes(p.minutes??0)?p.minutes!:30;
 const sets=regular&&minutes>=45?3:2;
 const restSeconds=goal==='strength'&&regular?120:90;
 // Estimate warm-up + working sets (45s), between-set rest and setup.
 const exerciseSeconds=sets*45+(sets-1)*restSeconds+45;
 const limit=Math.min(7,Math.floor((minutes*60-300)/exerciseSeconds));
 const firstUpper=p.focus!=='lower';
 const split=regular&&days>=4&&place!=='home';
 const splits=Array.from({length:days},(_,i)=>{
  const upperDay=(i%2===0)===firstUpper;
  let patterns=split?(upperDay?upper:lower):full;
  if(!split&&p.focus==='upper')patterns=['push','pull','squat','hinge','core','shoulder','arm','calf'];
  if(!split&&p.focus==='lower')patterns=['squat','hinge','push','pull','calf','core','shoulder','arm'];
  const list:WorkoutExercise[]=[];
  for(const pattern of patterns){
   const pool=choices[place][pattern];if(!pool.length)continue;
   const t=findCatalogExerciseById(pool[i%pool.length]);if(!t)throw Error('Exercício indisponível: '+pool[i%pool.length]);
   list.push({id:'ex-'+crypto.randomUUID(),templateId:t.id,name:t.name,equipment:t.equipment,visualEquipment:t.equipment,primaryMuscles:t.primaryMuscles,secondaryMuscles:t.secondaryMuscles,phase:'workout',sets,reps:goal==='strength'&&regular?'6–10':'8–12',restSeconds,weightKg:'',hideWeightInput:t.equipment==='Peso corporal',trainingMethod:'straight',notes:'Use uma variação e esforço que consiga controlar; interrompa se sentir dor.'});
   if(list.length>=limit)break;
  }
  return {id:'split-'+crypto.randomUUID(),code:'Treino '+String.fromCharCode(65+i),title:split?(upperDay?'Superior':'Inferior'):'Corpo inteiro',focus:split?(upperDay?'Parte superior':'Parte inferior'):'Movimentos gerais',exercises:list};
 });
 const notes=['Sugestão inicial para revisão; não é avaliação clínica nem prescrição profissional validada.','Reserve alguns minutos para aquecimento e ajuste o esforço. Nenhuma carga inicial é inventada.'];
 if(days!==requested)notes.push('Foram sugeridos '+days+' dias de força; os outros dias podem ser destinados à recuperação.');
 if(place==='home')notes.push('Sem equipamento, faltam alternativas adequadas de puxada. Revise com um profissional para equilibrar o treino.');
 if(place==='dumbbells')notes.push('Use apenas halteres e espa\u00e7o livre; n\u00e3o pressupomos banco ou m\u00e1quinas. Revise a t\u00e9cnica e estabilidade.');
 if(goal==='fitness'||goal==='health')notes.push('A ficha de for\u00e7a n\u00e3o substitui atividade aer\u00f3bica. Considere caminhada em ritmo confort\u00e1vel conforme sua toler\u00e2ncia.');
 notes.push('Deixe recupera\u00e7\u00e3o suficiente entre sess\u00f5es para os mesmos m\u00fasculos. O tempo estimado pode variar com o ritmo e os intervalos reais.');
 if(!p.place)notes.push('Ambiente não informado: foi adotado o modelo sem equipamentos.');
 return {plan:{id:'plan-'+crypto.randomUUID(),studentName:name.trim()||'Minha ficha',goal:goals[goal],planTitle:'Sugestão de treino · '+goals[goal],source:'custom',cycle:'Revisar após 4 semanas',updatedAt:new Date().toISOString(),splits},notes,minutes:Math.ceil((300+Math.max(...splits.map(s=>s.exercises.length))*exerciseSeconds)/60),days,reviewRequired:true};
}

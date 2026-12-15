import {findCatalogExerciseById} from '../../data/exerciseCatalog';
import {loadGymGifCatalog} from '../../data/gymGifCatalog';
import type {WorkoutPlan,WorkoutExercise,ExerciseTemplate} from '../../types/workout';
import type {DiaryDocument} from '../../types/diary';
import {compareTrainingCycles,type CycleComparison} from '../../utils/planContinuation';
import {parseProfile,type Profile,type FocusGroup,type EquipmentChoice,type Goal} from '../../../supabase/functions/_shared/assessmentProfile';
export type {Profile} from '../../../supabase/functions/_shared/assessmentProfile';
export const defaultProfile:Profile={};
export const goals:Record<Goal,string>={muscle:'Ganhar massa muscular',strength:'Ficar mais forte',fitness:'Melhorar o condicionamento',health:'Saúde e bem-estar'};
export const focusLabels:Record<FocusGroup,string>={chest:'Peito',back:'Costas',shoulders:'Ombros',arms:'Braços',legs:'Pernas',glutes:'Glúteos',core:'Abdômen',calves:'Panturrilhas'};
export const equipmentLabels:Record<EquipmentChoice,string>={machine:'Máquinas',cable:'Polias',barbell:'Barras e anilhas',dumbbells:'Halteres',bodyweight:'Peso corporal'};
export const profileTemplates:ReadonlyArray<{id:string;name:string;description:string;profile:Profile}>=[
 {id:'gym-start',name:'Primeiros passos',description:'Academia · corpo inteiro, 3 dias',profile:{goal:'health',experience:'new',days:3,minutes:45,place:'gym'}},
 {id:'gym-upper-lower',name:'Parte superior + inferior',description:'Academia · 4 dias, com foco em força',profile:{goal:'muscle',experience:'regular',days:4,minutes:75,place:'gym'}},
 {id:'gym-ppl',name:'Push / Pull / Legs',description:'Academia · 5 dias, com variações',profile:{goal:'muscle',experience:'regular',days:5,minutes:90,place:'gym'}},
 {id:'home',name:'Sem equipamentos',description:'Em casa · corpo inteiro, 3 dias',profile:{goal:'health',experience:'new',days:3,minutes:30,place:'home'}},
 {id:'dumbbells',name:'Com halteres',description:'Em casa · 3 dias, sem banco obrigatório',profile:{goal:'muscle',experience:'return',days:3,minutes:45,place:'dumbbells'}}
];
export function screeningStatus(p:Profile){return p.adult==='yes'&&p.screening==='none'?'eligible':'review';}
type Group='chest'|'back'|'shoulders'|'biceps'|'triceps'|'quads'|'hamstrings'|'glutes'|'calves'|'core';
type Place=NonNullable<Profile['place']>;
type Pool=Record<Group,readonly string[]>;
const gym:Pool={
 chest:['supino-maquina','supino-reto-halteres','supino-reto-barra','flexao-bracos'],
 back:['remada-baixa','puxada-aberta','remada-curvada','remada-serrote'],
 shoulders:['desenvolvimento-maquina','elevacao-lateral','desenvolvimento-militar'],
 biceps:['rosca-alternada','rosca-direta-barra','rosca-concentrada'],
 triceps:['triceps-corda','triceps-frances-polia','triceps-testa-w'],
 quads:['leg-press-45','agachamento-hack','agachamento-smith','afundo-passada'],
 hamstrings:['mesa-flexora','cadeira-flexora','stiff-barra'],
 glutes:['elevacao-pelvica','cadeira-abdutora','afundo-passada'],
 calves:['panturrilha-em-pe','panturrilha-sentado'],
 core:['dead-bug','abdominal-supra','prancha-isometrica']
};
const dumbbells:Pool={
 chest:['supino-reto-halteres','supino-inclinado-halteres','crucifixo-halteres','flexao-bracos'],
 back:['remada-serrote','gymgif:upper-back/dumbbell-bent-over-row'],
 shoulders:['desenvolvimento-halteres','desenvolvimento-arnold','elevacao-lateral','elevacao-frontal'],
 biceps:['rosca-alternada','rosca-martelo','rosca-inclinada','rosca-concentrada'],
 triceps:['triceps-frances','triceps-coice'],
 quads:['agachamento-bulgaro','afundo-passada','agachamento-sumo','subida-banco'],
 hamstrings:['gymgif:glutes/dumbbell-romanian-deadlift','gymgif:glutes/dumbbell-deadlift'],
 glutes:['gymgif:glutes/low-glute-bridge-on-floor','gluteo-quatro-apoios'],
 calves:['gymgif:calves/bodyweight-standing-calf-raise','gymgif:calves/dumbbell-standing-calf-raise'],
 core:['dead-bug','abdominal-supra','prancha-isometrica']
};
const home:Pool={
 chest:['flexao-bracos','gymgif:pectorals/decline-push-up'],
 back:['gymgif:upper-back/elbow-lift-reverse-push-up','gymgif:upper-back/bodyweight-standing-row-with-towel'],
 shoulders:['gymgif:glutes/pike-to-cobra-push-up'],
 biceps:['gymgif:upper-back/bodyweight-standing-row-with-towel'],
 triceps:['triceps-banco','gymgif:triceps/close-grip-push-up','gymgif:triceps/bench-dip-on-floor'],
 quads:['gymgif:quads/split-squats','agachamento-sumo'],
 hamstrings:['gymgif:glutes/low-glute-bridge-on-floor'],
 glutes:['gluteo-quatro-apoios','gymgif:glutes/low-glute-bridge-on-floor'],
 calves:['gymgif:calves/bodyweight-standing-calf-raise'],
 core:['dead-bug','abdominal-canoa','prancha-lateral','abdominal-bicicleta','abdominal-supra','prancha-isometrica']
};
const pools:Record<Place,Pool>={gym,dumbbells,home};
const full:Group[]=['quads','chest','back','hamstrings','shoulders','glutes','core'];
const upper:Group[]=['chest','back','shoulders','biceps','triceps','core'];
const lower:Group[]=['quads','hamstrings','glutes','calves','core'];
const push:Group[]=['chest','shoulders','triceps','core'];
const pull:Group[]=['back','biceps','shoulders','core'];
const legs:Group[]=['quads','hamstrings','glutes','calves','core'];
const recovery:Group[]=['core','glutes','calves'];
type Session={title:string;patterns:Group[];light?:boolean};
export type GuidedDraft={plan:WorkoutPlan;notes:string[];minutes:number;days:number;reviewRequired:true;continuity?:CycleComparison};
function equivalentEquipment(name:string):EquipmentChoice{
 if(name==='Máquina'||name==='Smith')return 'machine';
 if(name==='Polia')return 'cable';
 if(name==='Barra'||name==='Barra W'||name==='Barra H'||name==='Barra T')return 'barbell';
 if(name==='Halteres'||name==='Kettlebell')return 'dumbbells';
 return 'bodyweight';
}
function focusWeight(g:Group,focus:readonly FocusGroup[]){
 const group:Record<FocusGroup,readonly Group[]>={chest:['chest'],back:['back'],shoulders:['shoulders'],arms:['biceps','triceps'],legs:['quads','hamstrings'],glutes:['glutes'],core:['core'],calves:['calves']};
 return focus.reduce((n,f)=>n+(group[f].includes(g)?1:0),0);
}
function sessionsFor(days:number,experience:Profile['experience'],place:Place,focus:readonly FocusGroup[]):Session[]{
 const upperFirst=!focus.includes('legs')&&!focus.includes('glutes');
 if(days<=3){
  // Beginners benefit from repeating a compact set of fundamental patterns.
  // Extra isolation work is selected only when someone explicitly prioritizes it.
  const priorities:Group[]=focus.flatMap(f=>f==='arms'?['biceps','triceps'] as Group[]:f==='legs'?['quads','hamstrings'] as Group[]:f==='chest'?['chest']:f==='back'?['back']:f==='glutes'?['glutes']:f==='calves'?['calves']:f==='shoulders'?['shoulders']:['core']);
  const patterns=[...new Set([...priorities,...full])].slice(0,experience==='regular'?8:7);
  return Array.from({length:days},(_,i)=>({title:'Corpo inteiro '+String.fromCharCode(65+i),patterns}));
 }
 if(experience==='regular'&&place==='gym'&&days>=5){
  const five=[{title:'Push · empurrar',patterns:push},{title:'Pull · puxar',patterns:pull},{title:'Legs · pernas',patterns:legs},{title:'Parte superior',patterns:upper},{title:'Parte inferior',patterns:lower}];
  const six=[{title:'Push A',patterns:push},{title:'Pull A',patterns:pull},{title:'Legs A',patterns:legs},{title:'Push B',patterns:push},{title:'Pull B',patterns:pull},{title:'Legs B',patterns:legs}];
  const schedule=days===5?five:six;
  return days===7?[...schedule,{title:'Recuperação ativa',patterns:recovery,light:true}]:schedule;
 }
 if(days===4&&experience!=='new')return Array.from({length:4},(_,i)=>({title:(i%2===0)===upperFirst?'Parte superior':'Parte inferior',patterns:(i%2===0)===upperFirst?upper:lower}));
 if(days>=5&&experience==='return'&&place!=='home'){
  const four=Array.from({length:4},(_,i)=>({title:i%2===0?'Parte superior':'Parte inferior',patterns:i%2===0?upper:lower}));
  return Array.from({length:days},(_,i)=>i<4?four[i]:{title:'Recuperação ativa',patterns:recovery,light:true});
 }
 return Array.from({length:days},(_,i)=>i%2===0&&Math.floor(i/2)<3?{title:'Corpo inteiro '+String.fromCharCode(65+Math.floor(i/2)),patterns:full}:{title:'Recuperação ativa',patterns:recovery,light:true});
}
function createExercise(t:ExerciseTemplate,group:Group,goal:Goal,regular:boolean,light:boolean):WorkoutExercise{
 const compound=['chest','back','quads','hamstrings'].includes(group);
 const sets=light?1:regular?(compound?3:2):2;
 const reps=light?'10–15':goal==='strength'&&regular&&compound?'5–8':compound?'8–12':'10–15';
 const restSeconds=light?45:goal==='strength'&&regular&&compound?150:compound?105:75;
 return {
  id:'ex-'+crypto.randomUUID(),templateId:t.id,name:t.name,equipment:t.equipment,visualEquipment:t.equipment,
  primaryMuscles:t.primaryMuscles,secondaryMuscles:t.secondaryMuscles,phase:'workout',
  sets,reps,restSeconds,weightKg:'',hideWeightInput:t.equipment==='Peso corporal',trainingMethod:'straight',
  notes:light?'Movimente-se sem buscar fadiga. Se estiver cansado, descanse.':'Ajuste o esforço para terminar a série com técnica controlada; não é necessário chegar à falha.'
 };
}
function optionalCardioExercise(t:ExerciseTemplate,durationMinutes:number):WorkoutExercise{
 return {id:'ex-'+crypto.randomUUID(),templateId:t.id,name:t.name,equipment:t.equipment,visualEquipment:t.equipment,
  primaryMuscles:t.primaryMuscles,secondaryMuscles:t.secondaryMuscles,phase:'workout',
  sets:1,reps:durationMinutes+' min',restSeconds:0,weightKg:'',hideWeightInput:true,trainingMethod:'straight',
  prescription:{metric:'cardio',endCondition:{type:'time',seconds:durationMinutes*60}},
  notes:'Ritmo sustentável em que ainda consegue conversar. Reduza se necessário; revise conforme seu condicionamento.'};
}
export async function generateDraft(raw:Profile,name='Minha ficha',previousDiary?:Pick<DiaryDocument,'plan'|'sessions'>):Promise<GuidedDraft>{
 const p=parseProfile(raw);
 if(!p)throw Error('Confira as respostas antes de gerar uma sugestão.');
 if(screeningStatus(p)!=='eligible')throw Error('Conclua a triagem de segurança com um profissional antes de gerar uma sugestão.');
 await loadGymGifCatalog();
 const primary=(p.goals?.[0]??p.goal??'health') as Goal;
 const target=Number.isInteger(p.days)?p.days!:3;
 const availableMinutes=Number.isInteger(p.minutes)?p.minutes!:45;
 const place=p.place??'home';
 const experience=p.experience??'new';
 const regular=experience==='regular';
 const priority=p.focusGroups?.length?p.focusGroups:(p.focus==='upper'?['chest','back','shoulders'] as FocusGroup[]:p.focus==='lower'?['legs','glutes'] as FocusGroup[]:[]);
 const prescribed=sessionsFor(target,experience,place,priority);
 const usedGlobally=new Map<string,number>();
 const previouslyUsed=new Set(previousDiary?.plan.splits.flatMap(s=>s.exercises.map(e=>e.templateId)).filter((id):id is string=>Boolean(id))??[]);
 const visits=new Map<Group,number>();
 const missing=new Set<Group>();
 const fits=(t:ExerciseTemplate)=>place==='gym'?(t.equipment==='Peso corporal'||!p.equipment?.length||p.equipment.includes(equivalentEquipment(t.equipment))):place==='home'?t.equipment==='Peso corporal':['Halteres','Peso corporal'].includes(t.equipment);
 const totalTime=(items:WorkoutExercise[],light:boolean)=>300+items.reduce((sum,x)=>{
  const plannedCardio=x.prescription?.metric==='cardio'&&x.prescription.endCondition?.type==='time'
   ?x.prescription.endCondition.seconds:0;
  return sum+(plannedCardio||x.sets*45+Math.max(0,x.sets-1)*x.restSeconds)+40;
 },0)+(light?0:0);
 const splits=prescribed.map((session,index)=>{
  const patterns=session.patterns.map((g,pos)=>({g,pos})).sort((a,b)=>focusWeight(b.g,priority)-focusWeight(a.g,priority)||a.pos-b.pos).map(x=>x.g);
  const added:WorkoutExercise[]=[];
  const selected=new Set<string>();
  const allocated=(g:Group)=>{
   const ids=pools[place][g];
   const candidates=ids.map(id=>findCatalogExerciseById(id)).filter((x):x is ExerciseTemplate=>Boolean(x)&&fits(x!)&&!selected.has(x!.id));
   if(!candidates.length){missing.add(g);return false;}
   // Anchor an established movement before selecting compatible variation.
   const visit=visits.get(g)??0;
   const preferPrevious=Boolean(previousDiary)&&visit%2===0;
   const pick=[...candidates].sort((a,b)=>{
    const continuityA=previouslyUsed.has(a.id)===preferPrevious?0:1;
    const continuityB=previouslyUsed.has(b.id)===preferPrevious?0:1;
    const usage=(usedGlobally.get(a.id)??0)-(usedGlobally.get(b.id)??0);
    return (previousDiary?continuityA-continuityB:0) ||
      (regular?usage:-usage) ||
      ids.indexOf(a.id)-ids.indexOf(b.id);
   })[0];

   const next=createExercise(pick,g,primary,regular,Boolean(session.light));
   if(totalTime([...added,next],Boolean(session.light))>availableMinutes*60) return false;
   added.push(next);selected.add(pick.id);visits.set(g,visit+1);usedGlobally.set(pick.id,(usedGlobally.get(pick.id)??0)+1);return true;
  };
  for(const g of patterns)allocated(g);
  // One additional variation in the requested areas when time and volume allow.
  if(!session.light && priority.length && added.length>=3 && availableMinutes>=60){
   const extra=patterns.filter(g=>focusWeight(g,priority)>0);
   for(const g of extra.slice(0,2)){if(added.length>=9)break;allocated(g);}
  }
  if(!session.light && (p.cardio==='light'||p.cardio==='yes')){
   const cardioId=place==='gym'?(index%2===0?'bike-ergometrica':'caminhada-inclinada'):(index%2===0?'polichinelo':'escalador');
   const chosen= findCatalogExerciseById(cardioId);
   const minutes=place==='gym'?(p.cardio==='light'?8:primary==='fitness'?15:12):(p.cardio==='light'?6:primary==='fitness'?10:8);
   if(chosen && fits(chosen)){
    const cardio=optionalCardioExercise(chosen,minutes);
    if(totalTime([...added,cardio],false)<=availableMinutes*60)added.push(cardio);
   }
  }
  if(!added.length)throw Error('Não há exercícios compatíveis com os equipamentos e tempo selecionados. Revise suas escolhas.');
  const label='Treino '+String.fromCharCode(65+index);
  return {id:'split-'+crypto.randomUUID(),code:label,title:session.title,focus:session.light?'Sessão leve para recuperação':'Sugestão ajustável · '+(priority.map(f=>focusLabels[f]).join(', ')||'Corpo inteiro'),exercises:added};
 });
 const longest=Math.max(...splits.map(s=>totalTime(s.exercises,s.title==='Recuperação ativa')));
 const estimate=Math.ceil(longest/60);
 const notes=[
  'Este é um ponto de partida editável, não uma prescrição clínica ou homologação de profissional de educação física.',
  'Comece cada sessão com 5 minutos de preparação e séries leves conforme necessário. Ajuste a carga para manter controle e amplitude confortável.',
  'Distribua as sessões de força ao longo da semana; dias de recuperação ativa não são dias de treino intenso.',
  'O tempo indicado é uma estimativa, não uma obrigação de preencher todo o período disponível. Revise execução, esforço e recuperação com um profissional.'
 ];
 if(p.goals?.length===2)notes.push('Objetivos combinados: '+p.goals.map(g=>goals[g]).join(' e ')+'. A distribuição inicial prioriza o primeiro.');
 const hasCardio=splits.some(s=>s.exercises.some(e=>e.prescription?.metric==='cardio'));
 if(hasCardio)notes.push('Incluí sessões de caminhada ou bicicleta apenas nos dias em que havia tempo. Confirme disponibilidade, conforto e intensidade antes de iniciar.');
 else if(place==='gym'&&p.cardio==='yes')notes.push('O tempo reservado ficou preenchido com a parte de força. Você pode aumentar a duração ou reduzir exercícios no editor para encaixar o cardio.');
 if(p.cardio==='yes'||p.goals?.includes('fitness')||primary==='fitness'||primary==='health')notes.push('Para condicionamento, complemente a musculação com atividade aeróbica adequada à sua rotina; ajuste a duração sem transformar toda sessão em HIIT.');
 if(place==='home')notes.push('Treino sem equipamentos: utiliza exercícios no solo e remada com toalha para equilibrar costas e braços; barra fixa ou elásticos ampliam as opções.');
 if(missing.size)notes.push('Alguns padrões não puderam ser preenchidos com os equipamentos informados. Confirme a disponibilidade e personalize no editor.');
 if(!p.place)notes.push('O local não foi informado; selecionamos exercícios sem aparelhos para evitar recomendar equipamentos que talvez não estejam disponíveis.');
 if(!p.experience)notes.push('Experiência não informada; adotamos volume inicial conservador.');
 let continuity:CycleComparison|undefined;
 if(previousDiary){
  const proposed={splits} as WorkoutPlan;
  continuity=compareTrainingCycles(previousDiary.plan,proposed,previousDiary.sessions);
  notes.push('A nova ficha combina movimentos anteriores com variações compatíveis. Trocar tudo a cada mês não é obrigatório.');
  notes.push('Cargas passadas são referências apenas quando o movimento e o equipamento coincidem; nunca são prescritas automaticamente.');
 }

 return {continuity,plan:{id:'plan-'+crypto.randomUUID(),studentName:name.trim()||'Minha ficha',goal:p.goals?.length===2?p.goals.map(g=>goals[g]).join(' + '):goals[primary],planTitle:'Plano inicial · '+goals[primary],source:'custom',cycle:'Revisão sugerida em 4–6 semanas',updatedAt:new Date().toISOString(),splits},notes,minutes:estimate,days:splits.length,reviewRequired:true};
}

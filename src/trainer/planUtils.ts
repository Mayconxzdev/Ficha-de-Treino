import {validPrescription} from '../utils/trainingPrescription';
import type { DiaryDocument } from '../types/diary';
import type { WorkoutPlan, WorkoutSplit, WorkoutExercise } from '../types/workout';
import { archivePlan, hasUserData } from '../utils/diary';
import { nextSplitCode } from '../utils/splitNaming';

const now = () => new Date().toISOString();

/** Distinct identities prevent a coach's template and a student's copy sharing progress keys. */
export function cloneForStudent(plan: WorkoutPlan): WorkoutPlan {
  return {
    ...structuredClone(plan),
    id: `plan-${crypto.randomUUID()}`,
    source: 'custom',
    updatedAt: now(),
    splits: plan.splits.map(s => ({
      ...structuredClone(s), id: `split-${crypto.randomUUID()}`,
      exercises: s.exercises.map(e => ({...structuredClone(e), id: `ex-${crypto.randomUUID()}`, weightKg: ''})),
    })),
  };
}

export function createTrainerDraft(studentName = ''): WorkoutPlan {
  const code = 'Treino A';
  return {
    id: `plan-${crypto.randomUUID()}`, studentName: studentName.trim() || 'Aluno',
    planTitle: 'Ficha de treino', goal: '', cycle: '', source: 'custom', updatedAt: now(),
    splits: [{id:`split-${crypto.randomUUID()}`,code,title:'Treino personalizado',focus:'',exercises:[]}],
  };
}

export function addTrainerSplit(plan: WorkoutPlan): WorkoutPlan {
  if (plan.splits.length >= 80) throw new Error('Limite de 80 divisões atingido.');
  const code=nextSplitCode(plan.splits);
  return {...plan,updatedAt:now(),splits:[...plan.splits,{id:`split-${crypto.randomUUID()}`,code,title:'Novo treino',focus:'',exercises:[]}]};
}

export function updateTrainerExercise(plan: WorkoutPlan, splitId: string, exercise: WorkoutExercise): WorkoutPlan {
  return {...plan, updatedAt: now(), splits: plan.splits.map(split => split.id !== splitId ? split : {
    ...split, exercises: split.exercises.map(e=>e.id === exercise.id ? {...exercise,id:e.id} : e),
  })};
}

/** Keep finished sessions, measurements and archived plans when an adult student accepts a new plan. */
export function acceptPlan(existing: DiaryDocument | null, offered: WorkoutPlan): DiaryDocument {
  const plan=cloneForStudent(offered);
  if (!existing) return {schemaVersion:3,plan,progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:plan.splits[0]?.id??''};
  const shouldArchive = existing.plan.source !== 'template' || hasUserData(existing);
  if(shouldArchive&&existing.archivedPlans.length>=500)throw new Error('Limite de fichas arquivadas alcançado. Exporte e revise o histórico antes de substituir a ficha.');
  const archived = archivePlan(existing.plan);
  archived.progress = structuredClone(existing.progress);
  archived.sessionDates = structuredClone(existing.sessionDates);
  return {
    ...existing, plan, progress:{}, sessionDates:{}, activeSplitId:plan.splits[0]?.id??'',
    archivedPlans:shouldArchive ? [archived,...existing.archivedPlans] : [...existing.archivedPlans],
    sessions:[...existing.sessions],measurements:[...existing.measurements],
  };
}

export function validateTrainerPlan(plan: unknown): plan is WorkoutPlan {
  if (!plan || typeof plan !== 'object') return false;
  const p=plan as Partial<WorkoutPlan>;
  if(typeof p.id!=='string'||typeof p.studentName!=='string'||p.studentName.length>140||typeof p.planTitle!=='string'||p.planTitle.length>180||!Array.isArray(p.splits)||!p.splits.length||p.splits.length>80) return false;
  const usedSplitIds=new Set<string>(),usedExerciseIds=new Set<string>();
  return p.splits.every((split: WorkoutSplit)=>{
    if(!split||typeof split.id!=='string'||!split.id||usedSplitIds.has(split.id)||typeof split.code!=='string'||split.code.length>40||typeof split.title!=='string'||split.title.length>120||!Array.isArray(split.exercises)||split.exercises.length>250) return false;
    usedSplitIds.add(split.id);
    return split.exercises.every((e:WorkoutExercise)=>{
      if(!e||typeof e.id!=='string'||!e.id||usedExerciseIds.has(e.id)||typeof e.name!=='string'||!e.name.trim()||e.name.length>180||!Number.isInteger(e.sets)||e.sets<1||e.sets>30||typeof e.reps!=='string'||e.reps.length>100||!Number.isInteger(e.restSeconds)||e.restSeconds<0||e.restSeconds>36000||!validPrescription(e.prescription)) return false;
      usedExerciseIds.add(e.id);
      return true;
    });
  });
}

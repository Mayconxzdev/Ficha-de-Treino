import type {DiaryDocument, PlanArchive, WorkoutSession} from '../types/diary';
import type {WorkoutPlan,ExerciseProgress} from '../types/workout';
import {isRecoveredDraft} from './sessionStatus';

export type ArchiveCategory = 'cycle' | 'revision' | 'recovery';

export function archiveCategory(archive:PlanArchive, currentPlan:WorkoutPlan, allArchives:readonly PlanArchive[]=[], sessions:readonly WorkoutSession[]=[]):ArchiveCategory {
  if (archive.kind) return archive.kind;
  // Older releases automatically archived the entire plan every time the user
  // removed one exercise/split. Do not present those as completed training cycles.
  if(archive.plan.id===currentPlan.id || allArchives.some(a=>a.id!==archive.id && a.plan.id===archive.plan.id))return 'revision';
 return sessions.some(s=>s.planId===archive.plan.id && s.completedSets>0) ? 'cycle' : 'revision';
}
export function archiveSessions(sessions:WorkoutSession[], planId:string):WorkoutSession[] {
  return sessions.filter(s=>s.planId===planId && !isRecoveredDraft(s))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.finishedAt.localeCompare(a.finishedAt));
}
/** Draft inputs are user data even when no series was marked complete. */
export function hasSavedExerciseInputs(progress:Record<string,ExerciseProgress>):boolean {
  return Object.values(progress).some(p=>
    Boolean(p.weightKg?.trim()) || Boolean(p.notes?.trim()) ||
    Boolean(p.completedSets?.some(Boolean)) ||
    Boolean(p.setEntries?.some(s=>Boolean(
      s.loadKg || s.actualReps || s.durationSeconds || s.speedKmh ||
      s.distanceKm || s.actualRounds || s.rir || s.rpe || s.notes ||
      s.sideEntries || s.segments?.length ||
      (s.metrics && Object.values(s.metrics).some(Boolean))
    )))
  );
}
export function shouldArchiveOnSwitch(doc:DiaryDocument):boolean {
  const {plan,progress,sessions}=doc;
  if (plan.source==='template' &&
      sessions.every(s=>s.planId!==plan.id) &&
      !hasSavedExerciseInputs(progress)) return false;
  return Boolean(plan.splits.some(s=>s.exercises.length) ||
    sessions.some(s=>s.planId===plan.id) ||
    Object.values(progress).some(p=>p.completedSets?.some(Boolean) || p.setEntries?.some(e=>e.completed)));
}
export function archiveSummary(archive:PlanArchive,doc:DiaryDocument) {
  const sessions=archiveSessions(doc.sessions,archive.plan.id);
  const actual=sessions.filter(s=>s.completedSets>0);
  const last=actual[0]?.date;
  const first=actual[actual.length-1]?.date;
  return {sessions,workouts:actual.length,first,last,exercises:archive.plan.splits.reduce((n,s)=>n+s.exercises.length,0),kind:archiveCategory(archive,doc.plan,doc.archivedPlans,doc.sessions)};
}
export function removeArchiveFromDiary(doc:DiaryDocument,id:string):DiaryDocument {
  if(!doc.archivedPlans.some(a=>a.id===id))return doc;
  return {...doc,
    archivedPlans:doc.archivedPlans.filter(a=>a.id!==id),
    deletedArchiveIds:[...new Set([...(doc.deletedArchiveIds??[]),id])],
  };
}
export type TrainingCycleSummary = {
  recordedWorkouts:number;
  daysSinceFirst:number|null;
  latestWorkout:string|null;
  advice:string;
};
export function summarizeTrainingCycle(doc:DiaryDocument, today:string):TrainingCycleSummary {
  const sessions=archiveSessions(doc.sessions,doc.plan.id).filter(s=>s.completedSets>0);
  const first=[...sessions].sort((a,b)=>a.date.localeCompare(b.date))[0]?.date;
  const latest=sessions[0]?.date??null;
  const daysSinceFirst=first?Math.max(0,Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(first+'T12:00:00Z'))/86400000)):null;
  const advice=sessions.length===0
    ?'Sem séries registradas nesta ficha. Primeiro experimente uma rotina consistente; não é necessário trocá-la por calendário.'
    :daysSinceFirst!==null&&daysSinceFirst<28
      ?'Você ainda está acumulando registros. Vale manter movimentos principais para comparar desempenho e técnica.'
      :'Antes de mudar, compare execução, cargas, esforço, recuperação e objetivos. Trocar todos os exercícios não é obrigatório.';
  return {recordedWorkouts:sessions.length,daysSinceFirst,latestWorkout:latest,advice};
}
export function archiveCycle(doc:DiaryDocument, oldPlan:WorkoutPlan, makeId:()=>string):PlanArchive {
  return {id:makeId(),archivedAt:new Date().toISOString(),plan:structuredClone(oldPlan),kind:'cycle',
    progress:structuredClone(doc.progress),sessionDates:structuredClone(doc.sessionDates)};
}

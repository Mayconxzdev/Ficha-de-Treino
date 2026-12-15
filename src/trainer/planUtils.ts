import {parseSeconds, validPrescription} from '../utils/trainingPrescription';
import type { DiaryDocument } from '../types/diary';
import type { WorkoutPlan, WorkoutSplit, WorkoutExercise } from '../types/workout';
import { archivePlan } from '../utils/diary';
import {shouldArchiveOnSwitch} from '../utils/planLifecycle';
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

export function duplicateTrainerSplit(plan: WorkoutPlan, splitId: string): WorkoutPlan {
  if (plan.splits.length >= 80) throw new Error('Limite de 80 divisões atingido.');
  const idx = plan.splits.findIndex((s) => s.id === splitId);
  if (idx < 0) return plan;
  const source = plan.splits[idx];
  const code = nextSplitCode(plan.splits);
  const copy: WorkoutSplit = {
    ...structuredClone(source),
    id: `split-${crypto.randomUUID()}`,
    code,
    title: source.title ? `${source.title} (cópia)` : code,
    exercises: source.exercises.map((e) => ({ ...structuredClone(e), id: `ex-${crypto.randomUUID()}`, weightKg: '' })),
  };
  const splits = [...plan.splits];
  splits.splice(idx + 1, 0, copy);
  return { ...plan, updatedAt: now(), splits };
}

export function duplicateTrainerExercise(plan: WorkoutPlan, splitId: string, exerciseId: string): WorkoutPlan {
  return {
    ...plan,
    updatedAt: now(),
    splits: plan.splits.map((split) => {
      if (split.id !== splitId || split.exercises.length >= 250) return split;
      const idx = split.exercises.findIndex((e) => e.id === exerciseId);
      if (idx < 0) return split;
      const copy: WorkoutExercise = {
        ...structuredClone(split.exercises[idx]),
        id: `ex-${crypto.randomUUID()}`,
        weightKg: '',
      };
      const exercises = [...split.exercises];
      exercises.splice(idx + 1, 0, copy);
      return { ...split, exercises };
    }),
  };
}

export function reorderTrainerSplits(plan: WorkoutPlan, fromIndex: number, toIndex: number): WorkoutPlan {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= plan.splits.length || toIndex >= plan.splits.length) {
    return plan;
  }
  const splits = [...plan.splits];
  const [moved] = splits.splice(fromIndex, 1);
  splits.splice(toIndex, 0, moved);
  return { ...plan, updatedAt: now(), splits };
}

export function clonePlanAsNewStudent(plan: WorkoutPlan, studentName: string): WorkoutPlan {
  const cloned = cloneForStudent(plan);
  return {
    ...cloned,
    studentName: studentName.trim() || 'Novo aluno',
  };
}

export function updateTrainerExercise(plan: WorkoutPlan, splitId: string, exercise: WorkoutExercise): WorkoutPlan {
  return {...plan, updatedAt: now(), splits: plan.splits.map(split => split.id !== splitId ? split : {
    ...split, exercises: split.exercises.map(e=>e.id === exercise.id ? {...exercise,id:e.id} : e),
  })};
}

/** Inline trainer edits update simple fields cleanly without stripping custom targets, stages, fields, tempo, or grouping. */
export function patchTrainerExerciseInline(exercise: WorkoutExercise, patch: Partial<WorkoutExercise>): WorkoutExercise {
  const next: WorkoutExercise = {
    ...exercise,
    ...patch,
    prescription: exercise.prescription ? structuredClone(exercise.prescription) : undefined,
  };
  if (patch.sets !== undefined) {
    if (next.prescription?.targets) {
      next.prescription.targets = next.prescription.targets.slice(0, next.sets);
    }
    next.setLabels = undefined;
  }
  if (patch.reps !== undefined && next.prescription?.workSeconds !== undefined) {
    const parsedSeconds = parseSeconds(patch.reps);
    if (parsedSeconds !== undefined) {
      next.prescription.workSeconds = parsedSeconds;
    } else if (!next.prescription.protocol && /^\d+(?:\s*[-–/]\s*\d+)?\s*(?:reps?)?$/i.test(patch.reps.trim())) {
      next.prescription.workSeconds = undefined;
    }
    next.setLabels = undefined;
  } else if (patch.reps !== undefined) {
    next.setLabels = undefined;
  }
  if (patch.sets !== undefined || patch.reps !== undefined) {
    const hasCustomStructure = Boolean(
      next.prescription?.targets?.some((t) => t.target || t.durationSeconds !== undefined)
      || next.prescription?.stages?.length
      || next.prescription?.fields !== undefined
      || next.prescription?.protocol,
    );
    next.prescriptionLabel = hasCustomStructure ? undefined : `${next.sets}×${next.reps.trim() || exercise.reps}`;
  }
  if (patch.restSeconds !== undefined) {
    next.restLabel = undefined;
    if (next.prescription?.recoverySeconds !== undefined) {
      next.prescription.recoverySeconds = patch.restSeconds;
    }
    if (next.prescription?.targets?.length) {
      const uniformOverride = next.prescription.targets.every(
        (t) => t.recoverySeconds === undefined || t.recoverySeconds === exercise.restSeconds
      );
      if (uniformOverride) {
        next.prescription.targets = next.prescription.targets.map((t) =>
          t.recoverySeconds === undefined ? t : { ...t, recoverySeconds: patch.restSeconds }
        );
      }
    }
  }
  return next;
}

/** Keep finished sessions, measurements and archived plans when an adult student accepts a new plan. */
export function acceptPlan(existing: DiaryDocument | null, offered: WorkoutPlan): DiaryDocument {
  const plan=cloneForStudent(offered);
  if (!existing) return {schemaVersion:3,plan,progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:plan.splits[0]?.id??''};
  const shouldArchive = shouldArchiveOnSwitch(existing);
  if(existing.archivedPlans.length>=500)throw new Error('Limite de fichas arquivadas alcançado. Exporte e revise o histórico antes de substituir a ficha.');
  const archived = archivePlan(existing.plan,new Date().toISOString(),'cycle');
  archived.progress = structuredClone(existing.progress);
  archived.sessionDates = structuredClone(existing.sessionDates);
  return {
    ...existing, plan, progress:{}, sessionDates:{}, activeSplitId:plan.splits[0]?.id??'',
    archivedPlans:shouldArchive ? [archived,...existing.archivedPlans] : [...existing.archivedPlans],
    sessions:[...existing.sessions],measurements:[...existing.measurements],
  };
}

const optStr = (v: unknown, max: number) => v === undefined || (typeof v === 'string' && v.length <= max);
const optStrArr = (v: unknown, maxItems: number, maxLen: number) =>
  v === undefined || (Array.isArray(v) && v.length <= maxItems && v.every((x) => typeof x === 'string' && x.length <= maxLen));

export function validateTrainerPlan(plan: unknown): plan is WorkoutPlan {
  if (!plan || typeof plan !== 'object') return false;
  const p=plan as Partial<WorkoutPlan>;
  if(typeof p.id!=='string'||!p.id||p.id.length>140||typeof p.studentName!=='string'||p.studentName.length>140||typeof p.planTitle!=='string'||p.planTitle.length>180||!optStr(p.goal,240)||!optStr(p.cycle,140)||!Array.isArray(p.splits)||!p.splits.length||p.splits.length>80) return false;
  const usedSplitIds=new Set<string>(),usedExerciseIds=new Set<string>();
  return p.splits.every((split: WorkoutSplit)=>{
    if(!split||typeof split.id!=='string'||!split.id||split.id.length>140||usedSplitIds.has(split.id)||typeof split.code!=='string'||split.code.length>40||typeof split.title!=='string'||split.title.length>120||!optStr(split.focus,180)||!Array.isArray(split.exercises)||split.exercises.length>250) return false;
    usedSplitIds.add(split.id);
    return split.exercises.every((e:WorkoutExercise)=>{
      if(!e||typeof e.id!=='string'||!e.id||e.id.length>140||usedExerciseIds.has(e.id)||typeof e.name!=='string'||!e.name.trim()||e.name.length>180||!Number.isInteger(e.sets)||e.sets<1||e.sets>30||typeof e.reps!=='string'||e.reps.length>100||!Number.isInteger(e.restSeconds)||e.restSeconds<0||e.restSeconds>36000||!validPrescription(e.prescription)) return false;
      if(!optStr(e.notes,1000)||!optStr(e.plainSubtitle,240)||!optStr(e.prescriptionLabel,120)||!optStr(e.restLabel,80)||!optStr(e.prescribedLoad,80)||!optStr(e.methodNotes,400)||!optStr(e.tip,500)||!optStrArr(e.setLabels,30,80)||!optStrArr(e.steps,30,500)||!optStrArr(e.imagePaths,10,300)) return false;
      usedExerciseIds.add(e.id);
      return true;
    });
  });
}

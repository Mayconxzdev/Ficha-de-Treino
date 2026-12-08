import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Search, X } from 'lucide-react';
import { EXERCISE_CATALOG, getExerciseImageUrls } from '../data/exerciseCatalog';
import type { EquipmentType, ExerciseTemplate, WorkoutExercise } from '../types/workout';
import { normalizeText } from '../utils/workoutParser';
import { loadExtendedCatalog } from '../data/extendedCatalog';
import { mergeCatalogs } from '../data/catalogRegistry';
import {PrescriptionEditor} from './PrescriptionEditor';
import {getPrescription,validPrescription} from '../utils/trainingPrescription';
import { replaceExercisePreservingId } from '../utils/diary';
import { sanitizeEditedExercise } from '../utils/exerciseMediaSafety';

const EQUIPMENT: EquipmentType[] = ['Barra', 'Halteres', 'Máquina', 'Polia', 'Peso corporal', 'Barra W', 'Barra H', 'Smith', 'Esteira', 'Bastão', 'Kettlebell', 'Cardio', 'Acessório'];

interface Props {
  exercise: WorkoutExercise;
  onSave: (exercise: WorkoutExercise) => void;
  onClose: () => void;
}

export function EditExerciseModal({ exercise, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<WorkoutExercise>({ ...exercise });
  const [query, setQuery] = useState('');
  const [extra,setExtra]=useState<ExerciseTemplate[]>([]);
  const [showCatalog, setShowCatalog] = useState(false);
  useEffect(()=>{if(!showCatalog)return;let alive=true;loadExtendedCatalog().then(v=>{if(alive)setExtra(v);}).catch(()=>{});return()=>{alive=false;};},[showCatalog]);
  const [advanced, setAdvanced] = useState(false);
  const [saveError,setSaveError]=useState("");
  useEffect(() => { setDraft({ ...exercise }); setQuery(''); setShowCatalog(false); setAdvanced(false); }, [exercise.id]);

  const catalog = useMemo(() => mergeCatalogs(EXERCISE_CATALOG, extra), [extra]);
  const filtered = useMemo(() => {
    const term = normalizeText(query);
    if (!term) {
      // When opening, suggest the current movement first, including variants by equipment.
      const words = normalizeText(exercise.name).split(' ').filter((w) => w.length >= 4);
      return catalog.filter((item) => words.some((word) => normalizeText(item.name).includes(word))).slice(0, 18);
    }
    return catalog.filter((item) =>
      normalizeText([item.name, item.englishName, item.equipment, ...item.aliases].join(' ')).includes(term)
    ).slice(0, 35);
  }, [query, exercise.name, catalog]);

  const choose = (template: ExerciseTemplate) => {
    setDraft((current) => replaceExercisePreservingId(exercise, {
      ...current,
      templateId: template.id,
      visualEquipment: template.equipment,
      name: template.name,
      equipment: template.equipment,
      primaryMuscles: template.primaryMuscles,
      secondaryMuscles: template.secondaryMuscles,
      imagePaths: template.imagePaths,
      gifPath: template.gifPath,
      steps: template.steps,
      tip: template.tip,
      plainSubtitle: undefined,
      explanations: undefined,
    }));
    setShowCatalog(false);
  };

  const update = <K extends keyof WorkoutExercise>(name: K, value: WorkoutExercise[K]) => {
    setDraft((v) => ({ ...v, [name]: value }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name || !Number.isInteger(draft.sets) || draft.sets < 1 || draft.sets > 30 || (!draft.reps.trim()&&!draft.prescription?.fields&&!draft.prescription?.stages?.length&&!draft.prescription?.endCondition)||!validPrescription(draft.prescription)) {setSaveError("Confira nome, número de blocos, metas e etapas. Há uma configuração inválida ou incompleta.");return;}
    setSaveError("");
    const matchedTemplate = catalog.find(item=>item.id === draft.templateId);
    const changedPrescription = draft.sets !== exercise.sets || draft.reps !== exercise.reps || draft.trainingMethod!==exercise.trainingMethod || JSON.stringify(draft.prescription)!==JSON.stringify(exercise.prescription);
    const manuallyEditedLabel = draft.prescriptionLabel !== exercise.prescriptionLabel;
    const finalExercise: WorkoutExercise = sanitizeEditedExercise(exercise, {
      ...draft,
      id: exercise.id,
      name,
      reps: draft.reps.trim(),
      restSeconds: Math.max(0, Math.min(36000, Math.floor(draft.restSeconds))),
      prescriptionLabel: manuallyEditedLabel ? (draft.prescriptionLabel?.trim() || undefined)
        : changedPrescription ? `${draft.sets}×${draft.reps.trim()}` : draft.prescriptionLabel,
      setLabels: draft.sets === exercise.sets && draft.reps === exercise.reps ? draft.setLabels : undefined,
      restLabel: draft.restSeconds !== exercise.restSeconds ? undefined : draft.restLabel,
      plainSubtitle:changedPrescription?undefined:draft.plainSubtitle,
      explanations:changedPrescription?undefined:draft.explanations,
      notes: draft.notes?.trim() ?? '',
    }, matchedTemplate);
    onSave(finalExercise);
  };

  const field = 'min-h-[42px] w-full rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100';
  const label = 'block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1';

  return <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={`Editar ${exercise.name}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="w-full sm:max-w-xl max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171719] border border-stone-200 dark:border-zinc-700 overflow-hidden shadow-2xl">
      <div className="p-4 sm:px-5 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3">
        <div><h2 className="text-base font-semibold">Editar exercício</h2><p className="text-xs text-stone-500 dark:text-zinc-400">O histórico anterior é preservado</p></div>
        <button onClick={onClose} aria-label="Fechar edição" className="h-11 w-11 flex items-center justify-center rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800"><X className="w-5 h-5" /></button>
      </div>
      <form id="edit-exercise-form" onSubmit={submit} className="overflow-y-auto p-5 space-y-4">
        <button type="button" onClick={() => setShowCatalog((v) => !v)} className="w-full min-h-[44px] inline-flex justify-center items-center gap-2 bg-neutral-100 text-neutral-900 dark:bg-[#202020] dark:text-neutral-100 rounded-xl border border-neutral-300 dark:border-[#303030] font-semibold text-sm">
          <ArrowLeftRight className="w-4 h-4" /> Trocar por outro exercício ou variação
        </button>
        {showCatalog && <div className="rounded-xl border border-stone-200 dark:border-zinc-700 overflow-hidden">
          <div className="relative p-2"><Search className="absolute w-4 h-4 left-5 top-5 text-stone-400" /><input autoFocus className={field + ' pl-10'} placeholder="Ex.: supino reto halteres, smith, polia..." value={query} onChange={(e) => setQuery(e.target.value)}/></div>
          <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 dark:divide-zinc-800">
            {filtered.length === 0 ? <p className="p-4 text-xs text-stone-500">Sem resultados. Você pode preencher manualmente os campos abaixo.</p> : filtered.map((item) => {
              const image = getExerciseImageUrls(item.imagePaths);
              return <button type="button" key={item.id} onClick={() => choose(item)} className="w-full px-3 py-2 flex items-center gap-3 text-left hover:bg-stone-50 dark:hover:bg-zinc-800 min-h-14">
                {image ? <img src={image[0]} alt="" loading="lazy" className="w-10 h-10 rounded-lg object-cover" /> : <div className="w-10 h-10 bg-stone-100 dark:bg-zinc-900 rounded-lg flex items-center justify-center text-stone-400"><ArrowLeftRight className="w-4 h-4"/></div>}
                <span className="flex-1 min-w-0"><span className="block text-sm font-medium">{item.name}</span><span className="block text-xs text-stone-500">{item.equipment}</span></span>
                {item.id === draft.templateId && <Check className="w-4 h-4 text-neutral-900 dark:text-neutral-100"/>}
              </button>;
            })}
          </div>
        </div>}
        <div><label className={label} htmlFor="edit-exercise-name">Nome do exercício</label><input id="edit-exercise-name" className={field} value={draft.name} maxLength={120} onChange={(e) => update('name',e.target.value)} required /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={label} htmlFor="edit-equipment">Equipamento</label><select id="edit-equipment" className={field} value={draft.equipment ?? 'Acessório'} onChange={(e) => update('equipment', e.target.value as EquipmentType)}>{EQUIPMENT.map((v) => <option key={v}>{v}</option>)}</select></div>
          <div><label className={label} htmlFor="edit-phase">Etapa</label><select id="edit-phase" className={field} value={draft.phase ?? 'workout'} onChange={(e) => update('phase', e.target.value as 'warmup' | 'workout')}><option value="warmup">Aquecimento</option><option value="workout">Treino principal</option></select></div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className={label} htmlFor="edit-sets">{getPrescription(draft).rowName}s</label><input id="edit-sets" type="number" min="1" max="30" className={field} value={draft.sets} onChange={(e) => setDraft(v=>({...v,sets:Math.max(1,Math.min(30,Number(e.target.value))),setLabels:undefined,prescription:v.prescription?{...v.prescription,targets:v.prescription.targets?.slice(0,Math.max(1,Number(e.target.value)))}:undefined}))} required /></div>
          <div><label className={label} htmlFor="edit-reps">Reps/tempo</label><input id="edit-reps" className={field} value={draft.reps} maxLength={100} onChange={(e) => setDraft(v=>({...v,reps:e.target.value,setLabels:undefined,prescription:v.prescription?{...v.prescription,workSeconds:undefined}:undefined}))} /></div>
          <div><label className={label} htmlFor="edit-rest">Descanso (s)</label><input id="edit-rest" type="number" min="0" max="36000" className={field} value={draft.restSeconds} onChange={(e) => setDraft(v=>({...v,restSeconds:Number(e.target.value),restLabel:undefined,prescription:v.prescription?{...v.prescription,recoverySeconds:undefined}:undefined}))}/></div>
        </div>
        <div><label className={label} htmlFor="edit-note">Orientações pessoais</label><textarea id="edit-note" rows={2} maxLength={1500} value={draft.notes ?? ''} onChange={(e) => update('notes', e.target.value)} className={field+' py-2'}/></div>
        {saveError&&<p role="alert" className="text-xs text-red-600 dark:text-red-300">{saveError}</p>}
        <PrescriptionEditor exercise={draft} onChange={setDraft}/>
        <button type="button" onClick={() => setAdvanced(v => !v)} className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 underline">{advanced ? 'Ocultar' : 'Mostrar'} opções avançadas</button>
        {advanced && <div className="space-y-3 border-t border-stone-200 dark:border-zinc-800 pt-3">
          <div><label className={label}>Orientação do método</label><textarea className={field+' py-2'} rows={2} value={draft.methodNotes??''} onChange={e=>update('methodNotes',e.target.value)} placeholder="Ex.: aumentar carga a cada série, micropausa de 10 s" /></div>
          <div><label className={label}>Prescrição exibida</label><input className={field} value={draft.prescriptionLabel ?? ''} onChange={(e) => update('prescriptionLabel', e.target.value)} placeholder="Ex.: 4x5, 15-12-10" /></div>
          <div><label className={label}>Carga prescrita</label><input className={field} value={draft.prescribedLoad ?? ''} onChange={(e) => update('prescribedLoad', e.target.value)} /></div>
          <div><label className={label}>Dica de execução</label><textarea rows={2} className={field+' py-2'} value={draft.tip ?? ''} onChange={(e) => update('tip', e.target.value)} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.hideWeightInput ?? false} onChange={(e) => update('hideWeightInput', e.target.checked)}/> Não pedir carga (mobilidade/cardio)</label>
        </div>}
      </form>
      <div className="border-t border-neutral-200 dark:border-[#303030] p-4 flex justify-end gap-3"><button onClick={onClose} className="px-4 h-11 rounded-xl text-sm">Cancelar</button><button form="edit-exercise-form" type="submit" className="px-5 h-11 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-white rounded-xl font-semibold text-white dark:text-neutral-950 text-sm">Salvar alteração</button></div>
    </div>
  </div>;
}
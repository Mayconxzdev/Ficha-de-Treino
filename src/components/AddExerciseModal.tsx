import {validPrescription} from '../utils/trainingPrescription';
import { useEffect, useMemo, useState } from 'react';
import {PrescriptionEditor} from './PrescriptionEditor';
import { Plus, Search, X } from 'lucide-react';
import { loadExtendedCatalog } from '../data/extendedCatalog';
import { mergeCatalogs } from '../data/catalogRegistry';
import { EXERCISE_CATALOG, getExerciseImageUrls } from '../data/exerciseCatalog';
import type { ExerciseTemplate, WorkoutExercise } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { normalizeText } from '../utils/workoutParser';

interface AddExerciseModalProps {
  isOpen: boolean;
  splitCode: string;
  onClose: () => void;
  onAdd: (exercise: WorkoutExercise) => void;
}

export function AddExerciseModal({
  isOpen,
  splitCode,
  onClose,
  onAdd,
}: AddExerciseModalProps) {
  const [query, setQuery] = useState('');
  const [extra,setExtra]=useState<ExerciseTemplate[]>([]);
  const [extraStatus,setExtraStatus]=useState('');
  useEffect(()=>{if(!isOpen)return;let active=true;setExtraStatus('Carregando acervo ampliado...');
    loadExtendedCatalog().then(items=>{if(active){setExtra(items);setExtraStatus('');}}).catch(()=>{if(active)setExtraStatus('Acervo ampliado indisponível; catálogo principal continua funcionando.');});
    return ()=>{active=false;};},[isOpen]);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState('10–12');
  const [restSeconds, setRestSeconds] = useState(60);
  const [config,setConfig]=useState<Partial<WorkoutExercise>>({});
  const [showTechnique,setShowTechnique]=useState(false);
  const [keepOpen,setKeepOpen]=useState(false);
  const [addedCount,setAddedCount]=useState(0);
  const [configError,setConfigError]=useState("");
  useEffect(()=>{if(isOpen){setQuery('');setSets(3);setReps('10–12');setRestSeconds(60);setConfig({});setShowTechnique(false);setKeepOpen(false);setAddedCount(0);setConfigError("");}},[isOpen]);

  const catalog = useMemo(() => mergeCatalogs(EXERCISE_CATALOG, extra), [extra]);
  const filtered = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return catalog.slice(0,130);
    return catalog.filter((item) => {
      const hay = normalizeText(
        [
          item.name,
          item.englishName,
          item.equipment,
          ...item.aliases,
          ...item.primaryMuscles.map((m) => MUSCLE_LABELS_PT[m]),
        ].join(' ')
      );
      return hay.includes(q);
    }).slice(0,160);
  }, [query, catalog]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tpl: ExerciseTemplate) => {
    if(!validPrescription(config.prescription)){setConfigError("Confira as metas e etapas antes de adicionar.");return;}
    onAdd({
      ...config,
      id: `custom-${tpl.id}-${Date.now()}`,
      templateId: tpl.id,
      visualEquipment: tpl.equipment,
      name: tpl.name,
      sets,
      reps: reps.trim() || '10–12',
      restSeconds,
      weightKg: '',
      equipment: tpl.equipment,
      primaryMuscles: tpl.primaryMuscles,
      secondaryMuscles: tpl.secondaryMuscles,
      imagePaths: tpl.imagePaths,
      gifPath: tpl.gifPath,
      steps: tpl.steps,
      tip: tpl.tip,
    });
    setQuery('');
    if (keepOpen) {
      setAddedCount((c) => c + 1);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-exercise-title"
    >
      <div className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
          <div>
            <h2
              id="add-exercise-title"
              className="text-base font-semibold text-neutral-900 dark:text-neutral-100"
            >
              Adicionar ao {splitCode}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Catálogo em PT-BR + base aberta ampliada ({catalog.length} exercícios disponíveis)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar catálogo de exercícios"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Quick Sets/Reps Config */}
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 space-y-3 overflow-y-auto max-h-[45dvh] shrink-0">
          <div className="relative">
            <Search
              className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Buscar exercício por nome ou músculo
            </label>
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por exercício ou músculo (ex: peito, remada)..."
              className="w-full min-h-[44px] rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 pl-10 pr-3.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label
                htmlFor="new-sets"
                className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1"
              >
                Séries
              </label>
              <select
                id="new-sets"
                value={sets}
                onChange={(e) => {const count=Number(e.target.value);setSets(count);setConfig(v=>({...v,prescription:v.prescription?{...v.prescription,targets:v.prescription.targets?.slice(0,count)}:undefined}));}}
                className="w-full min-h-[40px] rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-2.5 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
              >
                {Array.from({length:30},(_,i)=>i+1).map((n) => (
                  <option key={n} value={n}>
                    {n} séries
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-reps"
                className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1"
              >
                Reps/tempo
              </label>
              <input
                id="new-reps"
                type="text"
                value={reps}
                onChange={(e) => {setReps(e.target.value);setConfig(v=>({...v,prescription:v.prescription?{...v.prescription,workSeconds:undefined}:undefined}));}}
                className="w-full min-h-[40px] rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-2.5 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
              />
            </div>
            <div>
              <label
                htmlFor="new-rest"
                className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1"
              >
                Descanso
              </label>
              <input type="number" min="0" max="36000" id="new-rest"
                value={restSeconds}
                onChange={(e) => {setRestSeconds(Math.max(0,Math.min(36000,Math.floor(Number(e.target.value)||0))));setConfig(v=>({...v,prescription:v.prescription?{...v.prescription,recoverySeconds:undefined}:undefined}));}}
                className="w-full min-h-[40px] rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-2.5 text-sm font-mono tabular-nums text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 underline underline-offset-2 min-h-10" aria-expanded={showTechnique} onClick={()=>setShowTechnique(v=>!v)}>{showTechnique?"Ocultar":"Configurar"} técnica e alvos</button>
            <label className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300 min-h-10 cursor-pointer">
              <input type="checkbox" checked={keepOpen} onChange={(e)=>setKeepOpen(e.target.checked)} className="accent-neutral-900 dark:accent-white" />
              <span>Continuar adicionando{addedCount > 0 ? ` (${addedCount})` : ''}</span>
            </label>
          </div>
          {configError&&<p className="text-xs text-red-600" role="alert">{configError}</p>}
          {showTechnique&&<PrescriptionEditor exercise={{id:"new",name:query||"Novo exercício",sets,reps,restSeconds,...config}} onChange={next=>{setSets(next.sets);setReps(next.reps);setRestSeconds(next.restSeconds);setConfig({trainingMethod:next.trainingMethod,prescription:next.prescription,hideWeightInput:next.hideWeightInput});}}/>}
        </div>

        <button type="button" disabled={!query.trim()} onClick={() => {
          const name=query.trim().slice(0,120);
          if (!name) return;
          if(!validPrescription(config.prescription)){setConfigError("Confira as metas e etapas antes de adicionar.");return;}
          onAdd({...config,id:`custom-manual-${crypto.randomUUID()}`,name,sets,reps:reps.trim() || (config.prescription?.fields||config.prescription?.stages?.length||config.prescription?.endCondition?'':'10'),restSeconds,phase:'workout',equipment:'Acessório',weightKg:''});
          setQuery('');
          if (keepOpen) setAddedCount((c) => c + 1);
          else onClose();
        }} className="w-full min-h-[44px] px-5 text-xs font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-neutral-800 text-left disabled:opacity-50 hover:bg-neutral-50 dark:hover:bg-neutral-900">+ Criar exercício personalizado com este nome</button>
        {extraStatus && <p className="px-5 py-2 text-[11px] text-neutral-500" role="status">{extraStatus}</p>}
        {/* Results List */}
        <div className="overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 flex-1">
          {filtered.length === 0 ? (
            <div className="py-12 px-5 text-center text-sm text-neutral-500 dark:text-neutral-400">
              Nenhum exercício encontrado para "{query}".
            </div>
          ) : (
            filtered.map((tpl) => {
              const thumbs = getExerciseImageUrls(tpl.imagePaths);
              const gifThumb: string | null = null;
              const muscleText = tpl.primaryMuscles
                .map((m) => MUSCLE_LABELS_PT[m])
                .join(', ');

              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 shrink-0 ${
                        gifThumb ? 'bg-white' : 'bg-neutral-100 dark:bg-neutral-900'
                      }`}
                    >
                      {thumbs ? (
                        <img
                          src={thumbs[0]}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : gifThumb ? (
                        <img
                          src={gifThumb}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain p-0.5"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {tpl.name}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                        {muscleText} · {tpl.equipment}
                      </p>
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-neutral-700 dark:text-neutral-300 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
import {useCatalogReady} from './useCatalogReady';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp } from 'lucide-react';
import {ExerciseThumbnail} from './ExerciseThumbnail';
import {gymGifUrl} from '../data/gymGifCatalog';
import { resolveCatalogVisual, getExerciseImageUrls } from '../data/exerciseCatalog';
import {manualSchematicFrames} from '../data/manualIllustrations';
import { EQUIPMENT_OPTIONS } from '../data/taxonomies';
import type { EquipmentType, WorkoutExercise } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { getPrescription } from '../utils/trainingPrescription';
import { PrescriptionEditor } from './PrescriptionEditor';

export const EQUIPMENT_LIST: EquipmentType[] = [...EQUIPMENT_OPTIONS];

export interface TargetFieldMeta {
  label: string;
  placeholder: string;
  showTarget: boolean;
}

export function getTargetFieldMeta(draft: WorkoutExercise): TargetFieldMeta {
  const p = getPrescription(draft);
  if (draft.prescription?.stages?.length) {
    return { label: 'Alvo geral', placeholder: 'Ex.: 3 blocos', showTarget: false };
  }
  if (p.protocol === 'emom') {
    return { label: 'Alvo por minuto', placeholder: 'Ex.: 10–12 reps', showTarget: true };
  }
  if (p.protocol === 'amrap' || p.metric === 'duration' || p.protocol === 'hiit' || p.protocol === 'tabata' || p.protocol === 'interval') {
    return { label: 'Duração', placeholder: 'Ex.: 30 s ou 1 min', showTarget: true };
  }
  if (p.metric === 'cardio') {
    return { label: 'Duração ou meta', placeholder: 'Ex.: 20 min', showTarget: true };
  }
  if (p.metric === 'duration-rounds') {
    return { label: 'Duração e voltas', placeholder: 'Ex.: 10 min', showTarget: true };
  }
  if (p.metric === 'load-duration' || p.metric === 'duration-reps' || p.metric === 'load-duration-reps') {
    return { label: 'Duração / alvo', placeholder: 'Ex.: 40 s', showTarget: true };
  }
  if (draft.prescription?.fields?.length) {
    return { label: 'Alvo', placeholder: 'Ex.: 10–12', showTarget: true };
  }
  return { label: 'Repetições', placeholder: 'Ex.: 10–12', showTarget: true };
}

interface ExerciseConfigFormProps {
  draft: WorkoutExercise;
  onChange: (next: WorkoutExercise) => void;
  allowIdentityEdit?: boolean;
  onSwapRequested?: () => void;
  swapLabel?: string;
  error?: string;
}

export function ExerciseConfigForm({
  draft,
  onChange,
  allowIdentityEdit = true,
  onSwapRequested,
  swapLabel = 'Trocar exercício',
  error,
}: ExerciseConfigFormProps) {
  const hasNonStraight = Boolean(
    (draft.trainingMethod && draft.trainingMethod !== 'straight')
    || draft.prescription?.protocol
    || draft.prescription?.fields?.length
    || draft.prescription?.stages?.length
    || draft.prescription?.targets?.some((t) => t.target || t.load || t.durationSeconds !== undefined)
  );
  const [showTechnique, setShowTechnique] = useState(hasNonStraight);
  const [showAdvanced, setShowAdvanced] = useState(Boolean(draft.prescribedLoad || draft.methodNotes));
  const [editingIdentity, setEditingIdentity] = useState(allowIdentityEdit && !draft.templateId);
  const [setsInput, setSetsInput] = useState(String(draft.sets));
  const [restInput, setRestInput] = useState(String(draft.restSeconds));
  const setsFocused = useRef(false);
  const restFocused = useRef(false);

  useEffect(() => {
    if (!setsFocused.current) setSetsInput(String(draft.sets));
  }, [draft.id, draft.templateId, draft.sets]);

  useEffect(() => {
    if (!restFocused.current) setRestInput(String(draft.restSeconds));
  }, [draft.id, draft.templateId, draft.restSeconds]);

  const p = getPrescription(draft);
  const targetMeta = getTargetFieldMeta(draft);
  useCatalogReady(draft.templateId);
  const matched=resolveCatalogVisual(draft);
  const thumb = getExerciseImageUrls(matched?.imagePaths)?.[0];
  const muscleSummary = draft.primaryMuscles?.map((m) => MUSCLE_LABELS_PT[m]).join(', ');

  const field = 'min-h-[42px] w-full rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100';
  const label = 'block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1';

  return (
    <div className="space-y-4">
      {/* Selected Movement Summary Card */}
      <div className="rounded-xl border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#1C1C1C] p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-neutral-200 dark:border-[#303030] bg-white dark:bg-neutral-900 shrink-0 flex items-center justify-center">
            <ExerciseThumbnail photo={thumb} gif={gymGifUrl(matched,draft.equipment)} illustration={manualSchematicFrames(matched?.id,draft.equipment)[0]}/>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
              {draft.name || 'Exercício personalizado'}
            </p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
              {[draft.equipment, muscleSummary].filter(Boolean).join(' · ') || 'Personalizado'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {allowIdentityEdit && draft.templateId && (
            <button
              type="button"
              onClick={() => setEditingIdentity((v) => !v)}
              className="min-h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-[#303030] bg-white dark:bg-[#171717] text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626]"
            >
              {editingIdentity ? 'Ocultar nome' : 'Ajustar'}
            </button>
          )}
          {onSwapRequested && (
            <button
              type="button"
              onClick={onSwapRequested}
              className="min-h-9 px-2.5 rounded-lg border border-neutral-300 dark:border-[#3A3A3A] bg-white dark:bg-[#171717] text-xs font-semibold text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-[#262626] inline-flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{swapLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Name & Equipment (shown for custom/edit or when Ajustar is clicked) */}
      {(editingIdentity || !draft.templateId) && (
        <div className="space-y-3">
          <div>
            <label className={label} htmlFor="cfg-exercise-name">Nome do exercício</label>
            <input
              id="cfg-exercise-name"
              className={field}
              value={draft.name}
              maxLength={120}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              placeholder="Ex.: Elevação pélvica unilateral"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="cfg-equipment">Equipamento</label>
              <select
                id="cfg-equipment"
                className={field}
                value={draft.equipment ?? 'Acessório'}
                onChange={(e) => onChange({ ...draft, equipment: e.target.value as EquipmentType })}
              >
                {EQUIPMENT_LIST.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="cfg-phase">Etapa do treino</label>
              <select
                id="cfg-phase"
                className={field}
                value={draft.phase ?? 'workout'}
                onChange={(e) => onChange({ ...draft, phase: e.target.value as 'warmup' | 'workout' })}
              >
                <option value="workout">Treino principal</option>
                <option value="warmup">Aquecimento</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Essential Parameters */}
      <div className={`grid gap-3 ${targetMeta.showTarget ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <div>
          <label className={label} htmlFor="cfg-sets">{p.rowName}s</label>
          <input
            id="cfg-sets"
            type="number"
            min="1"
            max="30"
            className={field}
            value={setsInput}
            onFocus={() => {
              setsFocused.current = true;
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setSetsInput(raw);
              if (raw.trim() === '') return;
              const parsed = Math.floor(Number(raw));
              if (!Number.isFinite(parsed) || parsed < 1) return;
              const count = Math.min(30, parsed);
              onChange({
                ...draft,
                sets: count,
                setLabels: undefined,
              });
            }}
            onBlur={() => {
              setsFocused.current = false;
              const count = Math.max(1, Math.min(30, Math.floor(Number(setsInput) || draft.sets || 1)));
              setSetsInput(String(count));
              if (count !== draft.sets) {
                onChange({
                  ...draft,
                  sets: count,
                  setLabels: undefined,
                  prescription: draft.prescription
                    ? { ...draft.prescription, targets: draft.prescription.targets?.slice(0, count) }
                    : undefined,
                });
              }
            }}
            required
          />
        </div>
        {targetMeta.showTarget && (
          <div>
            <label className={label} htmlFor="cfg-reps">{targetMeta.label}</label>
            <input
              id="cfg-reps"
              type="text"
              maxLength={100}
              className={field}
              value={draft.reps}
              placeholder={targetMeta.placeholder}
              onChange={(e) =>
                onChange({
                  ...draft,
                  reps: e.target.value,
                  setLabels: undefined,
                  prescription: draft.prescription
                    ? { ...draft.prescription, workSeconds: undefined }
                    : undefined,
                })
              }
            />
          </div>
        )}
        <div>
          <label className={label} htmlFor="cfg-rest">Descanso (s)</label>
          <input
            id="cfg-rest"
            type="number"
            min="0"
            max="36000"
            className={field}
            value={restInput}
            onFocus={() => {
              restFocused.current = true;
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setRestInput(raw);
              if (raw.trim() === '') return;
              const parsed = Math.floor(Number(raw));
              if (!Number.isFinite(parsed) || parsed < 0) return;
              const sec = Math.min(36000, parsed);
              onChange({
                ...draft,
                restSeconds: sec,
                restLabel: undefined,
                prescription: draft.prescription
                  ? { ...draft.prescription, recoverySeconds: undefined }
                  : undefined,
              });
            }}
            onBlur={() => {
              restFocused.current = false;
              const sec = restInput.trim() === ''
                ? 0
                : Math.max(0, Math.min(36000, Math.floor(Number(restInput) || 0)));
              setRestInput(String(sec));
              if (sec !== draft.restSeconds) {
                onChange({
                  ...draft,
                  restSeconds: sec,
                  restLabel: undefined,
                  prescription: draft.prescription
                    ? { ...draft.prescription, recoverySeconds: undefined }
                    : undefined,
                });
              }
            }}
          />
        </div>
      </div>

      {/* Phase selector when identity section is collapsed */}
      {!editingIdentity && draft.templateId && (
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="cfg-phase-quick">Etapa do treino</label>
            <select
              id="cfg-phase-quick"
              className={field}
              value={draft.phase ?? 'workout'}
              onChange={(e) => onChange({ ...draft, phase: e.target.value as 'warmup' | 'workout' })}
            >
              <option value="workout">Treino principal</option>
              <option value="warmup">Aquecimento</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="cfg-load-quick">Carga ou ritmo orientado (opcional)</label>
            <input
              id="cfg-load-quick"
              className={field}
              value={draft.prescribedLoad ?? ''}
              maxLength={80}
              placeholder="Ex.: moderada, RIR 2, 10 km/h"
              onChange={(e) => onChange({ ...draft, prescribedLoad: e.target.value || undefined })}
            />
          </div>
        </div>
      )}

      <div>
        <label className={label} htmlFor="cfg-notes">Observações (opcional)</label>
        <textarea
          id="cfg-notes"
          rows={2}
          maxLength={1500}
          value={draft.notes ?? ''}
          onChange={(e) => onChange({ ...draft, notes: e.target.value })}
          placeholder="Ex.: controlar a descida em 3 segundos; ajustar altura do banco."
          className={field + ' py-2'}
        />
      </div>

      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-400 font-medium">{error}</p>}

      {/* Progressive Disclosure: Techniques, Variables & Advanced */}
      <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-neutral-200 dark:border-[#303030]">
        <button
          type="button"
          onClick={() => setShowTechnique((v) => !v)}
          aria-expanded={showTechnique}
          className="min-h-10 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100 underline underline-offset-2"
        >
          {showTechnique ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showTechnique ? 'Ocultar técnica e variáveis' : 'Técnica, variáveis e etapas'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="min-h-10 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100"
        >
          {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showAdvanced ? 'Ocultar ajustes finos' : 'Ajustes finos da ficha'}</span>
        </button>
      </div>

      {showTechnique && <PrescriptionEditor exercise={draft} onChange={onChange} />}

      {showAdvanced && (
        <div className="space-y-3 rounded-xl border border-neutral-200 dark:border-[#303030] p-3">
          {(editingIdentity || !draft.templateId) && (
            <div>
              <label className={label} htmlFor="cfg-prescribed-load">Carga ou intensidade prescrita</label>
              <input
                id="cfg-prescribed-load"
                className={field}
                value={draft.prescribedLoad ?? ''}
                onChange={(e) => onChange({ ...draft, prescribedLoad: e.target.value || undefined })}
                placeholder="Ex.: moderada e progressiva"
              />
            </div>
          )}
          <div>
            <label className={label} htmlFor="cfg-method-notes">Orientação do método</label>
            <textarea
              id="cfg-method-notes"
              className={field + ' py-2'}
              rows={2}
              value={draft.methodNotes ?? ''}
              onChange={(e) => onChange({ ...draft, methodNotes: e.target.value || undefined })}
              placeholder="Ex.: aumentar carga a cada série, micropausa de 10 s"
            />
          </div>
          <div>
            <label className={label} htmlFor="cfg-prescription-label">Texto de exibição da prescrição</label>
            <input
              id="cfg-prescription-label"
              className={field}
              value={draft.prescriptionLabel ?? ''}
              onChange={(e) => onChange({ ...draft, prescriptionLabel: e.target.value || undefined })}
              placeholder="Ex.: 4×5 ou 15-12-10"
            />
          </div>
          <div>
            <label className={label} htmlFor="cfg-tip">Dica de execução</label>
            <textarea
              id="cfg-tip"
              rows={2}
              className={field + ' py-2'}
              value={draft.tip ?? ''}
              onChange={(e) => onChange({ ...draft, tip: e.target.value || undefined })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              className="accent-neutral-900 dark:accent-white"
              checked={draft.hideWeightInput ?? false}
              onChange={(e) => onChange({ ...draft, hideWeightInput: e.target.checked })}
            />
            <span>Não pedir carga em kg (cardio, tempo ou peso corporal)</span>
          </label>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Check, Plus, Search, Sparkles } from 'lucide-react';
import { getExerciseImageUrls } from '../data/exerciseCatalog';
import type { EquipmentType, ExerciseTemplate, MuscleGroup } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';
import { searchExerciseCatalog } from '../utils/catalogSearch';

const MUSCLE_CHIPS: { id: string; label: string; muscles?: MuscleGroup[]; equipment?: EquipmentType }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'chest', label: 'Peito', muscles: ['chest'] },
  { id: 'back', label: 'Costas', muscles: ['lats', 'middle_back', 'lower_back', 'traps'] },
  { id: 'shoulders', label: 'Ombros', muscles: ['shoulders'] },
  { id: 'arms', label: 'Braços', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'legs', label: 'Pernas', muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'] },
  { id: 'core', label: 'Abdômen', muscles: ['abdominals'] },
  { id: 'cardio', label: 'Cardio', equipment: 'Cardio' },
];

const EQUIPMENT_OPTIONS: EquipmentType[] = [
  'Barra',
  'Halteres',
  'Máquina',
  'Polia',
  'Smith',
  'Barra W',
  'Barra H',
  'Barra T',
  'Peso corporal',
  'Kettlebell',
  'Esteira',
  'Cardio',
  'Acessório',
  'Bastão',
];

interface ExercisePickerProps {
  catalog: readonly ExerciseTemplate[];
  query: string;
  onQueryChange: (q: string) => void;
  selectedTemplateId?: string;
  onSelectTemplate: (tpl: ExerciseTemplate) => void;
  onSelectCustom?: (customName: string) => void;
  autoFocus?: boolean;
  statusNote?: string;
  listClassName?: string;
}

export function ExercisePicker({
  catalog,
  query,
  onQueryChange,
  selectedTemplateId,
  onSelectTemplate,
  onSelectCustom,
  autoFocus = false,
  statusNote,
  listClassName = '',
}: ExercisePickerProps) {
  const [chipId, setChipId] = useState('all');
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentType | ''>('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [visibleCount,setVisibleCount]=useState(48);

  const activeChip = MUSCLE_CHIPS.find((c) => c.id === chipId);

  const allResults = useMemo(() => {
    const eq = equipmentFilter || activeChip?.equipment || '';
    const base = searchExerciseCatalog(
      catalog,
      query,
      { muscles: activeChip?.muscles, equipment: eq },
      catalog.length
    );
    // For "Cardio" chip without explicit equipment filter, also include Treadmill ('Esteira')
    if (chipId === 'cardio' && !equipmentFilter) {
      const treadmill = searchExerciseCatalog(
        catalog,
        query,
        { equipment: 'Esteira' },
        catalog.length
      );
      const seen = new Set(base.map((t) => t.id));
      return [...base, ...treadmill.filter((t) => !seen.has(t.id))].slice(0,catalog.length);
    }
    return base;
  }, [catalog, query, activeChip, equipmentFilter, chipId]);

  const results=allResults.slice(0,visibleCount);
  const activeItem = results[Math.min(activeIndex, Math.max(0, results.length - 1))];
  const listboxId = 'exercise-picker-listbox';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && activeItem) {
      e.preventDefault();
      onSelectTemplate(activeItem);
    }
  };

  return (
    <div className="space-y-3">
      {/* Search + Equipment filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="exercise-picker-input" className="sr-only">
            Buscar exercício por nome, músculo ou equipamento
          </label>
          <input
            id="exercise-picker-input"
            type="search"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={results.length > 0 ? listboxId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? `picker-opt-${activeItem.id}` : undefined}
            autoFocus={autoFocus}
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setActiveIndex(0);setVisibleCount(48);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Buscar exercício, músculo ou aparelho (ex: supino, cavalinho, ombro)..."
            className="w-full min-h-[44px] rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] pl-10 pr-3.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
          />
        </div>
        <select
          aria-label="Filtrar por equipamento"
          value={equipmentFilter}
          onChange={(e) => {
            setEquipmentFilter((e.target.value || '') as EquipmentType | '');
            setActiveIndex(0);setVisibleCount(48);
          }}
          className="min-h-[44px] rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-neutral-900 dark:focus:border-neutral-100"
        >
          <option value="">Todos os aparelhos</option>
          {EQUIPMENT_OPTIONS.map((eq) => (
            <option key={eq} value={eq}>{eq}</option>
          ))}
        </select>
      </div>

      {/* Muscle Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar" role="group" aria-label="Filtrar por grupo muscular">
        {MUSCLE_CHIPS.map((chip) => {
          const active = chipId === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setChipId(chip.id);
                setActiveIndex(0);setVisibleCount(48);
              }}
              className={`min-h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-950 dark:border-white'
                  : 'bg-white dark:bg-[#171717] border-neutral-200 dark:border-[#303030] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#242424]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {statusNote && (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400" role="status">
          {statusNote}
        </p>
      )}

      {/* Create Custom Draft Trigger (shown alongside suggestions; when empty state renders, it displays its own single CTA) */}
      {onSelectCustom && results.length > 0 && (
        <button
          type="button"
          onClick={() => onSelectCustom(query.trim())}
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-dashed border-neutral-300 dark:border-[#3A3A3A] hover:border-neutral-900 dark:hover:border-neutral-200 bg-neutral-50/70 dark:bg-[#1C1C1C] text-left flex items-center justify-between gap-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100 transition-colors"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {query.trim()
                ? `Criar exercício personalizado: "${query.trim()}"`
                : 'Criar exercício personalizado do zero'}
            </span>
          </span>
          <span className="text-[11px] font-normal text-neutral-500 dark:text-neutral-400 shrink-0">
            Configurar em seguida
          </span>
        </button>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 px-0.5">
        <span>
          {query.trim()
            ? `${allResults.length} resultado${allResults.length === 1 ? '' : 's'} para "${query.trim()}"`
            : chipId === 'all' && !equipmentFilter
              ? 'Sugestões principais'
              : `${allResults.length} exercícios encontrados`}
        </span>
        <span>Toque para selecionar e configurar</span>
      </div>

      {/* Suggestion List */}
      {results.length === 0 ? (
        <div className={`rounded-xl border border-neutral-200 dark:border-[#303030] py-10 px-4 text-center space-y-2 ${listClassName}`}>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Nenhum exercício encontrado no catálogo para esta busca.
          </p>
          {onSelectCustom && (
            <button
              type="button"
              onClick={() => onSelectCustom(query.trim() || 'Novo exercício')}
              className="min-h-10 px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" /> Criar exercício personalizado
            </button>
          )}
        </div>
      ) : (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Sugestões de exercícios"
          className={`divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-[#303030] overflow-hidden ${listClassName}`}
        >
          {results.map((tpl, idx) => {
            const thumbs = getExerciseImageUrls(tpl.imagePaths);
            const isSelected = tpl.id === selectedTemplateId;
            const isHighlighted = idx === activeIndex;
            const muscleText = tpl.primaryMuscles.map((m) => MUSCLE_LABELS_PT[m]).join(', ');

            return (
              <button
                key={tpl.id}
                id={`picker-opt-${tpl.id}`}
                role="option"
                aria-selected={isSelected}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => onSelectTemplate(tpl)}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                  isSelected
                    ? 'bg-neutral-100 dark:bg-[#252525]'
                    : isHighlighted
                      ? 'bg-neutral-50 dark:bg-[#1E1E1E]'
                      : 'bg-white dark:bg-[#171717] hover:bg-neutral-50 dark:hover:bg-[#1E1E1E]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl overflow-hidden border border-neutral-200 dark:border-[#303030] bg-neutral-100 dark:bg-neutral-900 shrink-0 flex items-center justify-center">
                    {thumbs ? (
                      <img
                        src={thumbs[0]}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500">
                        {tpl.equipment.slice(0, 3).toUpperCase()}
                      </span>
                    )}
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
                {isSelected ? (
                  <Check className="w-4 h-4 text-neutral-900 dark:text-white shrink-0" />
                ) : (
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 shrink-0">
                    Selecionar
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {allResults.length>results.length&&<button type="button" onClick={()=>setVisibleCount(v=>v+48)} className="w-full min-h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium">Mostrar mais ({results.length} de {allResults.length})</button>}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { calculatePlatesPerSide, type WeightUnit } from '../utils/plateCalculator';

interface PlateCalculatorModalProps {
  isOpen: boolean;
  initialWeight?: number;
  defaultBarWeight?: number;
  onClose: () => void;
}

export function PlateCalculatorModal({
  isOpen,
  initialWeight = 60,
  defaultBarWeight = 20,
  onClose,
}: PlateCalculatorModalProps) {
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [target, setTarget] = useState(String(initialWeight));
  const [bar, setBar] = useState(String(defaultBarWeight));

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const targetNum = Number(target.replace(',', '.')) || 0;
  const barNum = Number(bar.replace(',', '.')) || 0;
  const result = calculatePlatesPerSide(targetNum, barNum, unit);
  const barPresets = unit === 'kg' ? [20, 12, 10, 0] : [45, 35, 0];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Calculadora de anilhas"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-[#303030] p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-neutral-800 dark:text-neutral-200" />
            <h2 className="text-base font-semibold">Calculadora de anilhas</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar calculadora de anilhas"
            className="min-h-10 min-w-10 rounded-xl grid place-items-center hover:bg-neutral-100 dark:hover:bg-[#242424]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2">
          {(['kg', 'lb'] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                setUnit(u);
                setBar(u === 'kg' ? '20' : '45');
              }}
              className={`min-h-9 px-3 rounded-xl border text-xs font-semibold ${
                unit === u
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                  : 'border-neutral-200 dark:border-[#303030]'
              }`}
            >
              {u.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs text-neutral-600 dark:text-neutral-400">
            Carga total ({unit})
            <input
              type="text"
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border border-neutral-200 dark:border-[#303030] bg-white dark:bg-[#202020] px-3 text-sm font-semibold tabular-nums"
            />
          </label>
          <label className="block text-xs text-neutral-600 dark:text-neutral-400">
            Peso da barra ({unit})
            <input
              type="text"
              inputMode="decimal"
              value={bar}
              onChange={(e) => setBar(e.target.value)}
              className="mt-1 w-full min-h-11 rounded-xl border border-neutral-200 dark:border-[#303030] bg-white dark:bg-[#202020] px-3 text-sm font-semibold tabular-nums"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {barPresets.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setBar(String(preset))}
              className={`min-h-8 px-2.5 rounded-lg border text-xs ${
                barNum === preset
                  ? 'border-neutral-900 dark:border-white font-semibold'
                  : 'border-neutral-200 dark:border-[#303030] text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {preset === 0 ? 'Sem barra (0)' : `Barra ${preset} ${unit}`}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] p-4 space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">Em cada lado da barra</span>
            <strong className="text-lg font-bold tabular-nums">
              {result.perSideWeight} {unit}
            </strong>
          </div>
          {result.platesPerSide.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {result.platesPerSide.map((item) => (
                <span
                  key={item.plate}
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950 px-2.5 py-1 text-xs font-semibold tabular-nums"
                >
                  {item.count}× {item.plate} {unit}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {targetNum <= barNum ? 'Carga menor ou igual ao peso da barra.' : 'Nenhuma anilha necessária.'}
            </p>
          )}
          {result.remainderPerSide > 0 && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Total mais próximo com anilhas padrão: {result.achievedTotal} {unit} (diferença de {result.remainderPerSide} {unit} por lado).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

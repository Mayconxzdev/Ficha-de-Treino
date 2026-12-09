import { Pause, Play, Plus, X } from 'lucide-react';
import { formatRestTime } from '../utils/workoutLogic';

interface RestTimerBarProps {
  remainingSeconds: number;
  totalSeconds: number;
  isRunning: boolean;
  exerciseName: string;
  onTogglePause: () => void;
  onAddSeconds: (delta: number) => void;
  onDismiss: () => void;
}

export function RestTimerBar({
  remainingSeconds,
  totalSeconds,
  isRunning,
  exerciseName,
  onTogglePause,
  onAddSeconds,
  onDismiss,
}: RestTimerBarProps) {
  const isFinished = remainingSeconds === 0;
  const progressPct =
    totalSeconds > 0
      ? Math.max(0, Math.min(100, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))
      : 100;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 inset-x-3 sm:left-6 sm:right-auto sm:bottom-5 sm:w-[360px] z-40"
    >
      <div className="relative overflow-hidden rounded-2xl bg-[#171717] dark:bg-[#202020] text-white border border-neutral-800 dark:border-[#303030] shadow-lg shadow-black/20">
        {/* Progress hairline at top */}
        <div
          className="h-0.5 bg-white transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
          aria-hidden="true"
        />

        <div className="px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <span
                className={`font-mono text-xl font-semibold tabular-nums tracking-tight ${
                  isFinished ? 'text-white' : 'text-neutral-100'
                }`}
              >
                {formatRestTime(remainingSeconds)}
              </span>
              <span className="text-xs text-stone-400 truncate">
                {isFinished ? 'Descanso concluído' : exerciseName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onAddSeconds(15)}
              aria-label="Adicionar 15 segundos ao descanso"
              className="min-h-[40px] px-2.5 rounded-xl text-xs font-mono font-medium text-stone-200 hover:bg-white/10 transition-colors inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>15s</span>
            </button>

            {!isFinished && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={isRunning ? 'Pausar descanso' : 'Continuar descanso'}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-stone-200 hover:bg-white/10 transition-colors"
              >
                {isRunning ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Fechar cronômetro de descanso"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-stone-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

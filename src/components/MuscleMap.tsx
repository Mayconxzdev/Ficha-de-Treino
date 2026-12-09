import type { MuscleGroup } from '../types/workout';
import { MUSCLE_LABELS_PT } from '../types/workout';

interface MuscleMapProps {
  primary?: MuscleGroup[];
  secondary?: MuscleGroup[];
  compact?: boolean;
}

export function MuscleMap({
  primary = [],
  secondary = [],
  compact = false,
}: MuscleMapProps) {
  const getFill = (group: MuscleGroup): string => {
    if (primary.includes(group)) {
      return 'fill-red-600 dark:fill-red-500';
    }
    if (secondary.includes(group)) {
      return 'fill-red-600/35 dark:fill-red-500/35';
    }
    return 'fill-neutral-200 dark:fill-neutral-800';
  };

  const primaryNames = primary.map((m) => MUSCLE_LABELS_PT[m]).join(', ');
  const secondaryNames = secondary
    .filter((m) => !primary.includes(m))
    .map((m) => MUSCLE_LABELS_PT[m])
    .join(', ');

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div
        className={`grid grid-cols-2 gap-6 w-full max-w-[300px] mx-auto ${
          compact ? 'py-2' : 'py-4'
        }`}
        role="img"
        aria-label={`Mapa muscular destacando ${primaryNames || 'grupo muscular principal'}`}
      >
        {/* Front View */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 120 240"
            className={compact ? 'h-40 w-auto' : 'h-48 w-auto'}
            aria-hidden="true"
          >
            {/* Head & Neck */}
            <circle
              cx="60"
              cy="20"
              r="11"
              className="fill-stone-300/80 dark:fill-zinc-700"
            />
            <rect
              x="54"
              y="32"
              width="12"
              height="9"
              rx="3"
              className="fill-stone-300/80 dark:fill-zinc-700"
            />

            {/* Traps (Front upper) */}
            <path
              d="M42 42 L54 38 L54 46 L38 48 Z M78 42 L66 38 L66 46 L82 48 Z"
              className={`transition-colors duration-200 ${getFill('traps')}`}
            />

            {/* Shoulders (Deltoids) */}
            <ellipse
              cx="34"
              cy="55"
              rx="9"
              ry="10"
              className={`transition-colors duration-200 ${getFill('shoulders')}`}
            />
            <ellipse
              cx="86"
              cy="55"
              rx="9"
              ry="10"
              className={`transition-colors duration-200 ${getFill('shoulders')}`}
            />

            {/* Chest (Pectorals) */}
            <path
              d="M42 48 Q51 46 59 51 L59 68 Q49 71 42 66 Z"
              className={`transition-colors duration-200 ${getFill('chest')}`}
            />
            <path
              d="M78 48 Q69 46 61 51 L61 68 Q71 71 78 66 Z"
              className={`transition-colors duration-200 ${getFill('chest')}`}
            />

            {/* Biceps */}
            <rect
              x="24"
              y="66"
              width="11"
              height="27"
              rx="5"
              className={`transition-colors duration-200 ${getFill('biceps')}`}
            />
            <rect
              x="85"
              y="66"
              width="11"
              height="27"
              rx="5"
              className={`transition-colors duration-200 ${getFill('biceps')}`}
            />

            {/* Forearms */}
            <rect
              x="21"
              y="96"
              width="10"
              height="30"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('forearms')}`}
            />
            <rect
              x="89"
              y="96"
              width="10"
              height="30"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('forearms')}`}
            />

            {/* Abdominals */}
            <rect
              x="46"
              y="72"
              width="28"
              height="40"
              rx="6"
              className={`transition-colors duration-200 ${getFill('abdominals')}`}
            />
            <line
              x1="60"
              y1="74"
              x2="60"
              y2="110"
              className="stroke-[#FAFAF9] dark:stroke-[#141416]"
              strokeWidth="1.5"
            />
            <line
              x1="48"
              y1="85"
              x2="72"
              y2="85"
              className="stroke-[#FAFAF9] dark:stroke-[#141416]"
              strokeWidth="1.5"
            />
            <line
              x1="48"
              y1="97"
              x2="72"
              y2="97"
              className="stroke-[#FAFAF9] dark:stroke-[#141416]"
              strokeWidth="1.5"
            />

            {/* Abductors / Hip outer */}
            <path
              d="M41 114 L46 114 L44 134 L38 130 Z M79 114 L74 114 L76 134 L82 130 Z"
              className={`transition-colors duration-200 ${getFill('abductors')}`}
            />

            {/* Adductors (Inner thigh) */}
            <path
              d="M54 122 L59 122 L57 156 L52 152 Z M66 122 L61 122 L63 156 L68 152 Z"
              className={`transition-colors duration-200 ${getFill('adductors')}`}
            />

            {/* Quadriceps */}
            <path
              d="M41 118 Q48 115 55 120 L54 170 Q46 173 41 168 Z"
              className={`transition-colors duration-200 ${getFill('quadriceps')}`}
            />
            <path
              d="M79 118 Q72 115 65 120 L66 170 Q74 173 79 168 Z"
              className={`transition-colors duration-200 ${getFill('quadriceps')}`}
            />

            {/* Shins / Calves front */}
            <rect
              x="43"
              y="176"
              width="10"
              height="48"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('calves')}`}
            />
            <rect
              x="67"
              y="176"
              width="10"
              height="48"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('calves')}`}
            />
          </svg>
          <span className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
            Frente
          </span>
        </div>

        {/* Back View */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 120 240"
            className={compact ? 'h-40 w-auto' : 'h-48 w-auto'}
            aria-hidden="true"
          >
            {/* Head & Neck */}
            <circle
              cx="60"
              cy="20"
              r="11"
              className="fill-stone-300/80 dark:fill-zinc-700"
            />
            <rect
              x="54"
              y="32"
              width="12"
              height="9"
              rx="3"
              className="fill-stone-300/80 dark:fill-zinc-700"
            />

            {/* Traps (Upper back diamond) */}
            <path
              d="M60 36 L77 48 L60 66 L43 48 Z"
              className={`transition-colors duration-200 ${getFill('traps')}`}
            />

            {/* Rear Shoulders */}
            <ellipse
              cx="34"
              cy="55"
              rx="9"
              ry="10"
              className={`transition-colors duration-200 ${getFill('shoulders')}`}
            />
            <ellipse
              cx="86"
              cy="55"
              rx="9"
              ry="10"
              className={`transition-colors duration-200 ${getFill('shoulders')}`}
            />

            {/* Middle Back */}
            <rect
              x="49"
              y="62"
              width="22"
              height="24"
              rx="4"
              className={`transition-colors duration-200 ${getFill('middle_back')}`}
            />

            {/* Lats (Wing shape) */}
            <path
              d="M40 58 L48 64 L48 94 L42 88 Z M80 58 L72 64 L72 94 L78 88 Z"
              className={`transition-colors duration-200 ${getFill('lats')}`}
            />

            {/* Lower Back */}
            <rect
              x="48"
              y="89"
              width="24"
              height="20"
              rx="5"
              className={`transition-colors duration-200 ${getFill('lower_back')}`}
            />

            {/* Triceps */}
            <rect
              x="24"
              y="66"
              width="11"
              height="27"
              rx="5"
              className={`transition-colors duration-200 ${getFill('triceps')}`}
            />
            <rect
              x="85"
              y="66"
              width="11"
              height="27"
              rx="5"
              className={`transition-colors duration-200 ${getFill('triceps')}`}
            />

            {/* Forearms */}
            <rect
              x="21"
              y="96"
              width="10"
              height="30"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('forearms')}`}
            />
            <rect
              x="89"
              y="96"
              width="10"
              height="30"
              rx="4.5"
              className={`transition-colors duration-200 ${getFill('forearms')}`}
            />

            {/* Glutes */}
            <path
              d="M42 111 Q51 109 59 113 L59 133 Q49 136 41 129 Z"
              className={`transition-colors duration-200 ${getFill('glutes')}`}
            />
            <path
              d="M78 111 Q69 109 61 113 L61 133 Q71 136 79 129 Z"
              className={`transition-colors duration-200 ${getFill('glutes')}`}
            />

            {/* Hamstrings */}
            <rect
              x="42"
              y="136"
              width="14"
              height="36"
              rx="6"
              className={`transition-colors duration-200 ${getFill('hamstrings')}`}
            />
            <rect
              x="64"
              y="136"
              width="14"
              height="36"
              rx="6"
              className={`transition-colors duration-200 ${getFill('hamstrings')}`}
            />

            {/* Calves */}
            <path
              d="M43 176 Q48 174 54 178 L53 222 Q48 225 44 222 Z"
              className={`transition-colors duration-200 ${getFill('calves')}`}
            />
            <path
              d="M77 176 Q72 174 66 178 L67 222 Q72 225 76 222 Z"
              className={`transition-colors duration-200 ${getFill('calves')}`}
            />
          </svg>
          <span className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
            Costas
          </span>
        </div>
      </div>

      {/* Unboxed Clean Legend */}
      <div className="w-full pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-1.5 text-xs">
        {primaryNames && (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-neutral-500 dark:text-neutral-400 shrink-0">
              Principal
            </span>
            <span className="font-medium text-neutral-900 dark:text-neutral-100 text-right">
              {primaryNames}
            </span>
          </div>
        )}
        {secondaryNames && (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-neutral-500 dark:text-neutral-400 shrink-0">
              Auxiliares
            </span>
            <span className="text-neutral-700 dark:text-neutral-300 text-right">
              {secondaryNames}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

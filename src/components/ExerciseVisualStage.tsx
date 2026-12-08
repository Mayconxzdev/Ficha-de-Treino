import { useEffect, useRef, useState } from 'react';
import { Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import {
  resolveCatalogVisual,
  getExerciseImageUrls,
} from '../data/exerciseCatalog';
import { getExerciseGifUrl } from '../data/exerciseGifs';
import type { WorkoutExercise } from '../types/workout';

interface ExerciseVisualStageProps {
  exercise: WorkoutExercise;
}

export function ExerciseVisualStage({ exercise }: ExerciseVisualStageProps) {
  const matched = resolveCatalogVisual(exercise);
  const gifUrl = matched ? getExerciseGifUrl(exercise) : null;
  // Prefer latest verified catalog photos when templateId exists so cached localStorage plans stay upgraded
  const liveImagePaths =
    matched?.imagePaths;
  const imageUrls = getExerciseImageUrls(liveImagePaths);
  const isStaticHold = imageUrls !== null && imageUrls[0] === imageUrls[1];

  const [mediaMode, setMediaMode] = useState<'gif' | 'photos'>(() =>
    gifUrl ? 'gif' : 'photos'
  );
  const [gifLoaded, setGifLoaded] = useState(false);
  const [gifFailed, setGifFailed] = useState(false);
  const [gifReplayKey, setGifReplayKey] = useState(0);

  // Step-by-step real photos state
  const [frameIndex, setFrameIndex] = useState<0 | 1>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const [stepProgress, setStepProgress] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const startTimeRef = useRef<number>(0);

  // Reset cleanly on exercise change (defaulting to real photos whenever no accurate GIF exists)
  useEffect(() => {
    setMediaMode(gifUrl ? 'gif' : 'photos');
    setGifLoaded(false);
    setGifFailed(false);
    setGifReplayKey(0);
    setFrameIndex(0);
    setStepProgress(0);
    setIsPlaying(!isStaticHold);
    startTimeRef.current = performance.now();
  }, [exercise.id, gifUrl, isStaticHold]);

  // Preload step-by-step photos in the background
  useEffect(() => {
    if (!imageUrls) return;
    const uniqueUrls = Array.from(new Set(imageUrls));
    uniqueUrls.forEach((url) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () =>
        setLoadedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
      img.onerror = () =>
        setFailedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
      img.src = url;
    });
  }, [imageUrls?.[0], imageUrls?.[1]]);

  const hasValidPhotos =
    imageUrls !== null &&
    !failedImages[imageUrls[0]] &&
    !failedImages[imageUrls[1]];

  const hasGif = gifUrl !== null && !gifFailed;
  const effectiveMode: 'gif' | 'photos' =
    mediaMode === 'gif' && hasGif ? 'gif' : 'photos';

  // Continuous RAF timeline when viewing 2-frame step-by-step real photos
  useEffect(() => {
    if (effectiveMode !== 'photos' || isStaticHold || !isPlaying || !imageUrls) return;
    const intervalMs = slowMode ? 1800 : 1050;
    startTimeRef.current = performance.now() - stepProgress * intervalMs;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      if (elapsed >= intervalMs) {
        startTimeRef.current = now;
        setStepProgress(0);
        setFrameIndex((prev) => (prev === 0 ? 1 : 0));
      } else {
        setStepProgress(elapsed / intervalMs);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [effectiveMode, isStaticHold, isPlaying, slowMode, imageUrls?.[0], imageUrls?.[1]]);

  return (
    <div className="space-y-2.5" data-testid="visual-stage" data-mode={effectiveMode}>
      {effectiveMode === 'gif' && gifUrl ? (
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white border border-stone-200/80 dark:border-zinc-800 flex items-center justify-center"
          data-testid="gif-stage"
        >
          {!gifLoaded && !gifFailed && (
            <div
              className="absolute inset-0 animate-pulse bg-stone-100 dark:bg-zinc-900"
              aria-hidden="true"
            />
          )}

          <img
            key={`${gifUrl}-${gifReplayKey}`}
            src={gifUrl}
            alt={`Execução animada de ${exercise.name}`}
            referrerPolicy="no-referrer"
            onLoad={() => setGifLoaded(true)}
            onError={() => setGifFailed(true)}
            className={`h-full w-full object-contain p-2 transition-opacity duration-200 ${
              gifLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {gifLoaded && (
            <button
              type="button"
              onClick={() => {
                setGifLoaded(false);
                setGifReplayKey((k) => k + 1);
              }}
              aria-label="Reiniciar execução animada"
              className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-stone-900/75 hover:bg-stone-900/90 backdrop-blur-sm px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Repetir</span>
            </button>
          )}
        </div>
      ) : hasValidPhotos && imageUrls ? (
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-stone-100 dark:bg-zinc-900 border border-stone-200/80 dark:border-zinc-800"
          data-testid="photo-stage"
          data-frame={frameIndex}
        >
          {!loadedImages[imageUrls[frameIndex]] && (
            <div
              className="absolute inset-0 animate-pulse bg-stone-200/70 dark:bg-zinc-800/70"
              aria-hidden="true"
            />
          )}

          {isStaticHold ? (
            <img
              src={imageUrls[0]}
              alt={`${exercise.name} — Posição de sustentação`}
              referrerPolicy="no-referrer"
              onLoad={() =>
                setLoadedImages((prev) =>
                  prev[imageUrls[0]] ? prev : { ...prev, [imageUrls[0]]: true }
                )
              }
              onError={() =>
                setFailedImages((prev) =>
                  prev[imageUrls[0]] ? prev : { ...prev, [imageUrls[0]]: true }
                )
              }
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            imageUrls.map((url, idx) => (
              <img
                key={url}
                src={url}
                alt={`${exercise.name} — ${idx === 0 ? 'Posição inicial' : 'Posição final'}`}
                referrerPolicy="no-referrer"
                onLoad={() =>
                  setLoadedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }))
                }
                onError={() =>
                  setFailedImages((prev) => (prev[url] ? prev : { ...prev, [url]: true }))
                }
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
                  frameIndex === idx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
            ))
          )}

          {/* Bottom contrast scrim */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pb-3 pt-8 space-y-2">
            {isStaticHold ? (
              <span className="text-xs font-medium text-white tracking-tight">
                Posição estática · Sustente pelo tempo marcado
              </span>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white tracking-tight">
                    {frameIndex === 0 ? '1 / 2 · Posição inicial' : '2 / 2 · Execução final'}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSlowMode((prev) => !prev)}
                      aria-label={slowMode ? 'Velocidade normal' : 'Velocidade lenta'}
                      className="inline-flex items-center gap-1 rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-sm px-2.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      <Gauge className="w-3.5 h-3.5 text-teal-300" />
                      <span>{slowMode ? 'Lento' : '1×'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlaying((prev) => !prev)}
                      aria-label={isPlaying ? 'Pausar fotos' : 'Reproduzir fotos'}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-black/55 hover:bg-black/75 backdrop-blur-sm px-2.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Reproduzir</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 2-segment live sweeping cadence indicator */}
                <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
                  {[0, 1].map((seg) => {
                    const widthPct =
                      frameIndex === seg
                        ? isPlaying
                          ? Math.round(stepProgress * 100)
                          : 100
                        : frameIndex > seg
                        ? 100
                        : 0;
                    return (
                      <div
                        key={seg}
                        className="h-1 rounded-full bg-white/25 overflow-hidden"
                      >
                        <div
                          className="h-full rounded-full bg-teal-400"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-stone-50 dark:bg-zinc-900/80 border border-dashed border-stone-200 dark:border-zinc-800 px-6 flex flex-col items-center justify-center text-center gap-2"
          data-testid="no-visual-stage"
        >
          <p className="text-sm font-medium text-stone-700 dark:text-zinc-200">
            Demonstração não conferida para esta variação
          </p>
          <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-xs leading-relaxed">
            Escolha a versão exata no botão Editar/trocar, ou consulte o profissional responsável. Não mostramos vídeos parecidos que podem ensinar outro movimento.
          </p>
        </div>
      )}

      {matched && <p className="text-[11px] text-stone-500 dark:text-zinc-400">Material ilustrativo associado a <strong>{matched.name}</strong> ({matched.equipment}). Confira se a máquina, a pegada e o ângulo correspondem à sua ficha.</p>}
      {/* Clean switcher only when BOTH accurate animated GIF and real step-by-step photos exist */}
      {hasGif && hasValidPhotos && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200/70 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setMediaMode('gif')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 ${
              effectiveMode === 'gif'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            Execução contínua
          </button>
          <button
            type="button"
            onClick={() => setMediaMode('photos')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-600 ${
              effectiveMode === 'photos'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            Fotos passo a passo
          </button>
        </div>
      )}

      {/* When viewing 2-frame step-by-step photos, let user tap either frame directly */}
      {effectiveMode === 'photos' && hasValidPhotos && !isStaticHold && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepProgress(1);
              setFrameIndex(0);
            }}
            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
              frameIndex === 0
                ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            1. Posição inicial
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepProgress(1);
              setFrameIndex(1);
            }}
            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors ${
              frameIndex === 1
                ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
            }`}
          >
            2. Posição final
          </button>
        </div>
      )}
    </div>
  );
}
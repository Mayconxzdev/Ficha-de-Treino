import { useEffect, useMemo, useRef, useState } from 'react';
import { Gauge, Pause, Play, RotateCcw } from 'lucide-react';
import { getExerciseImageUrls, resolveCatalogVisual } from '../data/exerciseCatalog';
import { getExerciseGifUrl } from '../data/exerciseGifs';
import type { WorkoutExercise } from '../types/workout';
import { photoStageLabel, nextPhotoFrame } from '../utils/photoSequence';

interface ExerciseVisualStageProps {
  exercise: WorkoutExercise;
}

/** One visual stage for every verified exercise variation. A photo collection may
 * contain 1–12 frames; it never assumes that the source has exactly two photos.
 * Photos are a slideshow, not an invented animation or a replacement for a GIF.
 */
export function ExerciseVisualStage({ exercise }: ExerciseVisualStageProps) {
  const matched = resolveCatalogVisual(exercise);
  const gifUrl = matched ? getExerciseGifUrl(exercise) : null;
  const photoUrls = getExerciseImageUrls(matched?.imagePaths);
  const photosKey = photoUrls?.join('|') ?? '';
  const [mode, setMode] = useState<'gif' | 'photos'>(gifUrl ? 'gif' : 'photos');
  const [gifLoaded, setGifLoaded] = useState(false);
  const [gifFailed, setGifFailed] = useState(false);
  const [gifReplay, setGifReplay] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const [loadedPhotos, setLoadedPhotos] = useState<Record<string, boolean>>({});
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [progress, setProgress] = useState(0);
  const startedAt = useRef(0);

  const photos = useMemo(
    () => (photoUrls ?? []).filter(url => !failedPhotos[url]),
    // Photos are derived from an immutable catalog ID, not a user-provided URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photosKey, failedPhotos]
  );
  const total = photos.length;
  const isStill = total <= 1;
  const index = total ? frameIndex % total : 0;
  const hasGif = Boolean(gifUrl && !gifFailed);
  const effectiveMode: 'gif' | 'photos' = mode === 'gif' && hasGif ? 'gif' : 'photos';

  useEffect(() => {
    setMode(gifUrl ? 'gif' : 'photos');
    setGifLoaded(false);
    setGifFailed(false);
    setGifReplay(0);
    setFailedPhotos({});
    setLoadedPhotos({});
    setFrameIndex(0);
    setProgress(0);
    setPlaying(true);
    startedAt.current = Date.now();
  }, [exercise.id, gifUrl, photosKey]);

  // Load every stage only from the resolved, equipment-matching catalog.
  useEffect(() => {
    if (!photoUrls?.length) return;
    let cancelled = false;
    for (const url of photoUrls) {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => { if (!cancelled) setLoadedPhotos(previous => ({ ...previous, [url]: true })); };
      img.onerror = () => { if (!cancelled) setFailedPhotos(previous => ({ ...previous, [url]: true })); };
      img.src = url;
    }
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photosKey]);

  // An interval at 80 ms is enough for a smooth progress indicator without
  // forcing React to repaint 60 times per second on a battery-powered phone.
  useEffect(() => {
    if (effectiveMode !== 'photos' || isStill || !playing) return;
    const frameMs = slow ? 2200 : 1250;
    startedAt.current = Date.now() - progress * frameMs;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const elapsed = Math.max(0, Date.now() - startedAt.current);
      const elapsedFrames = Math.floor(elapsed / frameMs);
      if (elapsedFrames > 0) {
        startedAt.current += elapsedFrames * frameMs;
        setFrameIndex(previous => nextPhotoFrame(previous, total, elapsedFrames));
      }
      setProgress((Date.now() - startedAt.current) / frameMs);
    }, 80);
    return () => window.clearInterval(timer);
  }, [effectiveMode, isStill, playing, slow, total]);

  const chooseFrame = (selected: number) => {
    setPlaying(false);
    setProgress(1);
    setFrameIndex(selected);
  };

  return (
    <div className="space-y-2.5" data-testid="visual-stage" data-mode={effectiveMode}>
      {effectiveMode === 'gif' && gifUrl ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-white border border-stone-200/80 dark:border-zinc-800 flex items-center justify-center" data-testid="gif-stage">
          {!gifLoaded && !gifFailed && <div className="absolute inset-0 animate-pulse bg-stone-100 dark:bg-zinc-900" aria-hidden="true" />}
          <img key={`${gifUrl}-${gifReplay}`} src={gifUrl} alt={`Execução animada de ${exercise.name}`} referrerPolicy="no-referrer"
            onLoad={() => setGifLoaded(true)} onError={() => setGifFailed(true)}
            className={`h-full w-full object-contain p-2 transition-opacity duration-200 ${gifLoaded ? 'opacity-100' : 'opacity-0'}`} />
          {gifLoaded && <button type="button" onClick={() => { setGifLoaded(false); setGifReplay(previous => previous + 1); }} aria-label="Reiniciar execução animada"
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-stone-900/75 px-2.5 py-1.5 text-[11px] font-medium text-white">
            <RotateCcw className="w-3 h-3" /> Repetir
          </button>}
        </div>
      ) : total > 0 ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-stone-100 dark:bg-zinc-900 border border-stone-200/80 dark:border-zinc-800" data-testid="photo-stage" data-frame={index} data-total-frames={total}>
          {!loadedPhotos[photos[index]] && <div className="absolute inset-0 animate-pulse bg-stone-200/70 dark:bg-zinc-800/70" aria-hidden="true" />}
          {photos.map((url, step) => (
            <img key={url} src={url} referrerPolicy="no-referrer" alt={`${exercise.name} — ${photoStageLabel(step, total)}`}
              onLoad={() => setLoadedPhotos(prev => ({ ...prev, [url]: true }))}
              onError={() => setFailedPhotos(prev => ({ ...prev, [url]: true }))}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${index === step ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} />
          ))}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pb-3 pt-8 space-y-2">
            <div className="flex justify-between items-center gap-2">
              <span className="text-xs font-medium text-white tracking-tight">{isStill ? 'Posição estática' : `${index + 1} / ${total} · ${photoStageLabel(index, total)}`}</span>
              {!isStill && <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={() => setSlow(previous => !previous)} aria-label={slow ? 'Velocidade normal' : 'Velocidade lenta'}
                  className="inline-flex items-center gap-1 rounded-lg bg-black/55 px-2 py-1.5 text-xs text-white"><Gauge className="w-3.5 h-3.5 text-teal-300" /> {slow ? 'Lento' : '1×'}</button>
                <button type="button" onClick={() => { setPlaying(previous => !previous); setProgress(0); }} aria-label={playing ? 'Pausar fotos' : 'Reproduzir fotos'}
                  className="inline-flex items-center gap-1 rounded-lg bg-black/55 px-2 py-1.5 text-xs text-white">{playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}{playing ? 'Pausar' : 'Reproduzir'}</button>
              </div>}
            </div>
            {!isStill && <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden="true">
              {photos.map((url, step) => <div key={url} className="h-1 rounded-full bg-white/25 overflow-hidden"><div className="h-full bg-teal-400" style={{ width: `${index > step ? 100 : index === step ? Math.min(100, Math.round(progress * 100)) : 0}%` }} /></div>)}
            </div>}
          </div>
        </div>
      ) : (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-stone-50 dark:bg-zinc-900/80 border border-dashed border-stone-200 dark:border-zinc-800 px-6 flex flex-col items-center justify-center text-center gap-2" data-testid="no-visual-stage">
          <p className="text-sm font-medium text-stone-700 dark:text-zinc-200">Demonstração não conferida para esta variação</p>
          <p className="text-xs text-stone-500 dark:text-zinc-400 max-w-xs leading-relaxed">Selecione a variação e o equipamento exatos ao editar, ou confirme a técnica com seu profissional.</p>
        </div>
      )}

      {matched && <p className="text-[11px] text-stone-500 dark:text-zinc-400">Material ilustrativo associado a <strong>{matched.name}</strong> ({matched.equipment}). Confira se a máquina, a pegada e o ângulo correspondem à sua ficha.</p>}
      {hasGif && total > 0 && <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200/70 dark:border-zinc-800">
        <button type="button" onClick={() => setMode('gif')} aria-pressed={effectiveMode === 'gif'}
          className={`min-h-[38px] px-2 rounded-lg text-xs font-medium ${effectiveMode === 'gif' ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs' : 'text-stone-600 dark:text-zinc-400'}`}>Execução contínua</button>
        <button type="button" onClick={() => setMode('photos')} aria-pressed={effectiveMode === 'photos'}
          className={`min-h-[38px] px-2 rounded-lg text-xs font-medium ${effectiveMode === 'photos' ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs' : 'text-stone-600 dark:text-zinc-400'}`}>Fotos passo a passo</button>
      </div>}
      {effectiveMode === 'photos' && total > 1 && <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Etapas da demonstração">
        {photos.map((url, step) => <button key={url} type="button" onClick={() => chooseFrame(step)} aria-pressed={index === step}
          className={`flex-1 min-w-[80px] min-h-[36px] px-2 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${index === step ? 'border-teal-600 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300' : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400'}`}>
          {step + 1}. {photoStageLabel(step, total)}
        </button>)}
      </div>}
    </div>
  );
}
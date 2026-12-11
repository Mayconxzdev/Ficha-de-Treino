import {demoAutoplayEnabled,setDemoAutoplay} from '../utils/mediaAutoplay';
import {resolveOriginalDemonstration} from '../data/originalDemonstrations';
import {remoteFallbackForLocalPhoto} from '../data/exerciseCatalog';
import {resolveDemonstration,SECONDARY_SOURCE} from '../data/exerciseDemonstrations';
import {SecondaryVideoStage} from './SecondaryVideoStage';
import {useCatalogReady} from './useCatalogReady';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { resolveContinuousMotion } from '../data/exerciseMotion';
import { loadGymGifCatalog,GYM_GIF_SOURCE , gymGifPosterUrl} from '../data/gymGifCatalog';
import { GymGifStage } from './GymGifStage';
const ContinuousMotionStage = lazy(() => import('./ContinuousMotionStage'));
import { Gauge, Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import {
  loadWorkoutGuideIndex,
  resolveExerciseAnimation,
  pinnedAnatomicalFallback,
  type AnatomicalAnimationAsset,
} from '../data/exerciseMedia';
import type { WorkoutExercise } from '../types/workout';
import { photoStageLabel, nextPhotoFrame } from '../utils/photoSequence';

function originalBlocked(id?:string){return id==='rosca-scott-barra-h'||id==='mobilidade-ombro-bastao'}

// Manual movement semantics: a one-frame source alone does not imply an isometric hold.
const VERIFIED_STATIC_HOLDS = new Set([
  'gymgif:abs/bodyweight-incline-side-plank','gymgif:abs/flag',
  'gymgif:abs/frog-planche','gymgif:abs/front-lever',
  'gymgif:abs/full-maltese','gymgif:abs/full-planche',
  'gymgif:abs/lean-planche','gymgif:abs/straddle-maltese',
  'gymgif:abs/straddle-planche','gymgif:abs/weighted-front-plank',
  'gymgif:upper-back/back-lever',
]);

interface ExerciseVisualStageProps {
  exercise: WorkoutExercise;
}

const SVG_PING_PONG = [0, 1, 2, 1] as const;

function prefersReducedMotion(): boolean {
  return !demoAutoplayEnabled();
}

/** Unified visual stage supporting source-attributed anatomical animations ("Animação")
 * and verified step-by-step photographs ("Passo a passo").
 */
export function ExerciseVisualStage({ exercise }: ExerciseVisualStageProps) {
  return <ExerciseVisualStageInner key={[exercise.id, exercise.templateId, exercise.name, exercise.equipment].join('|')} exercise={exercise} />;
}

function ExerciseVisualStageInner({ exercise }: ExerciseVisualStageProps) {
  useCatalogReady(exercise.templateId);
  const [, refreshGymCatalog] = useState(0);
  const [gifFailed,setGifFailed] = useState(false);
  const demo=resolveDemonstration(exercise);
  const matched=demo.match;
  const gif=demo.gif;
  const [secondaryFailed,setSecondaryFailed]=useState(false);
  const hasSecondary=Boolean(demo.video&&!secondaryFailed);
  const staticPoster=gymGifPosterUrl(gif);
  const hasGif = Boolean(gif&&!gifFailed);
  useEffect(()=>{let active=true;void loadGymGifCatalog().then(()=>{if(active)refreshGymCatalog(v=>v+1)}).catch(()=>{});return()=>{active=false}},[]);
  // Static holds need a still pose, never a moving pull-up surrogate.
  const isStatic=matched?.id==='pendurada-passiva';
  const motionId = hasGif||hasSecondary||isStatic||originalBlocked(matched?.id)?null:resolveContinuousMotion(exercise);
  const [motionFailed, setMotionFailed] = useState(false);
  const hasMotion = Boolean(motionId && !motionFailed);
  const syncAnimation = hasGif||hasSecondary||isStatic||originalBlocked(matched?.id)?null:resolveExerciseAnimation(exercise);
  const [dynamicAnimation, setDynamicAnimation] = useState<AnatomicalAnimationAsset | null>(null);
  const videoAsset = syncAnimation ?? dynamicAnimation;
  const isSvgSequence = videoAsset?.format === 'svg-sequence';
  const original=resolveOriginalDemonstration(exercise);
  const fromVideo=demo.videoFrames.length>0;
  const isManual=demo.manualFrames.length>0&&demo.photos.length<2;
  // When the exact movement has a verified three-frame anatomical animation,
  // use those same frames for the step-by-step tab rather than rendering empty.
  const isGuideFrames=Boolean(isSvgSequence&&videoAsset?.frameUrls?.length&&!demo.photos.length&&!demo.manualFrames.length&&!demo.illustrations.length&&!demo.singleIllustration&&!fromVideo);
  const isIllustrated=!fromVideo&&demo.photos.length<2&&(demo.illustrations.length>0||Boolean(demo.singleIllustration)||isManual||isGuideFrames);
  const photoUrls=fromVideo?demo.videoFrames:isManual?demo.manualFrames:isGuideFrames?[...(videoAsset?.frameUrls??[])]:isIllustrated?(demo.illustrations.length?demo.illustrations:demo.singleIllustration?[demo.singleIllustration]:[]):demo.photos;
  const isStillOnly=Boolean(demo.singleIllustration);
  // A failed two-frame extraction does NOT mean the exercise itself is an isometric hold.
  const isStaticHold=isStillOnly&&VERIFIED_STATIC_HOLDS.has(matched?.id??'');
  const photosKey = photoUrls?.join('|') ?? '';
  const positionLabel=(step:number,total:number)=>isManual?'Esquema '+(step+1):isGuideFrames?'Ilustração anatômica '+(step+1):isIllustrated?(total<=1?'Posição ilustrada':'Quadro '+(step+1)):fromVideo?'Quadro '+(step+1):photoStageLabel(step,total);

  const [mode, setMode] = useState<'animation' | 'photos'>('animation');
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [pinnedSvgFallback,setPinnedSvgFallback]=useState(false);
  const [videoPlaying, setVideoPlaying] = useState(() => !prefersReducedMotion());
  const [videoSlow, setVideoSlow] = useState(false);
  const [svgStep, setSvgStep] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [auto,setAuto]=useState(demoAutoplayEnabled);

  const [photoRetry,setPhotoRetry]=useState(0);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const [photoFallbacks, setPhotoFallbacks] = useState<Record<string, string>>({});
  const [loadedPhotos, setLoadedPhotos] = useState<Record<string, boolean>>({});
  const [frameIndex, setFrameIndex] = useState(0);
  const [photoPlaying, setPhotoPlaying] = useState(false);
  const [photoSlow, setPhotoSlow] = useState(false);
  const [progress, setProgress] = useState(0);

  const startedAt = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const expandedVideoRef = useRef<HTMLVideoElement | null>(null);

  const photos = useMemo(
    () => (photoUrls ?? []).filter((url) => !failedPhotos[url]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [photosKey, failedPhotos]
  );
  const total = photos.length;
  const isStill = total <= 1;
  const index = total ? frameIndex % total : 0;
  const hasVideo = Boolean(videoAsset && !videoFailed);
  const effectiveMode=mode==='photos'?(total?'photos':hasGif?'frames':'photos'):hasGif?'gif':hasSecondary?'video':hasVideo?'animation':hasMotion?'motion':'photos';

  useEffect(() => {
    setDynamicAnimation(null);
    if (syncAnimation || hasGif || hasSecondary || isStatic || originalBlocked(matched?.id)) return;
    let cancelled = false;
    void loadWorkoutGuideIndex().then((index) => {
      if (cancelled) return;
      const found = resolveExerciseAnimation(exercise, index);
      if (found) setDynamicAnimation(found);
    });
    return () => {
      cancelled = true;
    };
  }, [exercise.id, exercise.name, exercise.equipment, exercise.templateId, syncAnimation,hasGif,hasSecondary,isStatic,matched?.id,photoRetry]);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    setVideoReady(false);
    setVideoFailed(false);
    setPinnedSvgFallback(false);
    setVideoPlaying(!reduced);
    setVideoSlow(false);
    setSvgStep(0);
    setPhotoSlow(false);
    setExpanded(false);
    setFailedPhotos({});
    setPhotoFallbacks({});
    setLoadedPhotos({});
    setFrameIndex(0);
    setProgress(0);
    setPhotoPlaying(false);
    startedAt.current = Date.now();
  }, [exercise.id, gif, motionId, photosKey]);

  useEffect(()=>{const retry=()=>{setFailedPhotos({});setPhotoFallbacks({});setLoadedPhotos({});setGifFailed(false);setSecondaryFailed(false);setMotionFailed(false);setVideoFailed(false);setPhotoRetry(v=>v+1);};window.addEventListener('online',retry);return()=>window.removeEventListener('online',retry)},[]);

  // Preload 3-frame anatomical SVG sequence only for the active exercise
  useEffect(() => {
    if (!videoAsset || !isSvgSequence || !videoAsset.frameUrls.length || hasGif || hasSecondary) return;
    let cancelled = false;
    let failedCount = 0;
    for (const [idx, frameUrl] of videoAsset.frameUrls.entries()) {
      const img = new Image();
      img.crossOrigin='anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (!cancelled && idx === 0) setVideoReady(true);
      };
      img.onerror = () => {
        failedCount += 1;
        if (!cancelled && failedCount >= videoAsset.frameUrls.length) {
          setVideoFailed(true);
        }
      };
      img.src = frameUrl;
    }
    return () => {
      cancelled = true;
    };
  }, [videoAsset, isSvgSequence, hasGif, hasSecondary, photoRetry]);

  // Preload verified photos only for the currently selected exercise
  useEffect(() => {
    if (!photoUrls?.length) return;
    let cancelled = false;
    for (const url of photoUrls) {
      const img = new Image();
      img.crossOrigin='anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        if (!cancelled) setLoadedPhotos((previous) => ({ ...previous, [url]: true }));
      };
      img.onerror = () => {
        if (cancelled)return;
        const fallback=remoteFallbackForLocalPhoto(url)??pinnedAnatomicalFallback(url);
        if(fallback&&!photoFallbacks[url]){
          setPhotoFallbacks(previous=>({...previous,[url]:fallback}));
        }else{
          setFailedPhotos(previous=>({...previous,[url]:true}));
        }
      };
      img.src = photoFallbacks[url] ?? url;
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photosKey,photoRetry,photoFallbacks]);

  // Sync SVG sequence ping-pong playback
  useEffect(() => {
    if (!isSvgSequence || effectiveMode !== 'animation' || !videoPlaying) return;
    const intervalMs = videoSlow ? 1040 : 520;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setSvgStep((prev) => (prev + 1) % SVG_PING_PONG.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isSvgSequence, effectiveMode, videoPlaying, videoSlow]);

  // Sync video playback speed, pause/play, and visibility throttling
  useEffect(() => {
    if (isSvgSequence) return;
    const el = expanded ? expandedVideoRef.current : videoRef.current;
    const other = expanded ? videoRef.current : expandedVideoRef.current;
    if (other) other.pause();
    if (!el || effectiveMode !== 'animation') return;
    el.playbackRate = videoSlow ? 0.5 : 1;
    if (videoPlaying && document.visibilityState !== 'hidden') {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isSvgSequence, effectiveMode, videoPlaying, videoSlow, expanded, videoReady]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [expanded]);

  useEffect(() => {
    if (effectiveMode !== 'animation') return;
    const onVisibility = () => {
      const el = expanded ? expandedVideoRef.current : videoRef.current;
      if (!el) return;
      if (document.visibilityState === 'hidden') el.pause();
      else if (videoPlaying) void el.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [effectiveMode, videoPlaying, expanded]);

  // Step-by-step slideshow timer
  useEffect(() => {
    if (effectiveMode !== 'photos' || isStill || !photoPlaying || !photos.every(url => loadedPhotos[url])) return;
    const frameMs = photoSlow ? 2200 : 1000;
    startedAt.current = Date.now() - progress * frameMs;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const elapsed = Math.max(0, Date.now() - startedAt.current);
      const elapsedFrames = Math.floor(elapsed / frameMs);
      if (elapsedFrames > 0) {
        startedAt.current += elapsedFrames * frameMs;
        setFrameIndex((previous) => nextPhotoFrame(previous, total, elapsedFrames));
      }
      setProgress((Date.now() - startedAt.current) / frameMs);
    }, 80);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMode, isStill, photoPlaying, photoSlow, total, loadedPhotos, photos]);

  const chooseFrame = (selected: number) => {
    setPhotoPlaying(false);
    setProgress(1);
    setFrameIndex(selected);
  };

  const replayVideo = () => {
    if (isSvgSequence) {
      setSvgStep(0);
      setVideoPlaying(true);
      return;
    }
    const el = expanded ? expandedVideoRef.current : videoRef.current;
    if (el) {
      el.currentTime = 0;
      void el.play().catch(() => {});
    }
    setVideoPlaying(true);
  };

  const activeSvgIndex = videoAsset?.frameUrls.length
    ? SVG_PING_PONG[svgStep % SVG_PING_PONG.length] % videoAsset.frameUrls.length
    : 0;
  const activeSvgUrl = videoAsset?.frameUrls[activeSvgIndex] ?? videoAsset?.url ?? '';

  const renderVideoStage = (isLightbox = false) =>
    videoAsset ? (
      <div
        className={`relative w-full overflow-hidden rounded-2xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-[#303030] ${
          isLightbox ? 'max-h-[75dvh] aspect-video' : 'aspect-[4/3]'
        }`}
        data-testid={isLightbox ? 'video-lightbox' : 'video-stage'}
      >
        {!videoReady && !videoFailed && !photoUrls?.[0] && (
          <div className="absolute inset-0 animate-pulse bg-neutral-100 dark:bg-neutral-900" aria-hidden="true" />
        )}
        {isSvgSequence ? (
          <img
            src={(pinnedSvgFallback&&pinnedAnatomicalFallback(activeSvgUrl))||activeSvgUrl}
            crossOrigin="anonymous"
            alt={`Ilustração anatômica de ${exercise.name}`}
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={() => setVideoReady(true)}
            onError={() => {
              if(!pinnedSvgFallback&&pinnedAnatomicalFallback(activeSvgUrl))setPinnedSvgFallback(true);
              else setVideoFailed(true);
            }}
            className="h-full w-full object-contain p-4 pb-12 invert dark:invert-0 select-none"
          />
        ) : (
          <video
            ref={isLightbox ? expandedVideoRef : videoRef}
            src={videoAsset.url}
            poster={photoUrls?.[0]}
            muted
            loop
            playsInline
            autoPlay={!prefersReducedMotion()}
            preload="metadata"
            aria-label={`Animação de execução de ${exercise.name}`}
            onLoadedData={() => setVideoReady(true)}
            onError={() => {
              setVideoFailed(true);
            }}
            className="h-full w-full object-contain"
          />
        )}
        {!videoReady && !videoFailed && (
          <span className="absolute top-2.5 left-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white">
            Carregando animação…
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pb-2.5 pt-6 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-white">{isSvgSequence ? 'Posições ilustradas' : 'Animação contínua'}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setVideoSlow((prev) => !prev)}
              aria-label={videoSlow ? 'Velocidade normal' : 'Velocidade lenta (0,5×)'}
              className="min-h-8 inline-flex items-center gap-1 rounded-lg bg-black/60 hover:bg-black/80 px-2 py-1 text-xs text-white"
            >
              <Gauge className="w-3.5 h-3.5" /> {videoSlow ? '0,5×' : '1×'}
            </button>
            <button
              type="button"
              onClick={() => setVideoPlaying((prev) => !prev)}
              aria-label={videoPlaying ? 'Pausar animação' : 'Reproduzir animação'}
              className="min-h-8 inline-flex items-center gap-1 rounded-lg bg-black/60 hover:bg-black/80 px-2 py-1 text-xs text-white"
            >
              {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{videoPlaying ? 'Pausar' : 'Reproduzir'}</span>
            </button>
            <button
              type="button"
              onClick={replayVideo}
              aria-label="Reiniciar animação"
              className="min-h-8 inline-flex items-center justify-center rounded-lg bg-black/60 hover:bg-black/80 p-1.5 text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            {!isLightbox && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                aria-label="Ampliar animação"
                className="min-h-8 inline-flex items-center justify-center rounded-lg bg-black/60 hover:bg-black/80 p-1.5 text-white"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    ) : null;

  const renderPhotoStage = (isLightbox = false) =>
    total > 0 ? (
      <div
        className={`relative w-full overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-[#303030] ${
          isLightbox ? 'max-h-[75dvh] aspect-[4/3]' : 'aspect-[4/3]'
        }`}
        data-testid={isLightbox ? 'photo-lightbox' : 'photo-stage'}
        data-frame={index}
        data-total-frames={total}
      >
        {!loadedPhotos[photos[index]] && (
          <div className="absolute inset-0 animate-pulse bg-neutral-200/70 dark:bg-neutral-800/70" aria-hidden="true" />
        )}
        {photos.map((url, step) => (
          <img
            key={url+'-'+photoRetry}
            src={photoFallbacks[url]??url}
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
            alt={`${exercise.name} — ${positionLabel(step,total)}`}
            onLoad={() => setLoadedPhotos((prev) => ({ ...prev, [url]: true }))}
            onError={() => {
              const fallback=remoteFallbackForLocalPhoto(url)??pinnedAnatomicalFallback(url);
              if(fallback&&!photoFallbacks[url])setPhotoFallbacks(prev=>({...prev,[url]:fallback}));
              else setFailedPhotos(prev=>({...prev,[url]:true}));
            }}
            className={`absolute inset-0 h-full w-full object-contain p-1 transition-opacity duration-200 ${
              index === step ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3.5 pb-2.5 pt-7 space-y-2">
          <div className="flex justify-between items-center gap-2">
            <span className="text-xs font-medium text-white tracking-tight">
              {isStill ? ((isStaticHold||isStatic)?'Posição mantida':isIllustrated?'Uma posição ilustrada':'Fotografia única') : `${index + 1} / ${total} · ${positionLabel(index,total)}`}
            </span>
            <div className="flex gap-1.5 shrink-0">
              {!isStill && (
                <>
                  <button
                    type="button"
                    onClick={() => setPhotoSlow((previous) => !previous)}
                    aria-label={photoSlow ? 'Velocidade normal' : 'Velocidade lenta'}
                    className="min-h-8 inline-flex items-center gap-1 rounded-lg bg-black/60 hover:bg-black/80 px-2 py-1 text-xs text-white"
                  >
                    <Gauge className="w-3.5 h-3.5" /> {photoSlow ? 'Lento' : '1×'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPlaying((previous) => !previous);
                      setProgress(0);
                    }}
                    aria-label={photoPlaying ? 'Pausar passo a passo' : 'Reproduzir passo a passo'}
                    className="min-h-8 inline-flex items-center gap-1 rounded-lg bg-black/60 hover:bg-black/80 px-2 py-1 text-xs text-white"
                  >
                    {photoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{photoPlaying ? 'Pausar' : 'Reproduzir'}</span>
                  </button>
                </>
              )}
              {!isLightbox && (
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  aria-label="Ampliar imagem"
                  className="min-h-8 inline-flex items-center justify-center rounded-lg bg-black/60 hover:bg-black/80 p-1.5 text-white"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          {!isStill && (
            <div
              className="grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {photos.map((url, step) => (
                <div key={url} className="h-1 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-white"
                    style={{
                      width: `${index > step ? 100 : index === step ? Math.min(100, Math.round(progress * 100)) : 0}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    ) : null;

  const renderGif = (lightbox = false) => gif ? <GymGifStage key={effectiveMode} framesMode={effectiveMode==='frames'} url={gif} name={exercise.name} onUnavailable={()=>{if(effectiveMode==='frames'){setMode('animation');return;}setGifFailed(true)}} onExpand={lightbox?undefined:()=>setExpanded(true)} /> : null;

  const renderMotion = (lightbox = false) => motionId ? (
    <Suspense fallback={<div className="aspect-[4/3] rounded-xl bg-neutral-100 dark:bg-neutral-900 grid place-items-center text-xs">Carregando demonstração 3D…</div>}>
      <ContinuousMotionStage motionId={motionId} name={exercise.name} onUnavailable={() => { setMotionFailed(true); }} onExpand={lightbox ? undefined : () => setExpanded(true)} />
    </Suspense>
  ) : null;

  return (
    <div className="space-y-2.5" data-testid="visual-stage" data-mode={effectiveMode}>
      {(
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030]"
          role="group"
          aria-label="Modo de demonstração"
        >
          <button
            type="button"
            onClick={() => setMode('animation')} disabled={!hasGif&&!hasSecondary&&!hasMotion&&!hasVideo}
            aria-pressed={effectiveMode !== 'photos' && effectiveMode !== 'frames'}
            className={`min-h-10 px-2 rounded-lg text-xs font-medium transition-colors ${
              effectiveMode !== 'photos' && effectiveMode !== 'frames'
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            Animação
          </button>
          <button
            type="button"
            onClick={() => setMode('photos')}
            aria-pressed={effectiveMode === 'photos' || effectiveMode === 'frames'}
            className={`min-h-10 px-2 rounded-lg text-xs font-medium transition-colors ${
              effectiveMode === 'photos' || effectiveMode === 'frames'
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            {total?(isIllustrated?(isStillOnly?'Posição ilustrada':'Quadros ilustrados'):fromVideo?'Quadros do vídeo':'Passo a passo'):hasGif?'Posições ilustradas':'Passo a passo'}
          </button>
        </div>
      )}

      {(effectiveMode === 'gif' || effectiveMode === 'frames') && hasGif ? (expanded?<div className="aspect-[4/3]"/>:renderGif()) : effectiveMode==='video'&&demo.video ? (expanded?<div className="aspect-[4/3]"/>:<SecondaryVideoStage url={demo.video} name={exercise.name} onUnavailable={()=>setSecondaryFailed(true)} onExpand={()=>setExpanded(true)}/>) : effectiveMode === 'motion' && hasMotion ? (
        expanded ? <div className="aspect-[4/3]" /> : renderMotion()
      ) : effectiveMode === 'animation' && hasVideo ? (
        renderVideoStage(false)
      ) : total > 0 ? (
        renderPhotoStage(false)
      ) : staticPoster ? (
        <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden"><img src={staticPoster} alt={`Posição ilustrada de ${exercise.name}`} className="aspect-[4/3] w-full object-contain"/><div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-neutral-700"><span>Posição ilustrada · animação indisponível</span><button type="button" className="underline" onClick={()=>{setGifFailed(false);setMode('animation')}}>Tentar novamente</button></div></div>
      ) : (
        <div
          className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-neutral-50 dark:bg-[#202020] border border-dashed border-neutral-300 dark:border-[#303030] px-6 flex flex-col items-center justify-center text-center gap-2"
          data-testid="no-visual-stage"
        >
          <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
            {mode==='photos'&&!original&&!isStatic?'Passo a passo indisponível para esta variação':original?'Esquema interno disponível; animação automática indisponível':isStatic?'Este exercício é uma posição estática':'Demonstração indisponível para esta variação'}
          </p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-xs leading-relaxed">
            Confira as instruções abaixo ou selecione a variação e o equipamento exatos ao editar.
          </p>
        </div>
      )}

      {fromVideo&&effectiveMode==='photos'&&<p className="text-xs text-neutral-500">Posições extraídas do vídeo correspondente.</p>}
      {effectiveMode==='photos'&&isGuideFrames&&<p className="text-xs text-neutral-500">Três posições anatômicas exatas da biblioteca workout-guide (Bryl Lim / Everkinetic), CC BY-SA 4.0. São ilustrações, não fotografias reais.</p>}
      {effectiveMode==='photos'&&isManual&&<p className="text-xs text-neutral-500">Esquemas próprios do movimento com o equipamento exato. Ilustrações esquemáticas, não fotografias ou validação biomecânica individual. Confira também a demonstração real no link abaixo.</p>}
      {effectiveMode==='photos'&&isIllustrated&&!isManual&&!isGuideFrames&&<p className="text-xs text-neutral-500">{isStillOnly?'A fonte original oferece apenas uma posição nítida para este movimento.':'Dois quadros do mesmo exercício extraídos da animação principal.'} São ilustrações, não fotografias reais.</p>}
      {effectiveMode==='frames' && <p className="text-xs text-neutral-500">Posições retiradas da animação. Não são fotografias reais.</p>}
      {matched?.id==='mobilidade-ombro-bastao'&&<a className="block text-xs font-medium underline underline-offset-2" href="https://www.youtube.com/watch?v=TKBO0oFQfak" target="_blank" rel="noopener noreferrer">Ver mobilidade com bastão (vídeo externo)</a>}
      {isStatic&&<p className="text-xs text-neutral-500">Sustente a posição pelo tempo da ficha; não faça repetições de barra fixa.</p>}
      {original && <a className="block text-xs font-medium underline underline-offset-2" href={original.external} target="_blank" rel="noopener noreferrer" >{original.id==='dowel'?'Ver execução real com bastão':'Ver execução real com barra H'}</a>}
      {effectiveMode === 'photos' && total > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Etapas da demonstração">
          {photos.map((url, step) => (
            <button
              key={url}
              type="button"
              onClick={() => chooseFrame(step)}
              aria-pressed={index === step}
              className={`min-h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                index === step
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-950'
                  : 'border-neutral-200 dark:border-[#303030] text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              {positionLabel(step,total)}
            </button>
          ))}
        </div>
      )}

      {(matched || videoAsset || hasMotion || hasGif) && (
        <details className="text-[11px] text-neutral-500 dark:text-neutral-400">
          <summary className="cursor-pointer hover:text-neutral-800 dark:hover:text-neutral-200">
            Créditos das demonstrações
          </summary>
          <div className="mt-1.5 space-y-1 pl-2 border-l border-neutral-200 dark:border-[#303030]">
            <p>Confira se máquina, pegada e ângulo correspondem à sua prescrição.</p>
            <label className="flex gap-2 items-center"><input type="checkbox" checked={auto} onChange={e=>{setDemoAutoplay(e.target.checked);setAuto(e.target.checked)}}/> Reprodução automática ao abrir exercícios</label>
            {gif && <p>Animação principal: <a href={GYM_GIF_SOURCE} target="_blank" rel="noopener noreferrer">ExerciseGymGifsDB v1.1.0</a>. Direitos das imagens pertencem aos respectivos autores. O repositório não concede direitos sobre os GIFs de terceiros.</p>}
            {hasSecondary && <p>Vídeo: <a href={SECONDARY_SOURCE} target="_blank" rel="noopener noreferrer">Workout Free Videos v2.0.0</a> (CC0).</p>}
            {hasMotion && !hasVideo && !hasGif && !hasSecondary && <p>Modelo 3D: <a href="https://github.com/hamedafzali/PixelWizardsGymMotion" target="_blank" rel="noopener noreferrer">PixelWizardsGymMotion</a> (MIT). Correspondência por movimento e equipamento.</p>}
            {hasVideo && videoAsset && !hasGif && !hasSecondary && (
              <p>
                Ilustração anatômica: {videoAsset.author} ·{' '}
                <a
                  href={videoAsset.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2"
                >
                  {videoAsset.license}
                </a>{' '}
                ({videoAsset.sourceName})
              </p>
            )}
            {total > 0 && (isManual?<p>Esquemas originais gerados para o equipamento exato, sem revisão biomecânica individual.</p>:isGuideFrames?<p>Quadros anatômicos originais da fonte workout-guide (Bryl Lim / Everkinetic, CC BY-SA 4.0).</p>:isIllustrated?<p>Quadros da animação original. Não são fotografias nem revisão biomecânica individual.</p>:fromVideo?<p>Quadros extraídos do vídeo correspondente (Workout Free Videos, CC0); não são um ensaio fotográfico independente.</p>:<p>Fotografias: free-exercise-db (Domínio Público / Unlicense)</p>)}
            {original && <p>Esquema interno original disponível para esta variação; não é uma fotografia. <a href={original.external} target="_blank" rel="noopener noreferrer" className="underline">{original.id==='dowel'?'Ver demonstração externa com bastão':'Ver demonstração externa da barra H'}</a>.</p>}
          </div>
        </details>
      )}

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Demonstração ampliada de ${exercise.name}`}
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExpanded(false);
          }}
        >
          <div className="w-full max-w-3xl bg-white dark:bg-[#171717] rounded-2xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {exercise.name}
              </h3>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Fechar ampliação"
                className="min-h-10 min-w-10 rounded-xl flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(effectiveMode === 'gif' || effectiveMode === 'frames') && hasGif ? renderGif(true) : effectiveMode==='video'&&demo.video?<SecondaryVideoStage url={demo.video} name={exercise.name} onUnavailable={()=>setSecondaryFailed(true)}/>: effectiveMode === 'motion' && hasMotion ? renderMotion(true) : effectiveMode === 'animation' && hasVideo ? renderVideoStage(true) : renderPhotoStage(true)}
          </div>
        </div>
      )}
    </div>
  );
}

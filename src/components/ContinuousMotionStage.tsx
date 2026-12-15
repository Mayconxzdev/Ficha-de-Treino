import {demoAutoplayEnabled} from '../utils/mediaAutoplay';
import { useEffect, useRef, useState } from 'react';
import { MOTIONS } from 'pixelwizards-gym-motion';
import { GymViewer } from 'pixelwizards-gym-motion/three';
import { Gauge, Maximize2, Pause, Play, RotateCcw } from 'lucide-react';

interface Props {
  motionId: string;
  name: string;
  onUnavailable: () => void;
  onExpand?: () => void;
}
export default function ContinuousMotionStage({ motionId, name, onUnavailable, onExpand }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<GymViewer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(() => demoAutoplayEnabled());
  const [slow, setSlow] = useState(false);
  const fail = useRef(onUnavailable);
  fail.current = onUnavailable;
  useEffect(() => {
    let disposed = false;
    let instance: GymViewer | undefined;
    setReady(false);
    // Bound 3D initialization and always release the fallback timer on every failure path.
    // If WebGL is unavailable, the parent switches to the verified local photo sequence.
    let timeout: number | undefined;
    const markUnavailable = () => {
      if (disposed) return;
      if (timeout !== undefined) window.clearTimeout(timeout);
      fail.current();
    };
    timeout = window.setTimeout(markUnavailable, 8000);
    try {
      const spec = MOTIONS[motionId];
      if (!host.current || !spec) throw new Error('Unknown explicit motion');
      instance = new GymViewer(host.current, {
        spec, label: name, background: '#f2f2f2', quality: 'standard',
        maxPixelRatio: 1.5, playing: false, interactive: true, shadows: true,
      });
      viewer.current = instance;
      void instance.ready.then(() => {
        window.clearTimeout(timeout);
        if (!disposed) setReady(true);
      }).catch(markUnavailable);
    } catch { markUnavailable(); }
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      viewer.current = null;
      instance?.dispose();
    };
  }, [motionId, name]);

  useEffect(() => {
    if (!ready) return;
    const update = () => {
      if (playing && !document.hidden) viewer.current?.play();
      else viewer.current?.pause();
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [ready, playing]);
  useEffect(() => { viewer.current?.setSpeed(slow ? 0.5 : 1); }, [slow, ready]);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-neutral-100 border border-neutral-200 dark:border-neutral-700" data-testid="continuous-motion" data-ready={ready} data-motion={motionId}>
      <div ref={host} className="absolute inset-0" />
      {!ready && <p className="absolute inset-0 grid place-items-center text-sm text-neutral-600">Carregando modelo 3D…</p>}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/75 px-2 py-2 text-white text-xs">
        <span>Movimento 3D</span>
        <div className="flex gap-1">
          <button className="rounded-md px-2 py-1 inline-flex gap-1 items-center" onClick={() => setSlow(v => !v)} aria-label={slow ? 'Velocidade 0,5× (alternar para normal)' : 'Velocidade 1× (alternar para lenta)'}><Gauge size={14}/>{slow ? '0,5×' : '1×'}</button>
          <button className="rounded-md px-2 py-1" onClick={() => setPlaying(v => !v)} aria-label={playing ? 'Pausar animação' : 'Reproduzir animação'}>{playing ? <Pause size={15}/> : <Play size={15}/>}</button>
          <button className="rounded-md px-2 py-1" onClick={() => { viewer.current?.seek(0); setPlaying(true); }} aria-label="Reiniciar animação"><RotateCcw size={15}/></button>
          {onExpand && <button className="rounded-md px-2 py-1" onClick={onExpand} aria-label="Ampliar animação"><Maximize2 size={15}/></button>}
        </div>
      </div>
    </div>
  );
}

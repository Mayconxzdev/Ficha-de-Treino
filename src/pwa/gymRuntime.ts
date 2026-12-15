import { useEffect } from 'react';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/** Call inside a user gesture (tap/click) so mobile browsers allow timer audio alerts later. */
export function unlockAudio(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'ambient') {
      nav.audioSession.type = 'ambient';
    }
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore unsupported audio APIs
  }
}

export type TimerToneKind = 'rest_end' | 'work_start' | 'recovery_start' | 'tick';

export function playTimerTone(kind: TimerToneKind = 'rest_end'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const playNote = (freqStart: number, freqEnd: number, startOffset: number, duration: number, peak = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, now + startOffset);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, now + startOffset + duration * 0.7);
      }
      gain.gain.setValueAtTime(peak, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'rest_end') {
      playNote(660, 880, 0, 0.28, 0.09);
      playNote(880, 990, 0.18, 0.25, 0.07);
    } else if (kind === 'work_start') {
      playNote(784, 1046, 0, 0.22, 0.09);
    } else if (kind === 'recovery_start') {
      playNote(587, 440, 0, 0.24, 0.08);
    } else {
      playNote(520, 520, 0, 0.08, 0.05);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function triggerHaptic(kind: 'tap' | 'phase' | 'done' = 'done'): void {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (kind === 'tap') navigator.vibrate(20);
    else if (kind === 'phase') navigator.vibrate([70, 40, 70]);
    else navigator.vibrate([120, 60, 120]);
  } catch {
    // Ignore vibration errors
  }
}

export function requestPersistentStorage(): void {
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (storage && typeof storage.persisted === 'function' && typeof storage.persist === 'function') {
      void storage.persisted().then((already) => {
        if (!already) return storage.persist();
        return already;
      }).catch(() => {});
    }
  } catch {
    // Ignore storage API errors
  }
}

/** Keeps the phone screen awake during active workouts when opted in by the user. */
export function useScreenWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined') return;
    const wakeLockApi = (navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    }).wakeLock;
    if (!wakeLockApi) return;

    let active = true;
    let sentinel: { release: () => Promise<void> } | null = null;

    const acquire = () => {
      if (!active || document.visibilityState !== 'visible') return;
      void wakeLockApi
        .request('screen')
        .then((s) => {
          if (!active) {
            void s.release().catch(() => {});
            return;
          }
          sentinel = s;
        })
        .catch(() => {});
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquire();
    };

    acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
    };
  }, [enabled]);
}

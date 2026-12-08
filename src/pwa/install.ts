/** Centralized install event handler so OAuth/layout remounts do not miss the prompt. */
import { detectBrowser, identifyInstallPlatform, isStandalone, type InstallPlatform } from './platform';

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}
export interface InstallState {
  canPrompt: boolean;
  installed: boolean;
  platform: InstallPlatform;
  browser: string;
}
interface IOSNavigator extends Navigator { standalone?: boolean }
const listeners = new Set<() => void>();
let currentPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
let installedByEvent = false;
function publish() { for (const notify of listeners) notify(); }
export function getInstallState(): InstallState {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return {canPrompt:false,installed:false,platform:'desktop',browser:'other'};
  return {
    canPrompt: Boolean(currentPrompt),
    installed: installedByEvent || isStandalone(window.matchMedia('(display-mode: standalone)').matches, (navigator as IOSNavigator).standalone === true),
    platform: identifyInstallPlatform(navigator.userAgent, navigator.maxTouchPoints),
    browser: detectBrowser(navigator.userAgent),
  };
}
export function initializeInstallEvents() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    currentPrompt = e as BeforeInstallPromptEvent;
    publish();
  });
  window.addEventListener('appinstalled', () => {installedByEvent = true;currentPrompt = null;publish();});
  window.matchMedia('(display-mode: standalone)').addEventListener?.('change', publish);
}
export function subscribeInstallState(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export async function promptInstall(): Promise<boolean> {
  if (!currentPrompt) return false;
  const event = currentPrompt;
  currentPrompt = null;
  publish();
  await event.prompt();
  const choice = await event.userChoice;
  publish();
  return choice.outcome === 'accepted';
}
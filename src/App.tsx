import {usePlanMediaOffline} from './hooks/usePlanMediaOffline';
import { hasCompletedStage } from './utils/metricHistory';
import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileDown,
  Moon,
  Pencil,
  MoreHorizontal,
  Plus,
  FolderPlus,
  UserRound,
  UsersRound,
  Share2,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { AddExerciseModal } from './components/AddExerciseModal';
import { EditExerciseModal } from './components/EditExerciseModal';
import { DiaryModal } from './components/DiaryModal';
import { ExerciseDetailPanel } from './components/ExerciseDetailPanel';
import { ExerciseRow } from './components/ExerciseRow';
import { ExportPdfModal } from './components/ExportPdfModal';
import { GlossaryModal } from './components/GlossaryModal';
import { ImportModal } from './components/ImportModal';
import { RestTimerBar } from './components/RestTimerBar';
import { ShareModal } from './components/ShareModal';
import {PwaStatusBadge, InstallSuggestion} from './pwa/InstallApp';
import {secondsRemaining} from './pwa/clock';
import {playTimerTone,requestPersistentStorage,triggerHaptic,unlockAudio,useScreenWakeLock} from './pwa/gymRuntime';
import {compileWorkoutFlow,nextPendingStep,type FlowWork} from './utils/workoutFlow';
import { DEFAULT_WORKOUT_PLAN } from './data/defaultPlan';
import { useCloudDiary } from './hooks/useCloudDiary';
import { userStorageKey, isLocallyDeleted } from './cloud/scopedStorage';
import {loadLocalDiary,persistLocalDiary,type LocalDiaryRecord} from './cloud/localDiaryStore';
import { HISTORY_STORAGE_KEY, MEASURES_STORAGE_KEY, ARCHIVES_STORAGE_KEY, DATES_STORAGE_KEY, localDate } from './utils/diary';
import { getSplitSessionContext, trackingReducer, type WorkoutTrackingState } from './utils/sessionLifecycle';
import type { BodyMeasurement, DiaryDocument, PlanArchive } from './types/diary';
import type {
  ProgressMap,
  SetEntry,
  WorkoutExercise,
  WorkoutPlan,
} from './types/workout';
import { getSetEntries, indexLastExerciseSets } from './utils/setTracking';
import { fieldPatch, previousFieldValue, readField, resolveFields } from './utils/exerciseMetrics';
import {indexProgressionAdvice} from './utils/progressionAdvice';
import {getPrescription,restForGroupedSet} from './utils/trainingPrescription';
import { hasUserData } from './utils/diary';
import { archiveCycle, removeArchiveFromDiary, shouldArchiveOnSwitch } from './utils/planLifecycle';
import { cloneForStudent } from './trainer/planUtils';
import { parseShareHash } from './utils/shareLink';
import { nextSplitCode } from './utils/splitNaming';
import {
  calculateSplitProgress,
  getExerciseProgress,
  toggleSetCompletion,
  updateSetProgress,
} from './utils/workoutLogic';

const GuidedCreation = lazy(() => import('./features/guidedCreation/GuidedCreation').then(m=>({default:m.GuidedCreation})));
const TrainerWorkspace = lazy(() => import('./trainer/TrainerWorkspace').then(m=>({default:m.TrainerWorkspace})));

const STORAGE_KEYS = {
  plan: 'ficha_plan_v2',
  progress: 'ficha_progress_v2',
  activeSplit: 'ficha_active_split_v2',
  theme: 'ficha_theme_v1',
  chime: 'ficha_pref_chime_v1',
  wakeLock: 'ficha_pref_wakelock_v1',
  noticeDismissed: 'ficha_notice_dismissed_v2',
};

export type ThemeMode = 'light' | 'dark' | 'system';

function loadJson<T>(key: string, fallback: T, userId: string): T {
  try {
    const raw = window.localStorage.getItem(userStorageKey(userId, key));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface RestTimerState {
  remaining: number;
  total: number;
  isRunning: boolean;
  exerciseName: string;
  deadlineMs?: number;
}

export default function App(props:{userId:string;userEmail:string}){
  const [loaded,setLoaded]=useState<{userId:string;record:LocalDiaryRecord|null}|null>(null);
  useEffect(()=>{
    let active=true;
    void loadLocalDiary(props.userId).then(record=>{if(active)setLoaded({userId:props.userId,record});});
    return()=>{active=false;};
  },[props.userId]);
  if(!loaded||loaded.userId!==props.userId)return <main className="min-h-dvh grid place-items-center text-sm" role="status">Recuperando seus registros neste aparelho…</main>;
  return <AppContent key={props.userId} {...props} initialRecord={loaded.record}/>;
}
function readLocalString(key:string):string|null{try{return window.localStorage.getItem(key);}catch{return null;}}
function AppContent({userId,userEmail,initialRecord}:{userId:string;userEmail:string;initialRecord:LocalDiaryRecord|null}) {
  const initial=initialRecord?.diary;
  const lastLocalWrite=useRef(initialRecord?.savedAt??0);
  const [sharedSession, setSharedSession] = useState<{
    plan: WorkoutPlan;
    isPreview: boolean;
  } | null>(() =>
    typeof window !== 'undefined' ? parseShareHash(window.location.hash) : null
  );

  const [ownPlan, setOwnPlan] = useState<WorkoutPlan>(() =>
    initial?.plan??loadJson<WorkoutPlan>(STORAGE_KEYS.plan, DEFAULT_WORKOUT_PLAN, userId)
  );
  const plan = sharedSession ? sharedSession.plan : ownPlan;
  const isSharedView = sharedSession !== null;
  const isSharedPreview = sharedSession?.isPreview === true;

  const progressStorageKey = isSharedView
    ? `ficha_shared_progress_${plan.id}`
    : STORAGE_KEYS.progress;

  const [tracking, dispatchTracking] = useReducer(
    trackingReducer,
    undefined,
    (): WorkoutTrackingState => ({
      progressMap: (!isSharedView ? initial?.progress : undefined) ?? loadJson<ProgressMap>(progressStorageKey, {}, userId),
      sessions: initial?.sessions ?? loadJson(HISTORY_STORAGE_KEY, [], userId),
      sessionDates: initial?.sessionDates ?? loadJson(DATES_STORAGE_KEY, {}, userId),
      activeSessionIds: initial?.activeSessionIds ?? {},
    })
  );
  const { progressMap, sessions, sessionDates, activeSessionIds } = tracking;
  const ownTrackingRef = useRef<WorkoutTrackingState>(tracking);
  if (!isSharedView) ownTrackingRef.current = tracking;

  const [measurements, setMeasurements] = useState<BodyMeasurement[]>(() => initial?.measurements??loadJson(MEASURES_STORAGE_KEY, [], userId));
  const [archivedPlans, setArchivedPlans] = useState<PlanArchive[]>(() => initial?.archivedPlans??loadJson(ARCHIVES_STORAGE_KEY, [], userId));
  const [deletedArchiveIds, setDeletedArchiveIds] = useState<string[]>(() => initial?.deletedArchiveIds??[]);
  const [activeSplitId, setActiveSplitId] = useState<string>(() => {
    if (sharedSession) {
      return sharedSession.plan.splits[0]?.id ?? '';
    }
    const saved = initial?.activeSplitId??readLocalString(userStorageKey(userId, STORAGE_KEYS.activeSplit));
    const initialPlan = initial?.plan??loadJson<WorkoutPlan>(
      STORAGE_KEYS.plan,
      DEFAULT_WORKOUT_PLAN,
      userId
    );
    if (saved && initialPlan.splits.some((s) => s.id === saved)) {
      return saved;
    }
    return initialPlan.splits[0]?.id ?? '';
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = readLocalString(STORAGE_KEYS.theme);
    return saved === 'dark' || saved === 'system' ? saved : 'light';
  });
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const darkMode = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(() => readLocalString(STORAGE_KEYS.chime) !== '0');
  const [wakeLockEnabled, setWakeLockEnabled] = useState<boolean>(() => readLocalString(STORAGE_KEYS.wakeLock) === '1');
  useScreenWakeLock(wakeLockEnabled);
  useEffect(() => { requestPersistentStorage(); }, []);
  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEYS.wakeLock, wakeLockEnabled ? '1' : '0'); } catch {}
  }, [wakeLockEnabled]);
  const [noticeDismissed, setNoticeDismissed] = useState<boolean>(() => {
    return readLocalString(userStorageKey(userId, STORAGE_KEYS.noticeDismissed)) === '1';
  });
  const [dismissedStaleKey, setDismissedStaleKey] = useState<string | null>(null);

  // React to URL hash changes (e.g., entering/exiting a shared link)
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseShareHash(window.location.hash);
      setSharedSession(parsed);
      if (parsed) {
        setActiveSplitId(parsed.plan.splits[0]?.id ?? '');
        setSelectedExerciseId(parsed.plan.splits[0]?.exercises[0]?.id ?? '');
        dispatchTracking({
          type: 'SET_PROGRESS_MAP',
          progressMap: loadJson<ProgressMap>(`ficha_shared_progress_${parsed.plan.id}`, {}, userId),
        });
        setRestTimer(null);
      } else {
        dispatchTracking({ type: 'HYDRATE', state: ownTrackingRef.current });
        setActiveSplitId(ownPlan.splits[0]?.id ?? '');
        setSelectedExerciseId(ownPlan.splits[0]?.exercises[0]?.id ?? '');
        setRestTimer(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [ownPlan, userId]);

  const activeSplit = useMemo(
    () =>
      plan.splits.find((s) => s.id === activeSplitId) ??
      plan.splits[0] ??
      null,
    [plan.splits, activeSplitId]
  );

  const offlineMedia=usePlanMediaOffline(plan);
  const activeSplitSessionId = activeSplit ? activeSessionIds[activeSplit.id] : undefined;
  const lastExerciseSet = useMemo(
    () =>
      indexLastExerciseSets(
        sessions,
        activeSplitSessionId ? { excludeSessionIds: [activeSplitSessionId] } : undefined
      ),
    [sessions, activeSplitSessionId]
  );

  const progressionAdvice=useMemo(()=>indexProgressionAdvice(sessions,activeSplitSessionId),[sessions,activeSplitSessionId]);
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const refreshClock = () => setClockNowMs(Date.now());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshClock();
    };
    window.addEventListener('focus', refreshClock);
    document.addEventListener('visibilitychange', onVisibility);
    const id = window.setInterval(refreshClock, 60_000);
    return () => {
      window.removeEventListener('focus', refreshClock);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(id);
    };
  }, []);

  const splitSessionContext = useMemo(
    () => (activeSplit && !isSharedView ? getSplitSessionContext(activeSplit, tracking, clockNowMs) : null),
    [activeSplit, isSharedView, tracking, clockNowMs]
  );

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    () => activeSplit?.exercises[0]?.id ?? ''
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [sharedImportText] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const text = [params.get('title'), params.get('text')].filter(Boolean).join('\n').trim().slice(0, 50000);
      if (text && !isSharedView) {
        window.history.replaceState(null, '', window.location.pathname + window.location.hash);
        return text;
      }
      return '';
    } catch {
      return '';
    }
  });
  const [importOpen, setImportOpen] = useState(() => Boolean(sharedImportText));
  const [guidedOpen,setGuidedOpen]=useState(false);
  const [onboardingOpen,setOnboardingOpen] = useState(() => !readLocalString(userStorageKey(userId,'ficha_onboarding_v1')));
  const onboardingKey = userStorageKey(userId,'ficha_onboarding_v1');
  const [shareOpen, setShareOpen] = useState(false);
  const [exportPdfOpen, setExportPdfOpen] = useState(false);
  const [pdfArchivePlan,setPdfArchivePlan]=useState<WorkoutPlan|null>(null);
  const [trainerOpen, setTrainerOpen] = useState(false);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [diaryOpen, setDiaryOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const prevRemainingRef = useRef<number>(0);
  useEffect(()=>{const stop=()=>setRestTimer(null);window.addEventListener('tf-protocol-start',stop);return()=>window.removeEventListener('tf-protocol-start',stop);},[]);

  const diaryDocument = useMemo<DiaryDocument>(() => ({
    schemaVersion: 3,
    plan: ownPlan,
    progress: isSharedView ? ownTrackingRef.current.progressMap : progressMap,
    sessions,
    measurements,
    archivedPlans,
    ...(deletedArchiveIds.length?{deletedArchiveIds}:{}),
    sessionDates,
    ...(Object.keys(activeSessionIds).length ? { activeSessionIds } : {}),
    activeSplitId,
  }), [ownPlan, isSharedView, progressMap, sessions, measurements, archivedPlans, deletedArchiveIds, sessionDates, activeSessionIds, activeSplitId]);

  const applyDiary = useCallback((doc: DiaryDocument) => {
    setOwnPlan(doc.plan);
    dispatchTracking({
      type: 'HYDRATE',
      state: {
        progressMap: doc.progress,
        sessions: doc.sessions,
        sessionDates: doc.sessionDates,
        activeSessionIds: doc.activeSessionIds ?? {},
      },
    });
    setMeasurements(doc.measurements);
    setArchivedPlans(doc.archivedPlans);
    setDeletedArchiveIds(doc.deletedArchiveIds??[]);
    setActiveSplitId(doc.plan.splits.some(s => s.id === doc.activeSplitId) ? doc.activeSplitId : (doc.plan.splits[0]?.id ?? ''));
    setSelectedExerciseId(doc.plan.splits[0]?.exercises[0]?.id ?? '');
    setRestTimer(null);
  }, []);

  const cloud = useCloudDiary(diaryDocument, applyDiary, isSharedView || (ownPlan.source === 'template' && !hasUserData(diaryDocument)), userId);
  useEffect(() => { if (hasUserData(diaryDocument)) setOnboardingOpen(false); }, [diaryDocument]);

  useEffect(() => {
    // First login must not write the sample fixture to this user's account.
    // Wait for the remote diary; persist only actual user data.
    if(isSharedView||isLocallyDeleted(userId)||cloud.status==='verificando'||
       (ownPlan.source==='template'&&!hasUserData(diaryDocument)))return;
    let active=true;
    let flushed=false;
    const flush=()=>{
      if(flushed)return;
      flushed=true;
      const savedAt=Math.max(Date.now(),lastLocalWrite.current+1);
      lastLocalWrite.current=savedAt;
      void persistLocalDiary(userId,diaryDocument,savedAt).then(result=>{
        if(active)setStorageError(!result.local&&!result.indexed);
      });
    };
    const timer=window.setTimeout(flush,200);
    const onHide=()=>{if(document.visibilityState==='hidden')flush();};
    window.addEventListener('pagehide',flush);
    document.addEventListener('visibilitychange',onHide);
    return()=>{
      active=false;
      window.clearTimeout(timer);
      window.removeEventListener('pagehide',flush);
      document.removeEventListener('visibilitychange',onHide);
      if(!flushed)flush();
    };
  },[diaryDocument,isSharedView,userId,cloud.status,ownPlan.source]);

  // Track system theme preference & sync <html> dark class
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#0d0d0e' : '#FAFAF9');
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, themeMode);
    } catch {
      // ignore storage errors
    }
  }, [darkMode, themeMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.chime, chimeEnabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [chimeEnabled]);

  // Shared previews are isolated; the personal journal is the only current personal snapshot.
  useEffect(()=>{
    if(!isSharedView)return;
    try{window.localStorage.setItem(userStorageKey(userId,progressStorageKey),JSON.stringify(progressMap));}catch{}
  },[isSharedView,progressMap,progressStorageKey,userId]);

  // Keep selected exercise valid when switching split or deleting
  useEffect(() => {
    if (!activeSplit) {
      setSelectedExerciseId('');
      return;
    }
    if (!activeSplit.exercises.some((ex) => ex.id === selectedExerciseId)) {
      setSelectedExerciseId(activeSplit.exercises[0]?.id ?? '');
    }
  }, [activeSplit, selectedExerciseId]);

  // Escape key closes mobile sheet / modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDetailOpen(false);
        setImportOpen(false);
        setShareOpen(false);
        setExportPdfOpen(false);
        setAddExerciseOpen(false);
        setGlossaryOpen(false);
        setDiaryOpen(false);
        setEditingExerciseId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Use a wall-clock deadline: a phone screen locked for 2 minutes must not leave
  // a 60-second rest timer erroneously counting down after wake.
  useEffect(() => {
    if (!restTimer?.isRunning || !restTimer.deadlineMs) return;
    const tick = () => setRestTimer(curr => {
      if (!curr?.isRunning || !curr.deadlineMs) return curr;
      const remaining = secondsRemaining(curr.deadlineMs,Date.now());
      if (remaining === curr.remaining) return curr;
      return {...curr,remaining,isRunning:remaining>0,deadlineMs:remaining>0?curr.deadlineMs:undefined};
    });
    tick();
    const timer = window.setInterval(tick,500);
    document.addEventListener('visibilitychange',tick);
    return () => {window.clearInterval(timer);document.removeEventListener('visibilitychange',tick);};
  }, [restTimer?.isRunning,restTimer?.deadlineMs]);

  // Gentle chime and haptic when rest hits zero
  useEffect(() => {
    const currRemaining = restTimer?.remaining ?? 0;
    if (prevRemainingRef.current > 0 && currRemaining === 0 && restTimer) {
      if (chimeEnabled) playTimerTone('rest_end');
      triggerHaptic('done');
    }
    prevRemainingRef.current = currRemaining;
  }, [restTimer?.remaining, chimeEnabled]);

  const selectedExercise = useMemo(() => {
    if (!activeSplit) return null;
    return (
      activeSplit.exercises.find((e) => e.id === selectedExerciseId) ??
      activeSplit.exercises[0] ??
      null
    );
  }, [activeSplit, selectedExerciseId]);

  const splitSummary = useMemo(() => {
    if (!activeSplit) {
      return {
        completedSets: 0,
        totalSets: 0,
        completedExercises: 0,
        totalExercises: 0,
        percent: 0,
      };
    }
    return calculateSplitProgress(activeSplit, progressMap);
  }, [activeSplit, progressMap]);

  const groupedFlowNext = useMemo(() => {
    if (!activeSplit || !activeSplit.exercises.some((ex) => Boolean(getPrescription(ex).group?.trim()))) return null;
    const steps = compileWorkoutFlow(activeSplit);
    const nextIdx = nextPendingStep(steps, progressMap);
    const step = steps[nextIdx];
    return step && step.kind === 'work' ? (step as FlowWork) : null;
  }, [activeSplit, progressMap]);

  const startRest = useCallback((seconds: number, exerciseName: string) => {
    if(!Number.isFinite(seconds)||seconds<=0)return;
    unlockAudio();
    const safeSeconds = Math.max(1, Math.floor(seconds));
    window.dispatchEvent(new Event('tf-rest-start'));
    setRestTimer({
      remaining: safeSeconds,
      total: safeSeconds,
      isRunning: true,
      exerciseName,
      deadlineMs: Date.now()+safeSeconds*1000,
    });
  }, []);

  const handleToggleSet = useCallback(
    (exercise: WorkoutExercise, setIndex: number) => {
      if (!activeSplit) return;
      unlockAudio();
      const { nextProgress, completedNow } = toggleSetCompletion(progressMap, exercise, setIndex);
      if (isSharedView) {
        dispatchTracking({ type: 'SET_PROGRESS_MAP', progressMap: nextProgress });
      } else {
        dispatchTracking({ type: 'TOGGLE_SET', plan: ownPlan, split: activeSplit, exercise, setIndex });
      }
      if (completedNow) {
        triggerHaptic('tap');
        const p = getPrescription(exercise);
        const seconds = restForGroupedSet(activeSplit, exercise, setIndex, nextProgress);
        if (seconds > 0 && !p.canTimer) startRest(seconds, exercise.name);
      }
    },
    [startRest, activeSplit, isSharedView, ownPlan, progressMap]
  );

  const handleSetChange = useCallback(
    (exercise: WorkoutExercise, index: number, patch: Partial<SetEntry>) => {
      if (!activeSplit) return;
      if (isSharedView) {
        dispatchTracking({ type: 'SET_PROGRESS_MAP', progressMap: updateSetProgress(progressMap, exercise, index, patch) });
      } else {
        dispatchTracking({ type: 'UPDATE_SET', plan: ownPlan, split: activeSplit, exercise, index, patch });
      }
    },
    [activeSplit, isSharedView, ownPlan, progressMap]
  );

  const previousSplitPatches = useMemo(() => {
    if (isSharedView || !activeSplit) return [];
    const patches: Array<{ exercise: WorkoutExercise; index: number; patch: Partial<SetEntry> }> = [];
    for (const exercise of activeSplit.exercises) {
      const previous = lastExerciseSet(exercise);
      if (!previous) continue;
      const entries = getSetEntries(getExerciseProgress(progressMap, exercise), exercise);
      entries.forEach((entry, index) => {
        if (entry.completed) return;
        let patch: Partial<SetEntry> = {};
        for (const f of resolveFields(exercise, index).filter((field) =>
          ['loadKg', 'assistanceKg', 'band', 'resistanceLevel', 'durationSeconds'].includes(field.id)
        )) {
          const prior = previousFieldValue(previous, index, f);
          if (prior && !readField(entry, f)) {
            patch = { ...patch, ...fieldPatch({ ...entry, ...patch }, f, prior) };
          }
        }
        if (Object.keys(patch).length > 0) patches.push({ exercise, index, patch });
      });
    }
    return patches;
  }, [isSharedView, activeSplit, lastExerciseSet, progressMap]);

  const handleApplyPreviousSplitLoads = useCallback(() => {
    if (!activeSplit || isSharedView || previousSplitPatches.length === 0) return;
    for (const item of previousSplitPatches) {
      dispatchTracking({ type: 'UPDATE_SET', plan: ownPlan, split: activeSplit, exercise: item.exercise, index: item.index, patch: item.patch });
    }
  }, [activeSplit, isSharedView, previousSplitPatches, ownPlan]);

  const handleStartNewSession = useCallback(() => {
    if (!activeSplit || isSharedView) return;
    dispatchTracking({ type: 'START_NEW_SESSION', plan: ownPlan, split: activeSplit });
    setDismissedStaleKey(null);
    setRestTimer(null);
  }, [activeSplit, isSharedView, ownPlan]);

  const handleSelectExercise = useCallback((exerciseId: string) => {
    setSelectedExerciseId(exerciseId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileDetailOpen(true);
    }
  }, []);

  const handleApplyImportedPlan = useCallback((newPlan:WorkoutPlan,source:'import'|'guided'|'archive'='import'):boolean=>{
    const meaningful=shouldArchiveOnSwitch(diaryDocument);
    if(meaningful && archivedPlans.length>=500){
      window.alert('Limite de fichas arquivadas alcançado. Revise e exporte cópias antigas antes de trocar.');
      return false;
    }
    if(meaningful){
      const action=source==='guided'?'Começar a nova ficha guiada?':source==='archive'?'Reutilizar esta ficha anterior?':'Substituir a ficha atual?';
      if(!window.confirm(action+' Sua ficha atual será arquivada. Treinos realizados, cargas, medidas e fotos continuarão no histórico.'))return false;
      setArchivedPlans(prev=>[archiveCycle(diaryDocument,ownPlan,()=>`archive-${crypto.randomUUID()}`),...prev]);
    }
    // This reducer snapshots any active/partial completed sets before clearing the new cycle.
    dispatchTracking({type:'START_FRESH_PLAN',oldPlan:ownPlan});
    setOwnPlan(newPlan);
    setActiveSplitId(newPlan.splits[0]?.id??'');
    setSelectedExerciseId(newPlan.splits[0]?.exercises[0]?.id??'');
    setDismissedStaleKey(null);
    setRestTimer(null);
    window.scrollTo({top:0});
    setOnboardingOpen(false);
    try{window.localStorage.setItem(onboardingKey,'1')}catch{}
    return true;
  },[ownPlan,onboardingKey,diaryDocument,archivedPlans.length]);

  const handleRestoreArchived=useCallback((id:string)=>{
    const archived=archivedPlans.find(a=>a.id===id);
    if(!archived)return false;
    // A different plan/exercise identity prevents old sessions from being counted
    // as brand-new sessions while leaving exact-template load comparisons available.
    const fresh=cloneForStudent(archived.plan);
    const accepted=handleApplyImportedPlan({...fresh,planTitle:archived.plan.planTitle,cycle:'Retomada de ficha anterior'},'archive');
    if(accepted)setDiaryOpen(false);
    return accepted;
  },[archivedPlans,handleApplyImportedPlan]);

  const handleDeleteArchived=useCallback((id:string)=>{
    if(!archivedPlans.some(a=>a.id===id))return;
    // Tombstones are part of DiaryDocument and are merged across devices.
    const next=removeArchiveFromDiary(diaryDocument,id);
    setDeletedArchiveIds(next.deletedArchiveIds??[]);
    setArchivedPlans(next.archivedPlans);
  },[archivedPlans,diaryDocument]);

  const closeOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    try { window.localStorage.setItem(onboardingKey, '1'); } catch {}
  }, [onboardingKey]);

  const startEmptyPlan = useCallback(() => {
    const meaningful=shouldArchiveOnSwitch(diaryDocument);
    if(meaningful&&archivedPlans.length>=500){window.alert('Limite de fichas arquivadas. Revise as anteriores antes de criar outra.');return false;}
    if(meaningful&&!window.confirm('Criar uma ficha manual em branco? A ficha atual irá para o histórico, sem apagar treinos, medidas ou fotos.'))return false;
    if(meaningful)setArchivedPlans(prev=>[archiveCycle(diaryDocument,ownPlan,()=>`archive-${crypto.randomUUID()}`),...prev]);
    dispatchTracking({ type:'START_FRESH_PLAN',oldPlan:ownPlan });
    const splitId=`split-${crypto.randomUUID()}`;
    setOwnPlan({id:`plan-${crypto.randomUUID()}`,studentName:'Minha ficha',planTitle:'Ficha personalizada',goal:'',cycle:'',source:'custom',updatedAt:new Date().toISOString(),splits:[{id:splitId,code:'Treino A',title:'Treino personalizado',focus:'',exercises:[]}]});
    setActiveSplitId(splitId);
    setSelectedExerciseId('');
    setDismissedStaleKey(null);
    closeOnboarding();
    return true;
  },[diaryDocument,ownPlan,closeOnboarding,archivedPlans.length]);

  const addSplit = useCallback(() => {
    if (isSharedView) return;
    const name=window.prompt('Nome da nova divisão (por exemplo: Treino F, Full body, Pernas):',nextSplitCode(ownPlan.splits))?.trim();
    if(!name) return;
    const id=`split-${crypto.randomUUID()}`;
    setOwnPlan(prev=>({...prev,source:'custom',updatedAt:new Date().toISOString(),splits:[...prev.splits,{id,code:name.slice(0,22),title:name.slice(0,60),focus:'',exercises:[]}]}));
    setActiveSplitId(id);setSelectedExerciseId('');
  },[isSharedView,ownPlan.splits]);

  const removeSplit = useCallback(() => {
    if (!activeSplit || ownPlan.splits.length <= 1 || isSharedView) return;
    if (!window.confirm(`Excluir ${activeSplit.code}? A versão anterior da ficha ficará arquivada.`)) return;
    dispatchTracking({ type: 'REMOVE_SPLIT_TRACKING', oldPlan: ownPlan, split: activeSplit });
    const next = ownPlan.splits.filter(s => s.id !== activeSplit.id);
    setOwnPlan(prev => ({ ...prev, source: 'custom', updatedAt: new Date().toISOString(), splits: next }));
    setActiveSplitId(next[0]?.id ?? '');
    setSelectedExerciseId(next[0]?.exercises[0]?.id ?? '');
  }, [activeSplit, ownPlan, isSharedView]);

  const handleAddExerciseToActiveSplit = useCallback(
    (newExercise: WorkoutExercise) => {
      if (!activeSplit || isSharedView) return;
      setOwnPlan((prev) => ({
        ...prev,
        source: 'custom', updatedAt: localDate(),
        splits: prev.splits.map((s) =>
          s.id === activeSplit.id
            ? { ...s, exercises: [...s.exercises, newExercise] }
            : s
        ),
      }));
      setSelectedExerciseId(newExercise.id);
    },
    [activeSplit, isSharedView]
  );

  const handleEditExercise = useCallback((updated: WorkoutExercise) => {
    if (!activeSplit || isSharedView) return;
    const previous = activeSplit.exercises.find(ex => ex.id === updated.id);
    const identityChanged = Boolean(
      previous && (previous.templateId !== updated.templateId || previous.equipment !== updated.equipment || previous.name !== updated.name)
    );
    const prevProg = previous ? getExerciseProgress(progressMap, previous) : null;
    const previousHadMarks = Boolean(
      prevProg && (prevProg.completedSets.some(Boolean) || prevProg.setEntries?.some(hasCompletedStage))
    );
    if (identityChanged && previousHadMarks) {
      if (!window.confirm('Trocar este exercício reiniciará as marcações apenas deste card (as sessões já registradas seguem salvas no histórico). Continuar?')) return;
    }
    const detachFirst = Boolean(
      splitSessionContext?.activeSession &&
      (splitSessionContext.isComplete || splitSessionContext.isStalePreviousSession || (identityChanged && previousHadMarks))
    );
    if (detachFirst) {
      dispatchTracking({ type: 'DETACH_SPLIT_SESSION', splitId: activeSplit.id });
    }
    const nextPlan: WorkoutPlan = {
      ...ownPlan,
      source: 'custom',
      updatedAt: localDate(),
      splits: ownPlan.splits.map(s =>
        s.id === activeSplit.id
          ? { ...s, exercises: s.exercises.map(ex => ex.id === updated.id ? updated : ex) }
          : s
      ),
    };
    const updatedSplit = nextPlan.splits.find(s => s.id === activeSplit.id)!;
    const sameTemplate = (previous?.templateId ?? null) === (updated.templateId ?? null);
    setOwnPlan(nextPlan);
    if (identityChanged && (!sameTemplate || previousHadMarks)) {
      dispatchTracking({ type: 'CLEAR_EXERCISE_PROGRESS', plan: nextPlan, split: updatedSplit, exerciseId: updated.id });
    } else if (!detachFirst) {
      dispatchTracking({ type: 'SYNC_SPLIT', plan: nextPlan, split: updatedSplit });
    }
    setEditingExerciseId(null);
  }, [activeSplit, isSharedView, ownPlan, progressMap, splitSessionContext]);

  const handleMoveExercise = useCallback((id: string, delta: -1 | 1) => {
    if (!activeSplit || isSharedView) return;
    setOwnPlan(prev => ({...prev,source:'custom',updatedAt:localDate(),splits:prev.splits.map(s => {
      if (s.id !== activeSplit.id) return s;
      const arr=[...s.exercises]; const i=arr.findIndex(ex=>ex.id===id); const next=i+delta;
      if (i<0 || next<0 || next>=arr.length) return s;
      [arr[i],arr[next]]=[arr[next],arr[i]];
      return {...s,exercises:arr};
    })}));
  }, [activeSplit,isSharedView]);

  const handleRemoveExercise = useCallback((exerciseId: string) => {
    if (!activeSplit || isSharedView) return;
    if (!window.confirm('Remover este exercício da ficha? As sessões já registradas no histórico continuam salvas.')) return;
    const nextPlan: WorkoutPlan = {
      ...ownPlan,
      source: 'custom',
      updatedAt: localDate(),
      splits: ownPlan.splits.map(s =>
        s.id === activeSplit.id ? { ...s, exercises: s.exercises.filter(ex => ex.id !== exerciseId) } : s
      ),
    };
    setOwnPlan(nextPlan);
    dispatchTracking({ type: 'REMOVE_EXERCISE', oldPlan: ownPlan, newPlan: nextPlan, splitId: activeSplit.id, exerciseId });
    setMobileDetailOpen(false);
  }, [activeSplit, isSharedView, ownPlan]);

  const handleEditSplit = useCallback(() => {
    if (!activeSplit || isSharedView) return;
    const code = window.prompt('Nome da aba (ex.: Treino F):',activeSplit.code);
    if (code === null || !code.trim()) return;
    const title = window.prompt('Título do treino:',activeSplit.title);
    if (title === null || !title.trim()) return;
    const focus=window.prompt('Foco do treino:',activeSplit.focus);
    if (focus === null) return;
    setOwnPlan(prev => ({...prev,source:'custom',updatedAt:localDate(),splits:prev.splits.map(s=>
      s.id===activeSplit.id ? {...s,code:code.trim().slice(0,40),title:title.trim().slice(0,60),focus:focus.trim().slice(0,200)} : s
    )}));
  }, [activeSplit,isSharedView]);

  const handleAddMeasurement = useCallback((entry:BodyMeasurement) => { setMeasurements(prev=>[entry,...prev]); },[]);
  const handleRestoreBackup = useCallback((doc:DiaryDocument) => {
    setArchivedPlans(doc.archivedPlans); // Restore the full diary snapshot.
    setDeletedArchiveIds(doc.deletedArchiveIds??[]);
    setOwnPlan(doc.plan);
    dispatchTracking({
      type: 'HYDRATE',
      state: {
        progressMap: doc.progress,
        sessions: doc.sessions,
        sessionDates: doc.sessionDates,
        activeSessionIds: doc.activeSessionIds ?? {},
      },
    });
    setMeasurements(doc.measurements);
    setActiveSplitId(doc.activeSplitId);
  },[]);

  const handleExitSharedPreview = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
      setSharedSession(null);
      dispatchTracking({ type: 'HYDRATE', state: ownTrackingRef.current });
      setActiveSplitId(ownPlan.splits[0]?.id ?? '');
      setSelectedExerciseId(ownPlan.splits[0]?.exercises[0]?.id ?? '');
      setRestTimer(null);
      window.scrollTo({ top: 0 });
    }
  }, [ownPlan]);

  const dismissNotice = () => {
    setNoticeDismissed(true);
    try {
      window.localStorage.setItem(userStorageKey(userId, STORAGE_KEYS.noticeDismissed), '1');
    } catch {
      // ignore
    }
  };

  // Render no private/sample workout while the first cloud snapshot is unresolved.
  if (cloud.status==='verificando') return <main role="status" aria-live="polite" className="min-h-dvh grid place-items-center bg-white dark:bg-[#0A0A0A] text-sm text-neutral-600 dark:text-neutral-300">Preparando seu Meu Treino?</main>;

  return (
    <div className="min-h-dvh flex flex-col bg-white dark:bg-[#0A0A0A] text-[#171717] dark:text-[#FAFAFA]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#0A0A0A]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Brand and theme live together in the header, never among workout actions. */}
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href="#treino"
              className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap" aria-label="Meu Treino — início"
            >
              <img src="/brand.svg" width="30" height="30" alt="" className="shrink-0"/><span className="hidden sm:inline">Meu Treino</span>
            </a>
            <button
              type="button"
              onClick={() => setThemeMode(darkMode ? 'light' : 'dark')}
              aria-label={darkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={darkMode ? 'Modo claro' : 'Modo escuro'}
              className="h-10 w-10 flex items-center justify-center rounded-xl text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Workout Split Links (Desktop) */}
          <nav
            aria-label="Divisões do treino"
            className="hidden md:flex min-w-0 items-center gap-4 lg:gap-6 overflow-x-auto no-scrollbar"
          >
            {plan.splits.map((split) => {
              const isActive = split.id === activeSplit?.id;
              return (
                <button
                  key={split.id}
                  type="button"
                  onClick={() => setActiveSplitId(split.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100 ${
                    isActive
                      ? 'text-neutral-900 dark:text-neutral-100'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  {split.code}
                  {isActive && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-neutral-900 dark:bg-white"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
            {!isSharedView && <button type="button" title={`Criar ${nextSplitCode(plan.splits)}`} aria-label={`Criar ${nextSplitCode(plan.splits)}`} onClick={addSplit} className="inline-flex min-h-10 min-w-10 justify-center items-center rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"><FolderPlus size={16}/></button>}
          </nav>

          {/* Zone 3: Primary Action (hidden in Shared Guest View) */}
          {!isSharedView ? (
            <div className="flex gap-2 items-center shrink-0">
              <PwaStatusBadge/>
              <button type="button" onClick={() => setTrainerOpen(true)} title="Fichas dos meus alunos" aria-label="Espaço do personal" className="min-h-10 min-w-10 justify-center px-2 lg:px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center gap-1.5 text-xs"><UsersRound size={16}/> <span className="hidden lg:inline">Personal</span></button>
              <button type="button" onClick={() => setDiaryOpen(true)} title={`Área pessoal Eu (${userEmail || "sua conta"}): ${cloud.status}`} aria-label="Abrir área pessoal Eu" className="h-10 min-w-10 justify-center px-2 lg:px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 inline-flex gap-1.5 items-center text-xs font-medium">
                <UserRound className="w-4 h-4" />
                <span className="hidden sm:inline">Eu</span>
                {cloud.status === 'pendente' && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />}
              </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)} aria-label="Importar ficha" title="Importar ficha"
              className="min-h-[40px] min-w-10 justify-center px-2 sm:px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Importar ficha</span>
            </button>
            </div>
          ) : isSharedPreview ? (
            <button
              type="button"
              onClick={handleExitSharedPreview}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#171717] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Sair da prévia</span>
            </button>
          ) : (
            <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
              Ficha compartilhada
            </span>
          )}
        </div>
      </header>

      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-2"><InstallSuggestion/></div>

      {/* Mobile Horizontal Split Tabs (scrolls naturally, keeps sticky height compact) */}
      <div className="md:hidden border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A]">
        <nav
          aria-label="Selecionar treino"
          className="px-4 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {plan.splits.map((split) => {
            const isActive = split.id === activeSplit?.id;
            return (
              <button
                key={split.id}
                type="button"
                onClick={() => setActiveSplitId(split.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                    : 'bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                {split.code}
              </button>
            );
          })}
          {!isSharedView && <button type="button" onClick={addSplit} className="min-h-11 px-3 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-sm shrink-0">+ {nextSplitCode(plan.splits)}</button>}
        </nav>
      </div>

      {/* Main Content */}
      <main
        id="treino"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24"
      >
        {!isSharedView && onboardingOpen && plan.source==='template' && !hasUserData(diaryDocument) && (
          <div role="dialog" aria-modal="true" aria-label="Comece sua ficha de treino" className="fixed inset-0 z-40 bg-white dark:bg-[#0A0A0A] flex items-center justify-center px-4 py-10 overflow-auto">
            <section className="max-w-xl w-full rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] p-6 sm:p-10">
              <span className="text-xs tracking-wide font-semibold text-neutral-500 dark:text-neutral-400">COMEÇAR</span>
              <h1 className="text-2xl sm:text-3xl font-bold mt-3 tracking-tight">Vamos montar seu treino?</h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">Importe a ficha que já recebeu ou crie uma nova. Você pode alterá-la depois sem perder o histórico.</p>
              <div className="grid gap-3 mt-7 sm:grid-cols-2">
                <button type="button" onClick={()=>setImportOpen(true)} className="rounded-2xl min-h-32 p-5 bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-left hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors">
                  <Upload className="h-6 w-6 mb-4"/>
                  <span className="block text-base font-bold">Importar ficha</span>
                  <span className="block text-xs opacity-90 mt-1">Arquivo PDF ou texto do seu personal</span>
                </button>
                <button type="button" onClick={()=>setGuidedOpen(true)} className="rounded-2xl min-h-32 p-5 text-left bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-neutral-900 dark:hover:border-neutral-300 transition-colors">
                  <Plus className="h-6 w-6 mb-4 text-neutral-900 dark:text-neutral-100"/>
                  <span className="block text-base font-bold">Criar minha ficha</span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400 mt-1">Criar com ajuda, modelo ou manualmente</span>
                </button>
              </div>
              <button type="button" onClick={()=>setTrainerOpen(true)} className="text-xs text-neutral-900 dark:text-neutral-100 font-semibold mt-6 underline underline-offset-2">Sou personal · gerenciar alunos e enviar fichas</button>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-3">Você pode alterar exercícios ou importar uma nova ficha mais tarde. Importações de PDF com texto selecionável funcionam melhor.</p>
            </section>
          </div>
        )}
        {storageError && <button type="button" onClick={() => setDiaryOpen(true)} className="w-full mb-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900 px-4 py-3 text-sm text-red-800 dark:text-red-300 text-left">O dispositivo não conseguiu salvar os dados locais. Abra Eu → Backup e sincronização e exporte uma cópia agora.</button>}
        {!isSharedView && cloud.status === 'conflito' && (
          <div role="alert" className="mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
              Existem versões diferentes entre este aparelho e a nuvem. Seus pesos locais continuam guardados, mas a sincronização está pausada até escolher.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => cloud.resolveConflict('mesclar')} className="min-h-10 px-3 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90">
                Mesclar e manter tudo
              </button>
              <button type="button" onClick={() => setDiaryOpen(true)} className="min-h-10 px-3 rounded-xl border border-amber-400 dark:border-amber-700 text-xs font-medium text-amber-950 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40">
                Abrir opções
              </button>
            </div>
          </div>
        )}
        {!isSharedView && cloud.status === 'erro' && (
          <div role="alert" className="mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
              Não foi possível confirmar a última gravação na nuvem{cloud.message ? ` (${cloud.message})` : ''}. Suas cargas continuam salvas neste aparelho.
            </p>
            <button type="button" onClick={() => cloud.syncNow()} className="min-h-10 px-3 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:opacity-90 shrink-0">
              Tentar sincronizar agora
            </button>
          </div>
        )}
        {!isSharedView && cloud.status === 'offline' && cloud.hasPendingChanges && (
          <div role="status" className="mb-4 rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-4 py-2.5 text-xs text-neutral-700 dark:text-neutral-300">
            Sem internet no momento: seus pesos e séries estão salvos neste aparelho e serão sincronizados automaticamente ao reconectar.
          </div>
        )}
        {/* Quiet Contextual Notice when on default template */}
        {!isSharedView && plan.source === 'template' && !noticeDismissed && (
          <div className="mb-6 rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Exibindo ficha modelo pronta para uso. Para carregar sua ficha exata do personal,{' '}
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="font-medium text-neutral-900 dark:text-white underline underline-offset-2 hover:opacity-80"
              >
                envie o arquivo PDF ou cole o texto aqui
              </button>
              .
            </p>
            <button
              type="button"
              onClick={dismissNotice}
              aria-label="Dispensar aviso"
              className="min-h-[40px] min-w-[40px] -mr-1.5 flex items-center justify-center rounded-xl text-neutral-400 hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeSplit ? (
          <div className="lg:grid lg:grid-cols-12 lg:gap-8 items-start">
            {/* Left Column: Workout Overview & Minimalist Exercise Checklist */}
            <section
              aria-labelledby="active-split-heading"
              className="lg:col-span-7 space-y-5"
            >
              {/* Split Title, Progress & Minimal Utility Row */}
              <div className="space-y-4">
                <div className="flex flex-col gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {plan.studentName}
                      {plan.goal ? ` · ${plan.goal}` : ''}
                      {plan.cycle ? ` · ${plan.cycle}` : ''}
                    </p>
                    <h1
                      id="active-split-heading"
                      className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100"
                    >
                      {activeSplit.code} — {activeSplit.title}
                    </h1>
                    {activeSplit.focus && activeSplit.focus !== activeSplit.title && (
                      <p className="mt-0.5 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                        {activeSplit.focus}
                      </p>
                    )}
                  </div>

                  {/* Contextual Split Actions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {isSharedView ? (
                      <button
                        type="button"
                        onClick={() => setGlossaryOpen(true)}
                        aria-label="Abrir guia de siglas e métodos da ficha"
                        className="min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Guia</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setAddExerciseOpen(true)}
                          className="min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Exercício</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setExportPdfOpen(true)}
                          aria-label="Baixar ficha em PDF"
                          className="min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>Baixar ficha em PDF</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShareOpen(true)}
                          aria-label="Compartilhar esta ficha"
                          className="min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Compartilhar</span>
                        </button>

                        <details className="relative group">
                          <summary className="list-none cursor-pointer min-h-[40px] px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171717] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Mais opções da divisão">
                            <MoreHorizontal className="w-4 h-4" /> <span>Mais</span>
                          </summary>
                          <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1 min-w-[220px] z-40 rounded-xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-700 p-1.5 shadow-xl space-y-1">
                            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); setGlossaryOpen(true); }} className="w-full min-h-10 px-3 rounded-lg text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex gap-2 items-center"><BookOpen size={14}/> Guia de siglas e métodos</button>
                            <button type="button" onClick={(event)=>{event.currentTarget.closest('details')?.removeAttribute('open');setGuidedOpen(true)}} className="w-full min-h-10 px-3 rounded-lg text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex gap-2 items-center"><Plus size={14}/> Criar nova ficha</button>
                            <button type="button" disabled={offlineMedia.status.state==='loading'} onClick={()=>offlineMedia.prepare()} className="w-full min-h-10 px-3 rounded-lg text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex gap-2 items-center"><FileDown size={14}/> {offlineMedia.status.state==='loading'?`Salvando mídias ${offlineMedia.status.done}/${offlineMedia.status.total}`:offlineMedia.status.state==='ready'?(offlineMedia.status.total?'Mídias disponíveis salvas offline':'Nenhuma mídia para salvar'):offlineMedia.status.state==='partial'?'Preparar novamente ('+offlineMedia.status.done+'/'+offlineMedia.status.total+')':offlineMedia.status.state==='offline'?'Sem internet ('+offlineMedia.status.done+'/'+offlineMedia.status.total+')':offlineMedia.status.state==='unsupported'?'Cache offline indisponível':'Preparar demonstrações offline'}</button>
                            <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); handleEditSplit(); }} className="w-full min-h-10 px-3 rounded-lg text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex gap-2 items-center"><Pencil size={14}/> Renomear / mudar foco</button>
                            {splitSessionContext?.hasMarks && <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); handleStartNewSession(); }} className="w-full min-h-10 px-3 rounded-lg text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex gap-2 items-center"><CheckCircle2 size={14}/> Iniciar nova sessão</button>}
                            {ownPlan.splits.length > 1 && <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); removeSplit(); }} className="w-full min-h-10 px-3 rounded-lg text-left text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30">Excluir esta divisão</button>}
                          </div>
                        </details>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress Meter */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span>
                        {splitSummary.completedExercises} de{' '}
                        {splitSummary.totalExercises} exercícios concluídos
                      </span>
                      {splitSummary.totalSets > 0 && splitSummary.percent === 100 && (
                        <span
                          role="status"
                          className="inline-flex items-center gap-1 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Treino concluído
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-neutral-700 dark:text-neutral-300">
                        {splitSummary.completedSets}/{splitSummary.totalSets} séries ·{' '}
                        {splitSummary.percent}%
                      </span>
                      {!isSharedView && previousSplitPatches.length > 0 && (
                        <button
                          type="button"
                          onClick={handleApplyPreviousSplitLoads}
                          className="text-xs font-medium text-neutral-900 dark:text-neutral-100 underline underline-offset-2 hover:opacity-75"
                        >
                          Repetir últimas cargas
                        </button>
                      )}
                      {!isSharedView && splitSummary.totalSets > 0 && splitSummary.percent === 100 && (
                        <button
                          type="button"
                          onClick={handleStartNewSession}
                          className="text-xs font-medium text-neutral-900 dark:text-neutral-100 underline underline-offset-2 hover:opacity-75"
                        >
                          Nova sessão
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={splitSummary.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Progresso do treino atual"
                  >
                    <div
                      className="h-full rounded-full bg-neutral-900 dark:bg-white transition-[width] duration-200 motion-reduce:transition-none"
                      style={{ width: `${splitSummary.percent}%` }}
                    />
                  </div>
                </div>
              </div>

              {!isSharedView
                && splitSessionContext?.isStalePreviousSession
                && splitSessionContext.sessionDate
                && dismissedStaleKey !== `${activeSplit.id}:${splitSessionContext.sessionDate}` && (
                <div className="rounded-xl bg-neutral-50 dark:bg-[#171717] border border-neutral-300 dark:border-neutral-700 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-neutral-700 dark:text-neutral-300">
                    Sessão de {splitSessionContext.sessionDate.split('-').reverse().join('/')} já registrada no histórico.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDismissedStaleKey(`${activeSplit.id}:${splitSessionContext.sessionDate}`)}
                      className="min-h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      Continuar sessão
                    </button>
                    <button
                      type="button"
                      onClick={handleStartNewSession}
                      className="min-h-9 px-3 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200"
                    >
                      Iniciar nova sessão
                    </button>
                  </div>
                </div>
              )}

              {/* Exercise Checklist */}
              {groupedFlowNext && (
                <div className="rounded-2xl border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#171717] px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      Fluxo alternado{groupedFlowNext.group ? ` · Grupo ${groupedFlowNext.group}` : ''}
                    </p>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                      Próximo: {groupedFlowNext.exercise.name} · {groupedFlowNext.setIndex + 1}ª série
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectExercise(groupedFlowNext.exercise.id)}
                    className="min-h-9 px-3 rounded-xl border border-neutral-300 dark:border-[#353535] bg-white dark:bg-[#202020] text-xs font-semibold hover:bg-neutral-100 dark:hover:bg-[#2A2A2A] shrink-0"
                  >
                    Ir para exercício
                  </button>
                </div>
              )}
              {activeSplit.exercises.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800 py-12 px-6 text-center space-y-3">
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Nenhum exercício neste treino ainda.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddExerciseOpen(true)}
                    className="min-h-[44px] px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar exercício</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-6" data-testid="exercise-list">
                  {(() => {
                    const warmupList = activeSplit.exercises.filter(
                      (e) => e.phase === 'warmup'
                    );
                    const mainList = activeSplit.exercises.filter(
                      (e) => e.phase !== 'warmup'
                    );
                    const hasPhases = warmupList.length > 0 && mainList.length > 0;

                    if (!hasPhases) {
                      return (
                        <div className="space-y-3">
                          {activeSplit.exercises.map((exercise, index) => (
                            <ExerciseRow
                              key={exercise.id}
                              index={index}
                              exercise={exercise}
                              progress={getExerciseProgress(progressMap, exercise)}
                              isSelected={selectedExercise?.id === exercise.id}
                              onSelect={() => handleSelectExercise(exercise.id)}
                              onEdit={isSharedView ? undefined : () => setEditingExerciseId(exercise.id)}
                              onToggleSet={(setIdx) =>
                                handleToggleSet(exercise, setIdx)
                              }
                              onSetChange={(i, patch) => handleSetChange(exercise,i,patch)}
                              previous={lastExerciseSet(exercise)} advice={progressionAdvice(exercise)}
                            />
                          ))}
                        </div>
                      );
                    }

                    return (
                      <>
                        {/* Aquecimento Section */}
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                              Aquecimento
                            </h2>
                            <div
                              className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800"
                              aria-hidden="true"
                            />
                          </div>
                          {warmupList.map((exercise, idx) => (
                            <ExerciseRow
                              key={exercise.id}
                              index={idx}
                              exercise={exercise}
                              progress={getExerciseProgress(progressMap, exercise)}
                              isSelected={selectedExercise?.id === exercise.id}
                              onSelect={() => handleSelectExercise(exercise.id)}
                              onEdit={isSharedView ? undefined : () => setEditingExerciseId(exercise.id)}
                              onToggleSet={(setIdx) =>
                                handleToggleSet(exercise, setIdx)
                              }
                              onSetChange={(i, patch) => handleSetChange(exercise,i,patch)}
                              previous={lastExerciseSet(exercise)} advice={progressionAdvice(exercise)}
                            />
                          ))}
                        </div>

                        {/* Treino Principal Section */}
                        <div className="space-y-3">
                          <div className="flex items-center gap-3">
                            <h2 className="text-xs font-semibold text-neutral-900 dark:text-neutral-200">
                              Treino principal
                            </h2>
                            <div
                              className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800"
                              aria-hidden="true"
                            />
                          </div>
                          {mainList.map((exercise, idx) => (
                            <ExerciseRow
                              key={exercise.id}
                              index={warmupList.length + idx}
                              exercise={exercise}
                              progress={getExerciseProgress(progressMap, exercise)}
                              isSelected={selectedExercise?.id === exercise.id}
                              onSelect={() => handleSelectExercise(exercise.id)}
                              onEdit={isSharedView ? undefined : () => setEditingExerciseId(exercise.id)}
                              onToggleSet={(setIdx) =>
                                handleToggleSet(exercise, setIdx)
                              }
                              onSetChange={(i, patch) => handleSetChange(exercise,i,patch)}
                              previous={lastExerciseSet(exercise)} advice={progressionAdvice(exercise)}
                            />
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </section>

            {/* Right Column: Sticky Visual Execution Guide (Desktop) */}
            <aside
              key={selectedExercise?.id}
              aria-label="Demonstração visual do exercício selecionado"
              className="hidden lg:block lg:col-span-5 lg:sticky lg:self-start lg:top-[4.25rem] lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto no-scrollbar"
            >
              {selectedExercise ? (
                <ExerciseDetailPanel
                  exercise={selectedExercise}
                  progress={getExerciseProgress(progressMap, selectedExercise)}
                  selectedIndex={activeSplit.exercises.findIndex((e) => e.id === selectedExercise.id)}
                  totalExercises={activeSplit.exercises.length}
                  onStartRest={startRest}
                  onEdit={isSharedView ? undefined : () => setEditingExerciseId(selectedExercise.id)}
                  onMoveUp={isSharedView ? undefined : () => handleMoveExercise(selectedExercise.id, -1)}
                  onMoveDown={isSharedView ? undefined : () => handleMoveExercise(selectedExercise.id, 1)}
                  onRemove={
                    isSharedView
                      ? undefined
                      : () => handleRemoveExercise(selectedExercise.id)
                  }
                />
              ) : (
                <div className="rounded-2xl bg-white dark:bg-[#171717] border border-neutral-200 dark:border-neutral-800 p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                  Selecione um exercício para ver a demonstração e os músculos ativados.
                </div>
              )}
            </aside>
          </div>
        ) : null}
      </main>

      {/* Mobile Bottom Sheet for Visual Execution Guide */}
      {mobileDetailOpen && selectedExercise && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Execução de ${selectedExercise.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDetailOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white dark:bg-[#171717] border-t border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl">
            <ExerciseDetailPanel
              exercise={selectedExercise}
              progress={getExerciseProgress(progressMap, selectedExercise)}
              onStartRest={startRest}
              onEdit={isSharedView ? undefined : () => setEditingExerciseId(selectedExercise.id)}
              onMoveUp={isSharedView ? undefined : () => handleMoveExercise(selectedExercise.id, -1)}
              onMoveDown={isSharedView ? undefined : () => handleMoveExercise(selectedExercise.id, 1)}
              onRemove={
                isSharedView
                  ? undefined
                  : () => handleRemoveExercise(selectedExercise.id)
              }
              onCloseMobile={() => setMobileDetailOpen(false)}
              isSheet
            />
          </div>
        </div>
      )}

      {/* Floating Compact Rest Timer */}
      {restTimer && (
        <RestTimerBar
          remainingSeconds={restTimer.remaining}
          totalSeconds={restTimer.total}
          isRunning={restTimer.isRunning}
          exerciseName={restTimer.exerciseName}
          onTogglePause={() =>
            setRestTimer((curr) =>
              curr ? { ...curr, remaining: curr.isRunning && curr.deadlineMs ? secondsRemaining(curr.deadlineMs,Date.now()) : curr.remaining, isRunning: !curr.isRunning, deadlineMs: curr.isRunning ? undefined : Date.now()+curr.remaining*1000 } : null
            )
          }
          onAddSeconds={(delta) =>
            setRestTimer((curr) =>
              curr
                ? {
                    ...curr,
                    remaining: (curr.isRunning && curr.deadlineMs ? secondsRemaining(curr.deadlineMs,Date.now()) : curr.remaining) + delta,
                    total: Math.max(curr.total, (curr.isRunning && curr.deadlineMs ? secondsRemaining(curr.deadlineMs,Date.now()) : curr.remaining) + delta),
                    isRunning: true,
                    deadlineMs: Date.now() + ((curr.isRunning && curr.deadlineMs ? secondsRemaining(curr.deadlineMs,Date.now()) : curr.remaining) + delta) * 1000,
                  }
                : null
            )
          }
          onDismiss={() => setRestTimer(null)}
        />
      )}

      {/* Import Routine Modal (PDF or Text) — disabled in Shared Guest View */}
      {!isSharedView && (
        <ImportModal
          isOpen={importOpen}
          onClose={() => setImportOpen(false)}
          onApplyPlan={handleApplyImportedPlan}
          initialText={sharedImportText}
        />
      )}

      {/* Share Routine Modal */}
      {!isSharedView && (
        <ShareModal
          open={shareOpen}
          plan={ownPlan}
          ownerId={userId}
          cloudStatus={cloud.status}
          onClose={() => setShareOpen(false)}
        />
      )}

      {!isSharedView && (
        <ExportPdfModal
          open={exportPdfOpen}
          plan={pdfArchivePlan??ownPlan}
          userId={userId}
          activeSplitId={pdfArchivePlan?undefined:activeSplit?.id}
          onClose={() => {setExportPdfOpen(false);setPdfArchivePlan(null)}}
        />
      )}

      {/* Add Exercise Catalog Modal */}
      {!isSharedView && (
        <AddExerciseModal
          isOpen={addExerciseOpen}
          splitCode={activeSplit?.code ?? 'Treino'}
          onClose={() => setAddExerciseOpen(false)}
          onAdd={handleAddExerciseToActiveSplit}
        />
      )}

      {diaryOpen && !isSharedView && <DiaryModal
        diary={diaryDocument} cloud={cloud} userId={userId} onClose={() => setDiaryOpen(false)}
        onAddMeasurement={handleAddMeasurement}
        onDeleteMeasurement={(id) => setMeasurements(prev => prev.filter(item => item.id !== id))}
        onUpdateSession={(id, patch) => dispatchTracking({ type: 'UPDATE_SESSION', id, patch })}
        onDeleteSession={(id) => dispatchTracking({ type: 'DELETE_SESSION', id, plan: ownPlan })}
        onRestore={handleRestoreBackup}
        onExportPdf={() => {setPdfArchivePlan(null);setDiaryOpen(false);setExportPdfOpen(true)}}
        onSharePlan={() => { setDiaryOpen(false); setShareOpen(true); }}
        onImportPlan={() => { setDiaryOpen(false); setImportOpen(true); }}
        onCreatePlan={()=>{setDiaryOpen(false);setGuidedOpen(true)}}
        onRestoreArchived={handleRestoreArchived}
        onDeleteArchived={handleDeleteArchived}
        onExportArchivedPdf={id=>{const archive=archivedPlans.find(a=>a.id===id);if(!archive)return;setPdfArchivePlan(archive.plan);setDiaryOpen(false);setExportPdfOpen(true)}}

        onOpenGlossary={() => { setDiaryOpen(false); setGlossaryOpen(true); }}
        themeMode={themeMode}
        onThemeChange={setThemeMode}
        chimeEnabled={chimeEnabled}
        onChimeChange={setChimeEnabled}
        wakeLockEnabled={wakeLockEnabled}
        onWakeLockChange={setWakeLockEnabled}
      />}
      {!isSharedView && editingExerciseId && (() => {
        const item = ownPlan.splits.flatMap(split => split.exercises).find(ex => ex.id === editingExerciseId);
        return item ? <EditExerciseModal exercise={item} onSave={handleEditExercise} onClose={() => setEditingExerciseId(null)}/> : null;
      })()}
      {guidedOpen && !isSharedView && <Suspense fallback={<div role="status" className="fixed inset-0 z-[70] bg-white dark:bg-[#171717] grid place-items-center">Preparando criação de ficha...</div>}><GuidedCreation onClose={()=>setGuidedOpen(false)} onManual={()=>{if(startEmptyPlan())setGuidedOpen(false)}} onApply={plan=>handleApplyImportedPlan(plan,'guided')} previousDiary={shouldArchiveOnSwitch(diaryDocument)?diaryDocument:undefined}/></Suspense>}
      {trainerOpen && !isSharedView && <Suspense fallback={<div className="fixed inset-0 z-[65] bg-white dark:bg-[#0A0A0A] grid place-items-center">Carregando espaço do personal…</div>}><TrainerWorkspace userId={userId} onClose={()=>setTrainerOpen(false)} onUseInMyAccount={handleApplyImportedPlan}/></Suspense>}
      {/* Glossary / Personal Jargon Guide Modal */}
      <GlossaryModal
        isOpen={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        exercises={activeSplit?.exercises}
      />
    </div>
  );
}
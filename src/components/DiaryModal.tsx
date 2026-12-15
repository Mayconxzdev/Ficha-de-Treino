import { HistoricalMetricRows } from './HistoricalMetricRows';
import { hasCompletedStage } from '../utils/metricHistory';
import { ExerciseEvolution } from './ExerciseEvolution';
import { StoredLoadRecoveryPanel } from './StoredLoadRecoveryPanel';
import {ArchivedPlanLibrary} from './ArchivedPlanLibrary';
import {measurementTrends} from '../utils/measurementTrends';
import {summarizeTrainingCycle} from '../utils/planLifecycle';
import { AccountDeletionPanel } from './AccountDeletionPanel';
import { PrivateBackupPanel } from './PrivateBackupPanel';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Cloud,
  Download,
  FileDown,
  ImagePlus,
  LockKeyhole,
  LogOut,
  Monitor,
  Moon,
  Ruler,
  Share2,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { InstallApp } from '../pwa/InstallApp';
import {requestBrowserStoragePersistence,type PersistenceResult} from '../pwa/storagePersistence';
import type { CloudDiary } from '../hooks/useCloudDiary';
import { supabase } from '../cloud/supabase';
import { BODY_PHOTO_BUCKET, bodyPhotoPath, compressBodyPhoto, validateBodyPhoto } from '../utils/measurePhotos';
import type { BodyMeasurement, DiaryDocument, WorkoutSession } from '../types/diary';
import { TRAINING_METHODS } from '../utils/setTracking';
import {
  isRecoveredDraft,
  isSessionComplete,
  localDate,
  mergeDiaries,
  parseDiaryBackup,
  sortedMeasurements,
  summarizeSessions,
} from '../utils/diary';
import type { ThemeMode } from '../App';

interface Props {
  diary: DiaryDocument;
  cloud: CloudDiary;
  userId: string;
  onClose: () => void;
  onAddMeasurement: (entry: BodyMeasurement) => void;
  onDeleteMeasurement: (id: string) => void;
  onUpdateSession: (id: string, patch: Partial<Pick<WorkoutSession, 'date' | 'note' | 'exercises'>>) => void;
  onDeleteSession: (id: string) => void;
  onRestore: (doc: DiaryDocument) => void;
  onExportPdf?: () => void;
  onSharePlan?: () => void;
  onImportPlan?: () => void;
  onCreatePlan?: () => void;
  onRestoreArchived?: (id:string)=>boolean;
  onDeleteArchived?: (id:string)=>void;
  onExportArchivedPdf?: (id:string)=>void;
  onOpenGlossary?: () => void;
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  chimeEnabled: boolean;
  onChimeChange: (enabled: boolean) => void;
  wakeLockEnabled?: boolean;
  onWakeLockChange?: (enabled: boolean) => void;
}

type Section = 'menu' | 'evolucao' | 'medidas' | 'ficha' | 'backup' | 'instalar' | 'preferencias';

const SECTION_TITLES: Record<Exclude<Section, 'menu'>, { title: string; subtitle: string }> = {
  evolucao: { title: 'Minha evolução', subtitle: 'Cargas, resultados e histórico.' },
  medidas: { title: 'Medidas e fotos', subtitle: 'Acompanhamento corporal.' },
  ficha: { title: 'Minha ficha', subtitle: 'Visualizar, compartilhar e baixar PDF.' },
  backup: { title: 'Backup e sincronização', subtitle: 'Proteção dos seus registros.' },
  instalar: { title: 'Instalar aplicativo', subtitle: 'Usar o Meu Treino como app.' },
  preferencias: { title: 'Preferências', subtitle: 'Tema e configurações.' },
};

const FIELDS: { key: keyof BodyMeasurement; label: string; unit: string }[] = [
  { key: 'weightKg', label: 'Peso corporal', unit: 'kg' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'chestCm', label: 'Peitoral', unit: 'cm' },
  { key: 'hipsCm', label: 'Quadril', unit: 'cm' },
  { key: 'armCm', label: 'Braço', unit: 'cm' },
  { key: 'shoulderCm', label: 'Ombros', unit: 'cm' },
];

function downloadJson(doc: DiaryDocument) {
  const now = localDate();
  const data = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `meu-treino-backup-${now}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function MeasurementPhoto({ photoPath, date }: { photoPath: string; date: string }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    supabase?.storage
      .from(BODY_PHOTO_BUCKET)
      .createSignedUrl(photoPath, 300)
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) setError('Imagem indisponível.');
        else if (data?.signedUrl) setUrl(data.signedUrl);
      })
      .catch(() => {
        if (active) setError('Imagem indisponível.');
      });
    return () => {
      active = false;
    };
  }, [photoPath]);

  return url ? (
    <img
      loading="lazy"
      src={url}
      alt={`Fotografia de avaliação corporal em ${date}`}
      className="w-full rounded-xl aspect-[3/4] object-cover bg-neutral-100 dark:bg-neutral-900"
    />
  ) : (
    <div className="rounded-xl aspect-[3/4] bg-neutral-100 dark:bg-neutral-900 p-2 text-xs flex items-center justify-center text-center text-neutral-500 dark:text-neutral-400">
      {error || 'Carregando foto privada...'}
    </div>
  );
}

export function DiaryModal({
  diary,
  cloud,
  userId,
  onClose,
  onAddMeasurement,
  onDeleteMeasurement,
  onUpdateSession,
  onDeleteSession,
  onRestore,
  onExportPdf,
  onSharePlan,
  onImportPlan,
  onCreatePlan,
  onRestoreArchived,
  onDeleteArchived,
  onExportArchivedPdf,
  onOpenGlossary,
  themeMode,
  onThemeChange,
  chimeEnabled,
  onChimeChange,
  wakeLockEnabled = false,
  onWakeLockChange,
}: Props) {
  const [section, setSection] = useState<Section>('menu');
  const [storagePersistence,setStoragePersistence]=useState<PersistenceResult|'unknown'>('unknown');
  const [date, setDate] = useState(localDate());
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [savingMeasure, setSavingMeasure] = useState(false);
  const [compareLeft,setCompareLeft] = useState('');
  const [compareRight,setCompareRight] = useState('');
  const [compareLeftIndex,setCompareLeftIndex] = useState(0);
  const [compareRightIndex,setCompareRightIndex] = useState(0);

  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    bodyScrollRef.current?.scrollTo({ top: 0 });
  }, [section]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[aria-labelledby="pwa-install-title"]')) return;
      e.stopImmediatePropagation();
      if (section !== 'menu') {
        setSection('menu');
        setMessage('');
      } else {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [section]);

  const summary = useMemo(() => summarizeSessions(diary.sessions), [diary.sessions]);
  const entries = useMemo(
    () => [...diary.sessions].sort((a, b) => b.date.localeCompare(a.date) || b.finishedAt.localeCompare(a.finishedAt)),
    [diary.sessions]
  );
  const measures = useMemo(() => sortedMeasurements(diary.measurements), [diary.measurements]);
  const trends=useMemo(()=>measurementTrends(diary.measurements),[diary.measurements]);
  const latestWeight = measures.find((m) => m.weightKg !== undefined)?.weightKg;
  const firstWeight = [...measures].reverse().find((m) => m.weightKg !== undefined)?.weightKg;
  const weightChange = latestWeight !== undefined && firstWeight !== undefined ? latestWeight - firstWeight : null;
  const photoMeasurements = useMemo(()=>[...measures].filter(m=>Boolean(m.photoPaths?.length)).sort((a,b)=>a.date.localeCompare(b.date)),[measures]);
  const leftPhoto = photoMeasurements.find(m=>m.id===compareLeft)??photoMeasurements[0];
  const rightPhoto = photoMeasurements.find(m=>m.id===compareRight)??photoMeasurements[photoMeasurements.length-1];
  const cycle = summarizeTrainingCycle(diary,localDate());


  const fieldClass =
    'w-full min-h-[42px] rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] px-3 text-sm text-neutral-900 dark:text-neutral-100 focus:border-neutral-900 dark:focus:border-neutral-100 focus:outline-none';

  const saveMeasurement = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (savingMeasure) return;
    const numeric = Object.fromEntries(
      FIELDS.filter(({ key }) => fieldValues[key]?.trim()).map(({ key }) => [
        key,
        Number(fieldValues[key].replace(',', '.')),
      ])
    );
    if (Object.values(numeric).some((v) => !Number.isFinite(v) || v <= 0 || v > 1000)) {
      setMessage('Verifique os valores das medidas.');
      return;
    }
    if (!Object.keys(numeric).length && !notes.trim() && photoFiles.length === 0) {
      setMessage('Informe ao menos uma medida, uma observação ou uma foto.');
      return;
    }
    const id = `measure-${crypto.randomUUID()}`;
    const uploaded: string[] = [];
    setSavingMeasure(true);
    setMessage('');
    try {
      if (photoFiles.length && !supabase) {
        throw new Error('A nuvem precisa estar conectada para salvar fotografias.');
      }
      for (const photo of photoFiles) {
        const compressed = await compressBodyPhoto(photo);
        const path = bodyPhotoPath(userId, id, crypto.randomUUID());
        const { error } = await supabase!.storage.from(BODY_PHOTO_BUCKET).upload(path, compressed, {
          contentType: 'image/jpeg',
          upsert: false,
          cacheControl: '3600',
        });
        if (error) throw error;
        uploaded.push(path);
      }
      onAddMeasurement({
        id,
        date,
        ...numeric,
        notes: notes.trim(),
        ...(uploaded.length ? { photoPaths: uploaded } : {}),
      });
      setFieldValues({});
      setNotes('');
      setPhotoFiles([]);
      if (photoInputRef.current) photoInputRef.current.value = '';
      setMessage(
        `Avaliação salva em ${date.split('-').reverse().join('/')}${uploaded.length ? ` com ${uploaded.length} foto(s)` : ''}. O histórico anterior foi mantido.`
      );
    } catch (err) {
      if (uploaded.length && supabase) {
        await supabase.storage.from(BODY_PHOTO_BUCKET).remove(uploaded).catch(() => {});
      }
      setMessage(err instanceof Error ? `Erro ao salvar: ${err.message}` : 'Não foi possível salvar a avaliação.');
    } finally {
      setSavingMeasure(false);
    }
  };

  const deleteMeasurement = async (m: BodyMeasurement) => {
    if (!window.confirm(`Excluir a avaliação de ${m.date.split('-').reverse().join('/')} e suas fotos? Esta ação não pode ser desfeita.`)) {
      return;
    }
    if (m.photoPaths?.length && supabase) {
      const { error } = await supabase.storage.from(BODY_PHOTO_BUCKET).remove(m.photoPaths);
      if (error) {
        setMessage(`Não foi possível apagar as fotos. A medição não foi excluída: ${error.message}`);
        return;
      }
    }
    onDeleteMeasurement(m.id);
    setMessage('Avaliação removida. As outras datas foram preservadas.');
  };

  const restoreFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 15_000_000) throw new Error('Backup excede 15 MB.');
      const parsed = parseDiaryBackup(await file.text());
      const foreign = parsed.measurements.some((m) =>
        m.photoPaths !== undefined && (
          !Array.isArray(m.photoPaths) ||
          m.photoPaths.some((path) => typeof path !== 'string' || !path.startsWith(`${userId}/`) || path.includes('..') || path.includes('\\'))
        )
      );
      if (foreign) {
        setMessage('Este arquivo contém fotos de outra conta. Use o backup completo protegido por senha para restaurar as imagens.');
        return;
      }
      if (!window.confirm('Restaurar a ficha do backup e mesclar o histórico com os dados atuais? As sessões atuais não serão apagadas.')) {
        return;
      }
      onRestore(mergeDiaries(parsed, diary));
      setMessage('Backup restaurado e histórico mesclado.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Não foi possível restaurar o arquivo.');
    }
  };

  const handleLogout = () => {
    const msg =
      cloud.hasPendingChanges || cloud.status === 'pendente'
        ? 'Há alterações ainda aguardando envio à nuvem. Deseja sair da conta mesmo assim? Seus registros locais continuam isolados apenas para esta conta neste aparelho.'
        : 'Sair da conta neste aparelho? Seu histórico e fichas permanecem guardados e isolados neste dispositivo.';
    if (window.confirm(msg)) void cloud.logout();
  };

  const syncStatusShort =
    cloud.status === 'pendente'
      ? 'Aguardando envio'
      : cloud.status === 'sincronizado'
        ? 'Salvo na nuvem'
        : cloud.status === 'offline'
          ? 'Sem conexão'
          : cloud.status === 'conflito'
            ? 'Conflito para resolver'
            : cloud.status;

  const menuItems: { id: Exclude<Section, 'menu'>; title: string; subtitle: string; icon: typeof Activity; badge?: string }[] = [
    { id: 'evolucao', title: 'Minha evolução', subtitle: 'Cargas, resultados e histórico.', icon: Activity },
    { id: 'medidas', title: 'Medidas e fotos', subtitle: 'Acompanhamento corporal.', icon: Ruler },
    { id: 'ficha', title: 'Minha ficha', subtitle: 'Visualizar e baixar PDF.', icon: ClipboardList },
    {
      id: 'backup',
      title: 'Backup e sincronização',
      subtitle: 'Proteção dos seus registros.',
      icon: Cloud,
      badge: cloud.status === 'pendente' || cloud.status === 'conflito' || cloud.status === 'offline' ? syncStatusShort : undefined,
    },
    { id: 'instalar', title: 'Instalar aplicativo', subtitle: 'Usar o Meu Treino como app.', icon: ArrowDownToLine },
    { id: 'preferencias', title: 'Preferências', subtitle: 'Tema e configurações.', icon: SlidersHorizontal },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Área pessoal Eu"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <section className="w-full h-[92dvh] sm:h-[680px] sm:max-h-[88dvh] sm:max-w-2xl flex flex-col rounded-t-3xl sm:rounded-2xl overflow-hidden bg-white dark:bg-[#171717] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-[#303030] shadow-2xl">
        {/* Stable Header */}
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b border-neutral-200 dark:border-[#303030] shrink-0">
          {section === 'menu' ? (
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight">Eu</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                Minha conta e meus dados{cloud.email ? ` · ${cloud.email}` : ''}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSection('menu');
                  setMessage('');
                }}
                aria-label="Voltar para Eu"
                className="min-h-10 min-w-10 -ml-2 rounded-xl inline-flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#242424] transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold tracking-tight truncate">
                  {SECTION_TITLES[section].title}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                  {SECTION_TITLES[section].subtitle}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar área pessoal"
            className="h-11 w-11 flex items-center justify-center rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#242424] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div ref={bodyScrollRef} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {message && (
            <p role="status" className="rounded-xl border border-neutral-200 dark:border-[#303030] bg-neutral-50 dark:bg-[#202020] px-3.5 py-2.5 text-xs text-neutral-800 dark:text-neutral-200">
              {message}
            </p>
          )}

          {section === 'menu' && (
            <div className="space-y-5 motion-safe:transition-opacity motion-safe:duration-150">
              <nav aria-label="Opções da área Eu" className="rounded-2xl border border-neutral-200 dark:border-[#303030] divide-y divide-neutral-100 dark:divide-[#262626] overflow-hidden">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMessage('');
                      }}
                      className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left bg-white dark:bg-[#171717] hover:bg-neutral-50 dark:hover:bg-[#1F1F1F] transition-colors motion-reduce:transition-none"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-[#242424] text-neutral-900 dark:text-neutral-100 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {item.title}
                          </span>
                          <span className="block text-xs text-neutral-500 dark:text-neutral-400 truncate">
                            {item.subtitle}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {item.badge && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-[#242424] text-neutral-700 dark:text-neutral-300">
                            {item.badge}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-neutral-400 dark:text-neutral-500" />
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="pt-2 border-t border-neutral-200 dark:border-[#303030]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#171717] hover:bg-red-50 dark:hover:bg-red-950/30 text-sm font-semibold text-red-700 dark:text-red-400 flex items-center justify-center gap-2 transition-colors motion-reduce:transition-none"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair da conta</span>
                </button>
              </div>
            </div>
          )}

          {section === 'evolucao' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Treinos concluídos', String(summary.completedSessions)],
                  ['Últimos 7 dias', String(summary.last7Sessions)],
                  ['Séries feitas', String(summary.totalSets)],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-neutral-50 dark:bg-[#202020] p-3 border border-neutral-200 dark:border-[#303030]">
                    <p className="text-xl font-bold tabular-nums">{v}</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{k}</p>
                  </div>
                ))}
              </div>
              {summary.partialSessions > 0 && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Inclui {summary.partialSessions} sessão(ões) parcial(is) ainda não concluída(s) integralmente.
                </p>
              )}

              <ExerciseEvolution sessions={diary.sessions} />
              <StoredLoadRecoveryPanel diary={diary} userId={userId} onRestore={onRestore} />

              {entries.length === 0 ? (
                <p className="text-sm text-neutral-500 dark:text-neutral-400 py-8 text-center">
                  Nenhuma sessão registrada ainda. As séries marcadas nos treinos aparecem aqui automaticamente.
                </p>
              ) : (
                <div className="space-y-3">
                  {entries.map((s) => {
                    const draftRecovered = isRecoveredDraft(s);
                    const complete = !draftRecovered && isSessionComplete(s);
                    return (
                      <details key={s.id} className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3.5 group">
                        <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
                          <span className="font-medium text-sm min-w-0">
                            <span className="flex items-center gap-2 flex-wrap">
                              <span>{s.splitLabel}</span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  draftRecovered
                                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                                    : complete
                                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                                      : 'bg-neutral-100 text-neutral-700 dark:bg-[#262626] dark:text-neutral-300'
                                }`}
                              >
                                {draftRecovered ? 'Rascunho recuperado' : complete ? 'Concluído' : 'Parcial'}
                              </span>
                            </span>
                            <span className="block text-xs font-normal text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                              {s.date.split('-').reverse().join('/')} · {s.completedSets}/{s.totalSets} séries
                            </span>
                          </span>
                          <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100 shrink-0">
                            Detalhes
                          </span>
                        </summary>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 border-t border-neutral-200 dark:border-[#303030] pt-3">
                          <label className="text-xs text-neutral-500 dark:text-neutral-400">
                            Corrigir data do treino
                            <input
                              type="date"
                              className={`${fieldClass} mt-1`}
                              value={s.date}
                              onChange={(e) => onUpdateSession(s.id, { date: e.target.value })}
                            />
                          </label>
                          <label className="text-xs text-neutral-500 dark:text-neutral-400">
                            Observação da sessão
                            <input
                              className={`${fieldClass} mt-1`}
                              value={s.note ?? ''}
                              maxLength={500}
                              onChange={(e) => onUpdateSession(s.id, { note: e.target.value })}
                            />
                          </label>
                        </div>
                        <div className="mt-3 border-t border-neutral-200 dark:border-[#303030] divide-y divide-neutral-100 dark:divide-[#262626]">
                          {s.exercises
                            .filter((x) => x.setsCompleted > 0 || x.setEntries?.some(hasCompletedStage))
                            .map((x) => (
                              <div key={x.exerciseId} className="py-3 text-xs space-y-2">
                                <div className="font-semibold">
                                  {x.name}{' '}
                                  <span className="font-normal text-neutral-500 dark:text-neutral-400">
                                    · {x.setsCompleted}/{x.setsPlanned} séries ·{' '}
                                    {x.trainingMethod ? TRAINING_METHODS[x.trainingMethod]?.label ?? x.trainingMethod : 'Séries tradicionais'}
                                  </span>
                                </div>
                                <HistoricalMetricRows
                                  exercise={x}
                                  onChange={(next) =>
                                    onUpdateSession(s.id, {
                                      exercises: s.exercises.map((item) => (item.exerciseId === x.exerciseId ? next : item)),
                                    })
                                  }
                                />
                              </div>
                            ))}
                        </div>
                        <button
                          type="button"
                          className="mt-3 min-h-10 text-xs text-red-600 dark:text-red-400 hover:underline"
                          onClick={() => {
                            if (window.confirm('Excluir permanentemente este registro de treino? Exporte um backup antes se tiver dúvidas.')) {
                              onDeleteSession(s.id);
                            }
                          }}
                        >
                          Excluir este registro
                        </button>
                      </details>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {section === 'medidas' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Peso atual</p>
                  <p className="font-bold text-xl mt-1 tabular-nums">{latestWeight !== undefined ? `${latestWeight} kg` : '—'}</p>
                </div>
                <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Mudança desde a 1ª medição</p>
                  <p className="font-bold text-xl mt-1 tabular-nums">
                    {weightChange === null ? '—' : `${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} kg`}
                  </p>
                </div>
              </div>

              {measures.filter((x) => x.weightKg != null).length > 1 && (
                <div className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] p-3 space-y-2">
                  <p className="text-xs font-semibold">Evolução do peso (do mais antigo ao mais recente)</p>
                  <div className="flex items-end gap-1.5 h-24" role="img" aria-label="Gráfico de peso corporal">
                    {[...measures]
                      .reverse()
                      .filter((x) => x.weightKg != null)
                      .slice(-16)
                      .map((m, _i, arr) => {
                        const weights = arr.map((x) => x.weightKg!);
                        const min = Math.min(...weights) - 1;
                        const max = Math.max(...weights) + 1;
                        return (
                          <div
                            key={m.id}
                            title={`${m.date}: ${m.weightKg} kg`}
                            style={{ height: `${25 + 65 * ((m.weightKg! - min) / (max - min))}%` }}
                            className="flex-1 bg-neutral-900/80 dark:bg-neutral-100/80 rounded-t-md"
                          />
                        );
                      })}
                  </div>
                </div>
              )}

              {trends.length>0 && <section aria-label="Mudança das medidas registradas" className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3 space-y-3">
                <h3 className="text-sm font-semibold">Mudança das minhas medidas</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {trends.map(t=><div key={t.key} className="rounded-lg bg-neutral-50 dark:bg-[#202020] p-3">
                  <p className="text-xs font-semibold">{t.label}</p>
                  <p className="text-base font-bold tabular-nums">{t.delta>0?'+':''}{t.delta.toLocaleString('pt-BR')} {t.unit}</p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">{t.from.toLocaleString('pt-BR')} → {t.to.toLocaleString('pt-BR')} {t.unit}</p>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400">{t.fromDate.split('-').reverse().join('/')} até {t.toDate.split('-').reverse().join('/')}</p>
                </div>)}
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">Variação numérica, não uma classificação de saúde ou composição corporal. Compare medidas feitas em condições parecidas.</p>
              </section>}

              {photoMeasurements.length>=2&&<details className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3 space-y-3"><summary className="cursor-pointer text-sm font-semibold">Comparar fotos (duas datas)</summary><div className="mt-3 space-y-3">
                <p className="text-xs text-neutral-600 dark:text-neutral-400">Use iluminação e pose semelhantes. Fotos não medem gordura ou músculo com precisão.</p>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium">Antes
                    <select aria-label="Foto anterior" value={leftPhoto?.id??''} onChange={e=>setCompareLeft(e.target.value)} className={fieldClass+' mt-1'}>
                      {photoMeasurements.map(m=><option key={m.id} value={m.id}>{m.date.split('-').reverse().join('/')}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-medium">Depois
                    <select aria-label="Foto posterior" value={rightPhoto?.id??''} onChange={e=>setCompareRight(e.target.value)} className={fieldClass+' mt-1'}>
                      {photoMeasurements.map(m=><option key={m.id} value={m.id}>{m.date.split('-').reverse().join('/')}</option>)}
                    </select>
                  </label>
                </div>
                {leftPhoto&&rightPhoto&&<div className="grid grid-cols-2 gap-2">
                  <figure><MeasurementPhoto photoPath={leftPhoto.photoPaths![Math.min(compareLeftIndex,leftPhoto.photoPaths!.length-1)]} date={leftPhoto.date}/><figcaption className="text-xs text-neutral-600 dark:text-neutral-400 text-center mt-1">{leftPhoto.date.split('-').reverse().join('/')}</figcaption>
                    {leftPhoto.photoPaths!.length>1&&<label className="block mt-2 text-xs">Ângulo anterior<select aria-label="Posição da foto anterior" className={fieldClass+' mt-1'} value={Math.min(compareLeftIndex,leftPhoto.photoPaths!.length-1)} onChange={e=>setCompareLeftIndex(Number(e.target.value))}>{leftPhoto.photoPaths!.map((_,i)=><option key={i} value={i}>Foto {i+1}</option>)}</select></label>}</figure>
                  <figure><MeasurementPhoto photoPath={rightPhoto.photoPaths![Math.min(compareRightIndex,rightPhoto.photoPaths!.length-1)]} date={rightPhoto.date}/><figcaption className="text-xs text-neutral-600 dark:text-neutral-400 text-center mt-1">{rightPhoto.date.split('-').reverse().join('/')}</figcaption>
                    {rightPhoto.photoPaths!.length>1&&<label className="block mt-2 text-xs">Ângulo posterior<select aria-label="Posição da foto posterior" className={fieldClass+' mt-1'} value={Math.min(compareRightIndex,rightPhoto.photoPaths!.length-1)} onChange={e=>setCompareRightIndex(Number(e.target.value))}>{rightPhoto.photoPaths!.map((_,i)=><option key={i} value={i}>Foto {i+1}</option>)}</select></label>}</figure>
                </div>}
                {leftPhoto&&rightPhoto&&leftPhoto.id===rightPhoto.id&&<p className="text-xs text-neutral-600 dark:text-neutral-400">Escolha duas datas diferentes para comparar a mudança.</p>}
              </div></details>}

              <form onSubmit={saveMeasurement} className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Registrar medidas (preencha só o que desejar)</h3>
                <div>
                  <label htmlFor="measure-date" className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                    Data
                  </label>
                  <input id="measure-date" type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {FIELDS.map((f) => (
                    <div key={f.key}>
                      <label htmlFor={`measure-${f.key}`} className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                        {f.label} ({f.unit})
                      </label>
                      <input
                        id={`measure-${f.key}`}
                        type="text"
                        inputMode="decimal"
                        className={fieldClass}
                        placeholder="—"
                        value={fieldValues[f.key] ?? ''}
                        onChange={(e) => setFieldValues((v) => ({ ...v, [f.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="measure-notes" className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                    Observação
                  </label>
                  <textarea
                    id="measure-notes"
                    className={`${fieldClass} py-2`}
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Como foi sua semana?"
                  />
                </div>
                <div className="space-y-2">
                  <span className="text-xs font-semibold flex items-center gap-2">
                    <ImagePlus size={16} /> Fotografias desta avaliação (opcional)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={photoInputRef}
                      id="measure-photos-input"
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      tabIndex={-1}
                      aria-hidden="true"
                      className="hidden"
                      onChange={(e) => {
                        try {
                          const files = Array.from(e.target.files ?? []);
                          if (files.length > 4) throw new Error('Selecione até quatro fotos por avaliação.');
                          files.forEach(validateBodyPhoto);
                          setPhotoFiles(files);
                          setMessage('');
                        } catch (err) {
                          setPhotoFiles([]);
                          setMessage(err instanceof Error ? err.message : 'Foto inválida.');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      aria-label="Selecionar até quatro fotografias de evolução"
                      className="min-h-11 px-4 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] bg-neutral-50 dark:bg-[#202020] hover:bg-neutral-100 dark:hover:bg-[#282828] text-xs font-semibold inline-flex items-center gap-2 text-neutral-900 dark:text-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{photoFiles.length ? `Trocar fotos (${photoFiles.length}/4)` : 'Selecionar fotos'}</span>
                    </button>
                    {photoFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoFiles([]);
                          if (photoInputRef.current) photoInputRef.current.value = '';
                        }}
                        className="min-h-10 px-3 rounded-lg text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-[#242424]"
                      >
                        Limpar seleção
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Até 4 imagens JPG, PNG ou WEBP (8 MB cada). Compactadas e guardadas em pasta privada da sua conta.
                  </p>
                  {photoFiles.length > 0 && (
                    <p className="text-xs text-neutral-900 dark:text-neutral-100 font-medium">
                      Selecionadas: {photoFiles.map((f) => f.name).join(' · ')}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={savingMeasure}
                  className="w-full h-11 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold rounded-xl text-sm"
                >
                  {savingMeasure ? 'Salvando avaliação e fotos...' : 'Salvar avaliação'}
                </button>
              </form>

              {measures.length > 1 && (
                <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3 space-y-2">
                  <h3 className="font-semibold text-sm">Comparação: primeiro registro × mais recente</h3>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {FIELDS.map((f) => {
                      const valid = measures.filter((m) => typeof m[f.key] === 'number');
                      if (valid.length < 2) return null;
                      const recent = Number(valid[0][f.key]);
                      const oldest = Number(valid[valid.length - 1][f.key]);
                      return (
                        <div key={f.key} className="text-xs rounded-lg bg-neutral-50 dark:bg-[#202020] px-3 py-2 tabular-nums">
                          <strong>{f.label}</strong>
                          <p>
                            {oldest} → {recent} {f.unit}{' '}
                            <span className="font-medium text-neutral-900 dark:text-neutral-100">
                              ({recent - oldest > 0 ? '+' : ''}
                              {(recent - oldest).toFixed(1)} {f.unit})
                            </span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Diferenças numéricas não indicam, por si só, ganho ou perda de músculo ou gordura.
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Histórico de avaliações com datas e fotos</h3>
                {measures.length === 0 ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Sem avaliações ainda.</p>
                ) : (
                  measures.map((m) => (
                    <article key={m.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{m.date.split('-').reverse().join('/')}</p>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                            {FIELDS.filter((f) => m[f.key] != null)
                              .map((f) => `${f.label}: ${m[f.key]} ${f.unit}`)
                              .join(' · ')}{' '}
                            {m.notes && `· ${m.notes}`}
                          </p>
                        </div>
                        <button type="button" onClick={() => void deleteMeasurement(m)} className="text-xs text-red-700 dark:text-red-400 px-2 py-2 shrink-0">
                          Excluir
                        </button>
                      </div>
                      {Boolean(m.photoPaths?.length) && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {m.photoPaths!.map((path) => (
                            <MeasurementPhoto key={path} photoPath={path} date={m.date} />
                          ))}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'ficha' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-2">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Ficha ativa neste momento</p>
                <h3 className="font-bold text-base">{diary.plan.planTitle || 'Minha ficha'}</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  {diary.plan.studentName} · {diary.plan.splits.length} divisão(ões): {diary.plan.splits.map((s) => s.code).join(' · ')}
                </p>
              </div>

              <div className="rounded-xl bg-neutral-50 dark:bg-[#202020] border border-neutral-200 dark:border-[#303030] p-3 space-y-1">
                <p className="text-xs font-semibold">Seu ciclo atual: {cycle.recordedWorkouts} treino(s) com séries registradas</p>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">{cycle.advice}</p>
              </div>
              {onCreatePlan&&<button type="button" onClick={onCreatePlan} className="w-full min-h-12 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-sm font-semibold hover:opacity-90">
                Criar próxima ficha · guiada, modelo ou manual
              </button>}

              <div className="grid sm:grid-cols-2 gap-2.5">
                {onExportPdf && (
                  <button
                    type="button"
                    onClick={onExportPdf}
                    className="min-h-11 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <FileDown className="w-4 h-4" /> Baixar ficha em PDF
                  </button>
                )}
                {onSharePlan && (
                  <button
                    type="button"
                    onClick={onSharePlan}
                    className="min-h-11 px-4 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-neutral-100 dark:hover:bg-[#242424]"
                  >
                    <Share2 className="w-4 h-4" /> Compartilhar ficha
                  </button>
                )}
                {onImportPlan && (
                  <button
                    type="button"
                    onClick={onImportPlan}
                    className="sm:col-span-2 min-h-11 px-4 rounded-xl border border-neutral-200 dark:border-[#303030] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-neutral-100 dark:hover:bg-[#242424]"
                  >
                    <Upload className="w-4 h-4" /> Importar ou substituir ficha (preserva histórico)
                  </button>
                )}
              </div>

              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                A ficha em PDF exporta apenas os treinos prescritos. Seus registros de histórico, medidas e fotos ficam separados em Backup e sincronização.
              </p>

              {onRestoreArchived&&onDeleteArchived&&onExportArchivedPdf&&
                <ArchivedPlanLibrary diary={diary} onRestore={onRestoreArchived} onDelete={onDeleteArchived} onExportPdf={onExportArchivedPdf}/>
              }
            </div>
          )}

          {section === 'backup' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Cloud className="w-5 h-5 text-neutral-900 dark:text-neutral-100 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm">{cloud.email || 'Minha conta'}</h3>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {syncStatusShort}
                        {cloud.lastSync ? ` · ${cloud.lastSync}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
                {cloud.message && <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">{cloud.message}</p>}
                {cloud.status === 'offline' && (
                  <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
                    Você pode continuar treinando sem conexão. Seus registros ficam salvos neste aparelho e serão enviados quando a internet voltar.
                  </p>
                )}
                {cloud.status === 'erro' && (
                  <button type="button" onClick={() => void cloud.retry()} className="w-full h-11 rounded-xl border border-amber-300 dark:border-amber-700 text-sm font-semibold">
                    Reverificar conexão sem sobrescrever dados
                  </button>
                )}
                {cloud.status === 'desconectado' && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Sessão encerrada. Entre novamente com a sua conta Google para sincronizar seus dados.
                  </p>
                )}
                {cloud.status === 'conflito' && (
                  <div className="space-y-3">
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Há alterações locais e na nuvem. Escolha conscientemente; nada foi sobrescrito.
                    </p>
                    <button type="button" onClick={() => cloud.resolveConflict('mesclar')} className="h-11 w-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 rounded-xl text-sm font-semibold">
                      Mesclar histórico e manter minha ficha local
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => cloud.resolveConflict('nuvem')} className="rounded-xl border border-neutral-300 dark:border-[#3A3A3A] min-h-11 text-xs px-2 hover:bg-neutral-100 dark:hover:bg-[#242424]">
                        Usar dados da nuvem
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Enviar os dados locais e substituir a versão da nuvem? Faça um backup antes.')) {
                            cloud.resolveConflict('local');
                          }
                        }}
                        className="rounded-xl border border-neutral-300 dark:border-[#3A3A3A] min-h-11 text-xs px-2 hover:bg-neutral-100 dark:hover:bg-[#242424]"
                      >
                        Usar dados locais
                      </button>
                    </div>
                  </div>
                )}
                {['sincronizado', 'salvando', 'pendente'].includes(cloud.status) && (
                  <button
                    type="button"
                    onClick={cloud.syncNow}
                    className="rounded-xl h-10 w-full border border-neutral-200 dark:border-[#303030] text-xs font-medium hover:bg-neutral-100 dark:hover:bg-[#242424]"
                  >
                    Sincronizar agora
                  </button>
                )}
                <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-start gap-1">
                  <LockKeyhole className="w-4 h-4 shrink-0" /> Seus dados são protegidos por autenticação e isolados por conta.
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <h3 className="font-semibold text-sm">Proteger o armazenamento deste aparelho</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">O navegador pode remover dados locais quando falta espaço. Solicite armazenamento persistente para reduzir esse risco. Isso não substitui a sincronização nem o backup.</p>
                <button type="button" onClick={()=>void requestBrowserStoragePersistence().then(setStoragePersistence)}
                  className="min-h-11 w-full rounded-xl border border-neutral-200 dark:border-[#303030] text-xs font-semibold">
                  Solicitar proteção local
                </button>
                {storagePersistence!=='unknown'&&<p role="status" className="text-xs text-neutral-600 dark:text-neutral-400">
                  {storagePersistence==='granted'?'Proteção persistente concedida pelo navegador.':
                    storagePersistence==='denied'?'O navegador não concedeu armazenamento persistente; mantenha backup e sincronização.':
                    'Este navegador não oferece essa proteção; mantenha backup e sincronização.'}
                </p>}
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <h3 className="font-semibold text-sm">Cópia de segurança (JSON)</h3>
                <button
                  type="button"
                  onClick={() => downloadJson(diary)}
                  className="w-full h-11 rounded-xl bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 font-semibold text-sm inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Exportar ficha e histórico (JSON)
                </button>
                <div>
                  <input
                    ref={jsonInputRef}
                    id="restore-json-input"
                    type="file"
                    accept="application/json,.json"
                    tabIndex={-1}
                    aria-hidden="true"
                    className="hidden"
                    onChange={(e) => {
                      void restoreFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="w-full min-h-11 px-4 rounded-xl border border-neutral-200 dark:border-[#303030] hover:bg-neutral-100 dark:hover:bg-[#242424] text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-neutral-100"
                  >
                    <Upload className="w-4 h-4" /> Restaurar arquivo JSON de backup
                  </button>
                </div>
              </div>

              <PrivateBackupPanel diary={diary} userId={userId} cloudStatus={cloud.status} onRestore={onRestore} />
              <AccountDeletionPanel userId={userId} />

              <details className="rounded-xl border border-neutral-200 dark:border-[#303030] p-3 text-xs text-neutral-500 dark:text-neutral-400">
                <summary className="cursor-pointer font-medium text-neutral-700 dark:text-neutral-300">
                  Informações técnicas de diagnóstico
                </summary>
                <p className="mt-2 font-mono break-all">
                  Esquema v{diary.schemaVersion} · Sessões salvas: {diary.sessions.length} · Avaliações: {diary.measurements.length}
                </p>
              </details>
            </div>
          )}

          {section === 'instalar' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  Instale o Meu Treino na tela inicial para abrir em janela própria e registrar treinos rapidamente, inclusive quando a conexão oscilar na academia.
                </p>
                <InstallApp />
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Antes de atualizar o aplicativo, o Meu Treino mantém todas as alterações gravadas localmente neste dispositivo.
              </p>
            </div>
          )}

          {section === 'preferencias' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 space-y-3">
                <h3 className="text-sm font-semibold">Aparência</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light', label: 'Claro', icon: Sun },
                      { id: 'dark', label: 'Escuro', icon: Moon },
                      { id: 'system', label: 'Sistema', icon: Monitor },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = themeMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onThemeChange(opt.id)}
                        className={`min-h-11 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                            : 'border-neutral-200 dark:border-[#303030] hover:bg-neutral-100 dark:hover:bg-[#242424]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <Bell className="w-4 h-4" /> Aviso sonoro de descanso
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Toque suave quando o cronômetro de descanso chega a zero.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={chimeEnabled}
                  aria-label="Aviso sonoro de descanso"
                  onClick={() => onChimeChange(!chimeEnabled)}
                  className={`min-h-9 min-w-[64px] px-3 rounded-xl text-xs font-semibold border transition-colors shrink-0 ${
                    chimeEnabled
                      ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                      : 'border-neutral-300 dark:border-[#3A3A3A] text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {chimeEnabled ? 'Ligado' : 'Mudo'}
                </button>
              </div>

              {onWakeLockChange && (
                <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Manter tela ativa no treino</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Evita o bloqueio automático enquanto o aplicativo estiver aberto na academia.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wakeLockEnabled}
                    aria-label="Manter tela ativa no treino"
                    onClick={() => onWakeLockChange(!wakeLockEnabled)}
                    className={`min-h-9 min-w-[64px] px-3 rounded-xl text-xs font-semibold border transition-colors shrink-0 ${
                      wakeLockEnabled
                        ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                        : 'border-neutral-300 dark:border-[#3A3A3A] text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {wakeLockEnabled ? 'Ativo' : 'Padrão'}
                  </button>
                </div>
              )}

              {onOpenGlossary && (
                <div className="rounded-xl border border-neutral-200 dark:border-[#303030] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Guia de siglas e métodos</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Consulte siglas comuns das fichas de academia.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenGlossary}
                    className="min-h-10 px-3 rounded-xl border border-neutral-300 dark:border-[#3A3A3A] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-100 dark:hover:bg-[#242424] shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Abrir guia
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

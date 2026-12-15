import { parseShareHash } from '../utils/shareLink';

export function LegacySharePage({ hash, onExit }: { hash: string; onExit: () => void }) {
  const parsed = parseShareHash(hash);
  if (!parsed) {
    return (
      <main className="min-h-dvh bg-[#FAFAF9] dark:bg-[#0D0D0E] text-stone-900 dark:text-zinc-100 p-4 sm:p-8 flex items-center justify-center">
        <div className="max-w-md w-full p-6 rounded-2xl border border-stone-200 dark:border-zinc-800 space-y-4 text-center">
          <h1 className="text-lg font-bold">Link de ficha inválido</h1>
          <p className="text-sm text-stone-500">Não foi possível ler esta cópia compartilhada. Peça um novo link atualizado.</p>
          <button type="button" onClick={onExit} className="min-h-11 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-sm font-medium">Voltar à minha conta</button>
        </div>
      </main>
    );
  }
  const { plan } = parsed;
  return (
    <main className="min-h-dvh bg-[#FAFAF9] dark:bg-[#0D0D0E] text-stone-900 dark:text-zinc-100 p-4 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-4">
        <header className="flex items-center justify-between">
          <strong>Ficha compartilhada · cópia estática</strong>
          <button type="button" onClick={onExit} className="text-xs border rounded-xl p-3">Minha conta</button>
        </header>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800">
          <h1 className="text-xl font-bold">{plan.planTitle}</h1>
          <p className="text-sm text-stone-500">{plan.studentName}</p>
          <p className="text-xs mt-2 text-amber-700 dark:text-amber-400">
            Este é um link antigo: a ficha é uma cópia do dia do envio e não inclui histórico atualizado ou permissão de edição. Peça um link novo para acompanhar ao vivo.
          </p>
        </div>
        {plan.splits.map((split) => (
          <section key={split.id} className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2">
            <h2 className="font-semibold">{split.code} — {split.title}</h2>
            {split.exercises.map((ex) => (
              <div key={ex.id} className="py-2 border-t border-stone-200 dark:border-zinc-800">
                <p className="font-semibold text-sm">{ex.name}</p>
                <p className="text-xs text-stone-500">{ex.sets} séries · {ex.reps} · {ex.restSeconds}s · {ex.equipment || ''}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}

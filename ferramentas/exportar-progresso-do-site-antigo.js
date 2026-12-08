/*
 * EXECUTE ESTE ARQUIVO SOMENTE NO CONSOLE DO SITE ANTIGO ABERTO NO SEU NAVEGADOR.
 * O navegador impede que sites diferentes leiam o localStorage um do outro.
 * Este script apenas lê o localStorage e BAIXA um backup no próprio dispositivo.
 * Não envia dados a servidores, não modifica o site e não apaga registros.
 */
(() => {
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
    catch { return fallback; }
  }
  const plan = read('ficha_plan_v2', null);
  const progress = read('ficha_progress_v2', {});
  if (!plan || !Array.isArray(plan.splits)) {
    alert('Não encontrei uma ficha antiga neste domínio. Abra o site onde você fez as marcações e execute novamente.');
    return;
  }
  const backup = {
    schemaVersion: 3,
    plan, progress,
    sessions: [], measurements: [], archivedPlans: [], sessionDates: {},
    activeSplitId: localStorage.getItem('ficha_active_split_v2') || plan.splits[0]?.id || '',
  };
  const blob = new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='resgate-ficha-antiga.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  alert('Backup local criado. Importe o JSON na nova ficha em Evolução > Nuvem e backup.');
})();

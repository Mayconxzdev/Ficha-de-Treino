# Estado do Projeto — TreinoFicha

Documento único de acompanhamento das missões da entrega definitiva (`feat/missao-definitiva-treinoficha`, originada de `main@2ed18c0`).

Estados permitidos: `Não iniciada` | `Em implementação` | `Implementada, aguardando validação` | `Validada` | `Publicada e verificada` | `Bloqueada por requisito externo`.

---

## Missão A — Experiência de uso e design
- **Estado:** `Validada`
- **Objetivo:** Design limpo, consistente, responsivo (celular, tablet e desktop), tokens consolidados e painel lateral de demonstração sem ambiguidade visual.
- **Alterações realizadas:**
  - Tokens semânticos light/dark (`--tf-bg`, `--tf-surface`, `--tf-surface-muted`, `--tf-border`, `--tf-text`, `--tf-text-muted`, `--tf-accent`, `--tf-accent-soft`) e `::selection` em `src/index.css`.
  - Indicador `Exercício selecionado · XX de YY` em `src/components/ExerciseDetailPanel.tsx` e destaque integral com rótulo `Em foco` em `src/components/ExerciseRow.tsx`.
  - Ajuste do `aside` sticky e responsividade do cabeçalho tablet (`md` / `lg`) em `src/App.tsx`.
- **Evidências:** Inspeção visual de capturas Playwright em `320px`, `390px`, `768px` e `1440px` (claro e escuro), sem overflow horizontal ou erros de página.

## Missão B — Simplificar o treino ativo
- **Estado:** `Validada`
- **Objetivo:** Registro rápido orientado à execução na academia; HIIT e técnicas intervaladas sem excesso de formulários.
- **Alterações realizadas:**
  - `src/components/ProtocolTimer.tsx`: resumo compacto do protocolo, barra de progresso por fases (esforço vs recuperação), botão de pular etapa e ação explícita `"Marcar tiro/rodada atual como feito"` sem auto-marcar pelo relógio.
  - `src/components/SetTracker.tsx`: modo `isIntervalFirst` com botões rápidos por tiro/rodada (`aria-label` específico por `rowName`) e métricas opcionais dinâmicas recolhidas por padrão.
- **Testes executados:** Regressão unitária em `src/utils/trainingPrescription.test.ts` e fluxo completo HIIT/Tabata/Pirâmide em `scripts/e2e-smoke.mjs`.

## Missão C — Motor universal de prescrição e execução
- **Estado:** `Validada`
- **Objetivo:** Arquitetura orientada a dados separando movimento, equipamento, variáveis, alvos, blocos, etapas e condições.
- **Alterações realizadas:** Integração de execução intervalada limpa em `SetTracker`/`ProtocolTimer`, compatibilidade completa com o gerador de PDF (`pdfExporter.ts`) e roundtrip de variáveis personalizadas e etapas (`pdfPlanCodec.ts`).
- **Testes executados:** `composableTraining.test.ts`, `trainingPrescription.test.ts`, `pdfExporter.test.ts` (Perfil 10), e E2E Playwright (`Etapas combinadas QA`, `Transporte e potência QA`, `Tensão do elástico`).

## Missão D — Catálogo e demonstrações
- **Estado:** `Validada`
- **Objetivo:** Corrigir demonstrações ausentes (como a puxada fechada no Treino B) e auditar correspondências e licenças.
- **Alterações realizadas:**
  - `src/types/workout.ts` e `src/data/exerciseCatalog.ts`: suporte explícito a `compatibleEquipment` apenas para máquinas com cabo equivalentes (`Polia` / `Máquina` em `puxada-triangulo`, `puxada-aberta`, `remada-baixa`, `pulldown-bracos-estendidos`) e novos aliases PT-BR abreviados.
  - `src/data/defaultPlan.ts`: removida sobrescrita incompatível em `b-w2` e `b-1`.
  - `src/utils/catalogAudit.test.ts`: testes de regressão cobrindo `Treino B`, fichas legadas e rejeição estrita de equipamentos incompatíveis.
- **Evidências:** `node scripts/catalog-health.mjs` (880 registros, 873 imagens válidas na revisão `1932bd844`) e `npx tsx scripts/check-curated-media.ts` (209 caminhos verificados, 0 ausentes).

## Missão E — Criação de fichas para alunos e personais
- **Estado:** `Validada`
- **Objetivo:** Editor rápido, duplicação de fichas/treinos/exercícios, reutilização de modelos, organização de alunos no Espaço do Personal e compartilhamento revisado.
- **Alterações realizadas:**
  - `src/trainer/planUtils.ts`: `duplicateTrainerSplit`, `duplicateTrainerExercise`, `reorderTrainerSplits`, `clonePlanAsNewStudent`.
  - `src/components/AddExerciseModal.tsx`: modo contínuo `"Continuar adicionando"` com contador.
  - `src/trainer/TrainerWorkspace.tsx` e `src/components/ShareModal.tsx`: busca de alunos, criação com modelo, edição rápida inline, duplicação, PDF direto e compartilhamento via WhatsApp/nativo.
- **Testes executados:** `src/trainer/planUtils.test.ts` e fluxo E2E completo do personal em `scripts/e2e-smoke.mjs`.

## Missão F — Exportação profissional em PDF
- **Estado:** `Validada`
- **Objetivo:** Exportação client-side em A4 com texto selecionável (versão compacta e ilustrada), lazy-loaded sem impactar o bundle inicial, compatível com reimportação pelo TreinoFicha.
- **Alterações realizadas:**
  - `src/utils/pdfExporter.ts`, `src/utils/pdfPlanCodec.ts`, `src/components/ExportPdfModal.tsx`, `src/App.tsx`, `src/trainer/TrainerWorkspace.tsx`.
  - Isolada em chunk próprio carregado sob demanda (`verify:bundle` mantido abaixo de 170 KiB gzip na entrada inicial).
- **Testes executados:** `src/utils/pdfExporter.test.ts` (4/4) e download real de `.pdf` (`%PDF-`) validado via Playwright.

## Missão G — Importação inteligente
- **Estado:** `Validada`
- **Objetivo:** Revisão de `workoutParser.ts`, `pdfExtractor.ts`, `ocrPdf.ts` e `ImportModal.tsx`, incluindo reimportação fiel de PDFs gerados pelo TreinoFicha.
- **Alterações realizadas:** `src/utils/pdfReader.ts` (leitura segura sem mutar o buffer do chamador) e detecção automática de metadados `TFPLAN1:` em `ImportModal.tsx`.
- **Testes executados:** `workoutParser.test.ts`, `workoutImportFormats.test.ts`, `pdfExporter.test.ts` e OCR local real em `scripts/e2e-smoke.mjs`.

## Missão H — Histórico e evolução
- **Estado:** `Validada`
- **Objetivo:** Garantir separação de unidades/equipamentos, preservação de histórico ao trocar ou editar fichas e ausência de recordes falsos.
- **Evidências:** `exerciseEvolution.test.ts`, `historyIndex.test.ts`, `diary.test.ts` e E2E Playwright validando continuidade após adoção de convite e troca de ficha.

## Missão I — Arquitetura, sincronização e segurança
- **Estado:** `Validada`
- **Objetivo:** Persistência offline (IndexedDB + localStorage por conta), resolução otimista de conflitos, RLS e preservação de isolamento.
- **Evidências:** `conflictResolution.test.ts`, `localDiaryStore.test.ts`, `scopedStorage.test.ts`, `accountDeletion.test.ts`, `sharedPermissions.test.ts`, `privateBackup.test.ts`, e recarregamento offline real com Service Worker + IndexedDB em `scripts/e2e-smoke.mjs`.
- **Observação operacional:** Exclusão definitiva de conta (`VITE_ENABLE_ACCOUNT_DELETION`) permanece desabilitada conforme `netlify.toml` e `docs/EXCLUSAO_CONTA.md` até restauração de backup real e QA isolado em ambiente controlado.

## Missão J — Performance e acessibilidade
- **Estado:** `Validada`
- **Objetivo:** Orçamento de bundle controlado, lazy loading de módulos pesados (PDF export, PDF import, OCR, Espaço do Personal) e controles acessíveis (`>= 44px` em ações principais, `aria-label`, contraste claro/escuro).
- **Evidências:** `npm run verify:bundle` e `npm run verify:pwa` aprovados; `jspdf` isolado em chunk dinâmico.

## Missão K — Testes reais por perfis de usuários
- **Estado:** `Validada`
- **Objetivo:** Validar fluxos reais ponta a ponta em navegador com dados fictícios.
- **Evidências:** Suíte automatizada (`172/172` testes) + `scripts/e2e-smoke.mjs` no Microsoft Edge/Chromium emulado (`320px`, `390px`, `768px`, `1440px`, claro e escuro, offline real e OCR local).
- **Limitações explicitadas:** Não houve execução em aparelhos físicos Android/iOS ou contas de produção; Firefox/WebKit locais não foram executados nesta máquina (cobertura local realizada em Chromium/Edge).

## Missão L — Revisão e publicação
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Push da branch, abertura de PR, CI verde e confirmação do deploy no Netlify (`https://treinoficha.netlify.app/`).
- **Próximo passo exato:** Executar push da branch `feat/missao-definitiva-treinoficha` e encaminhar integração/PR na `main`.

## Missão M — Documentação e continuidade
- **Estado:** `Validada`
- **Objetivo:** Atualizar `README.md` e manter `docs/ESTADO_DO_PROJETO.md` fiel ao estado real do código e das verificações.

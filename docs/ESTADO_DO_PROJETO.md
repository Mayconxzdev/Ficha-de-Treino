# Estado do Projeto — TreinoFicha

Documento único de acompanhamento das missões da entrega definitiva (`feat/missao-definitiva-treinoficha`, originada de `main@2ed18c0`).

Estados permitidos: `Não iniciada` | `Em implementação` | `Implementada, aguardando validação` | `Validada` | `Publicada e verificada` | `Bloqueada por requisito externo`.

---

## Missão A — Experiência de uso e design
- **Estado:** `Validada`
- **Objetivo:** Design monocromático preto e branco limpo, consistente, responsivo (celular, tablet e desktop), sem jargões técnicos na interface cotidiana e sem redundâncias.
- **Alterações realizadas:**
  - Consolidação da paleta monocromática P&B (claro e escuro) em `src/index.css`, `index.html`, `public/manifest.webmanifest`, `scripts/generate-icons.mjs`, páginas HTML estáticas, modais e componentes principais, preservando a leitura anatômica no `MuscleMap`.
  - Remoção do componente redundante `PrescriptionSummary` e da atribuição fixa de fotos fora dos créditos discretos.
  - Indicador `Exercício selecionado · XX de YY` em `src/components/ExerciseDetailPanel.tsx`, destaque integral com rótulo `Em foco` em `src/components/ExerciseRow.tsx`, e correção de fechamento por `Escape` em modais e lightbox.
  - Ajuste do `aside` sticky e responsividade do cabeçalho tablet (`md` / `lg`) em `src/App.tsx`, além de limpeza de jargão técnico em `DiaryModal`, `AuthGate` e `TrainerWorkspace`.
- **Evidências:** Inspeção visual de capturas Playwright em `320px`, `390px`, `768px`, `1024px`, `1440px` e `1920px` (claro e escuro), sem overflow horizontal ou erros de página, e zero tokens residuais de cor de marca antiga no DOM.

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
  - `src/types/workout.ts`, `src/utils/exerciseMediaSafety.ts`, `src/data/exerciseCatalog.ts`, `src/utils/workoutParser.ts` e `src/utils/shareLink.ts`: suporte unificado a `compatibleEquipment` (`Polia` / `Máquina`), garantindo que edições compatíveis, importações e links preservem mídias e instruções verificadas.
  - `src/data/exerciseMedia.ts` e `src/components/ExerciseVisualStage.tsx`: política estrita de demonstrações sem vídeos com pessoas reais e sem GIFs não licenciados (`VERIFIED_ANATOMICAL_ANIMATIONS = {}` com contrato `kind: 'anatomical'`); exibição fiel de fotografias `free-exercise-db` passo a passo (`object-contain`), créditos discretos expansíveis e instruções + aviso honesto quando não há mídia exata.
  - `src/data/defaultPlan.ts`: removida sobrescrita incompatível em `b-w2` e `b-1`.
  - Auditoria semântica do catálogo: equipamento `'Barra T'` adicionado em `workout.ts`, `trainingPrescription.ts` e `workoutParser.ts`; 12 correspondências corrigidas (incluindo `remada-cavalinho` -> `T-Bar_Row_with_Handle`, `desenvolvimento-arnold` -> `Arnold_Dumbbell_Press`, `rosca-direta-w` -> `EZ-Bar_Curl`, `agachamento-goblet` -> `Goblet_Squat`) e remoção de fotos incompatíveis em `agachamento-sumo` e `abdominal-canoa`.
  - Cobertura verificada (`107` curados): **103** com fotografias passo a passo (`205` caminhos, `0` ausentes), **0** com animação anatômica licenciada ativa, **0** com ambos e **4** sem mídia exata (`abdominal-canoa`, `agachamento-sumo`, `burpee`, `polichinelo`).
  - `src/utils/catalogAudit.test.ts`, `src/utils/catalogSearch.test.ts`, `src/utils/gymGlossary.test.ts` e `src/utils/exerciseMediaSafety.test.ts`: regressões garantindo compatibilidade `Polia`/`Máquina`, rejeição de substituições semânticas incompatíveis e aderência à política anatômica.
- **Evidências:** `node scripts/catalog-health.mjs` (880 registros, 873 imagens válidas na revisão `1932bd844`) e `npx tsx scripts/check-curated-media.ts` (205 caminhos verificados, 0 ausentes).

## Missão E — Criação de fichas para alunos e personais
- **Estado:** `Validada`
- **Objetivo:** Editor rápido, duplicação de fichas/treinos/exercícios, reutilização de modelos, organização de alunos no Espaço do Personal e compartilhamento revisado.
- **Alterações realizadas:**
  - `src/trainer/planUtils.ts`: `duplicateTrainerSplit`, `duplicateTrainerExercise`, `reorderTrainerSplits`, `clonePlanAsNewStudent` e `patchTrainerExerciseInline` (edição inline segura preservando `customFields`, `stages`, `tempo`, `group`, `sideMode`, `targets` e duração durante digitação).
  - `src/components/AddExerciseModal.tsx`: modo contínuo `"Continuar adicionando"` com contador.
  - `src/trainer/TrainerWorkspace.tsx` e `src/components/ShareModal.tsx`: busca de alunos, criação com modelo, edição rápida inline, duplicação, PDF direto e compartilhamento via WhatsApp/nativo.
- **Testes executados:** `src/trainer/planUtils.test.ts` e fluxo E2E completo do personal em `scripts/e2e-smoke.mjs`.

## Missão F — Exportação profissional em PDF
- **Estado:** `Validada`
- **Objetivo:** Exportação client-side em A4 com texto selecionável acessível para qualquer usuário (`Baixar ficha em PDF`), versão compacta e ilustrada, ficha completa ou por divisão, lazy-loaded sem impactar o bundle inicial e compatível com reimportação.
- **Alterações realizadas:**
  - `src/utils/pdfExporter.ts`, `src/utils/pdfPlanCodec.ts`, `src/components/ExportPdfModal.tsx`, `src/App.tsx`, `src/trainer/TrainerWorkspace.tsx`.
  - Allowlist estrita na serialização (`sanitizePlanForExport` omitindo cargas realizadas, `sourceFileName` e campos extras), isolamento do nome do personal por `userId`, colapso de rodadas idênticas (Tabata/HIIT), expansão de séries heterogêneas e metas por bloco, normalização de `≥`/`≤`, aviso explícito acima de 65 KB no metadado embutido e fluxo seguro em dois passos para `NotAllowedError` no Web Share.
  - Isolada em chunk próprio carregado sob demanda (`verify:bundle` em `166.1 KiB` gzip na entrada inicial).
- **Testes executados:** `src/utils/pdfExporter.test.ts` e download real de `.pdf` (`%PDF-`) na área do usuário (divisão única) e na área do personal via Playwright.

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
- **Evidências:** `npm run verify:bundle` (`Entrada JS: 580.2 KiB, gzip 166.3 KiB. CSS: 57.6 KiB.`) e `npm run verify:pwa` (`29 public assets precached, SW version 87d3d059dacacb56`) aprovados; `jspdf` isolado em chunk dinâmico.

## Missão K — Testes reais por perfis de usuários
- **Estado:** `Validada`
- **Objetivo:** Validar fluxos reais ponta a ponta em navegador com dados fictícios.
- **Evidências:** Suíte automatizada (`184/184` testes aprovados) + `scripts/e2e-smoke.mjs` e auditoria Playwright complementar em Edge (`10` viewports de `320px` a `1920px` em claro e escuro, offline real com SW/IndexedDB, fluxo adicionar/confirmar/continuar, isolamento entre contas, PDF A4 e OCR local).
- **Limitações explicitadas:** Não houve execução em aparelhos físicos Android/iOS ou contas de produção; Firefox/WebKit locais não foram executados nesta máquina (cobertura local realizada em Chromium/Edge).

## Rodada complementar (Missões 1 a 10 — UX, Catálogo, PDF e Navegação)
- **Estado:** `Validada` (exceto abertura de PR/merge para `main` e validação em produção no Netlify, que aguardam ação no GitHub/Netlify)
- **Entregas consolidadas:**
  - **Fluxo Adicionar e Editar (`AddExerciseModal`, `EditExerciseModal`, `ExercisePicker`, `ExerciseConfigForm`, `catalogSearch.ts`):** busca inteligente ranqueada com sinônimos de academia PT-BR e tolerância a acentos/erros leves; fluxo obrigatório em 2 passos (`selecionar -> configurar -> confirmar`), barra de rolagem única, modo contínuo `"Adicionar e continuar"` com reset de alvos incompatíveis e estabilidade durante re-renderizações em segundo plano; rótulos contextuais no lugar de `"Reps/tempo"`; troca de exercício redefinindo campos incompatíveis (`hideWeightInput`, carga, método) e desanexando mídia ao renomear manualmente.
  - **PDF A4 (`pdfExporter.ts`, `pdfReader.ts`):** início garantido de cada divisão em uma nova página com cabeçalho contextual, continuação `(continuação)` sem sobreposição em títulos longos e rodapé verdadeiro.
  - **Área pessoal `Eu` e cabeçalho limpo (`DiaryModal.tsx`, `InstallApp.tsx`, `App.tsx`, `SharedAccessPage.tsx`, `TrainerOfferPage.tsx`, `useCloudDiary.ts`):** área `Eu` (`Evolução`, `Medidas`, `Conta`) reunindo status de sincronização, download de PDF, guia, `<InstallApp />` e `Sair da conta` com aviso real de alterações pendentes (`hasPendingChanges`) e fallback offline; cabeçalhos principais mantendo apenas `<PwaStatusBadge />` (Offline/Atualizar).

## Missão L — Revisão e publicação
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Push da branch, abertura de PR, CI verde e confirmação do deploy no Netlify (`https://treinoficha.netlify.app/`).
- **Próximo passo exato:** Abrir/atualizar o Pull Request da branch `feat/missao-definitiva-treinoficha` para `main` no GitHub, conferir o CI/Deploy Preview e realizar o merge após revisão (`gh`/`netlify` CLIs não estão instalados neste ambiente).

## Missão M — Documentação e continuidade
- **Estado:** `Validada`
- **Objetivo:** Atualizar `README.md`, `THIRD_PARTY_NOTICES.md`, `docs/CATALOGO_E_SUSTENTABILIDADE.md` e `docs/ESTADO_DO_PROJETO.md` fiéis ao estado real do código e das verificações.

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
  - Auditoria semântica final do catálogo: inclusão de `'rosca-scott-barra-h'` (`Barra H`, pegada neutra, `b-6`), remoção da foto unilateral no `kettlebell-swing` bilateral, suporte a `'Barra H'` e `'Barra T'` no parser, além das 12 correções anteriores (`remada-cavalinho`, `desenvolvimento-arnold`, `rosca-direta-w`, `elevacao-lateral-polia`, `voador-inverso`, `rosca-inversa`, `roda-abdominal`, `caminhada-inclinada`, `agachamento-goblet`, `gluteo-quatro-apoios`, `agachamento-sumo`, `abdominal-canoa`).
  - Separação entre verificação visual (`resolveCatalogVisual`) e identidade anatômica (`resolveCatalogIdentity`): ausência de mídia nunca apaga músculos nem exibe `'Corpo todo'`.
  - Cobertura verificada (`108` curados): **102** com fotografias passo a passo (`203` caminhos, `0` ausentes), **0** com animação anatômica licenciada ativa, **0** com ambos e **6** sem mídia exata (`rosca-scott-barra-h`, `abdominal-canoa`, `agachamento-sumo`, `kettlebell-swing`, `burpee`, `polichinelo`).
  - `src/utils/catalogAudit.test.ts`, `src/utils/catalogSearch.test.ts`, `src/utils/gymGlossary.test.ts` e `src/utils/exerciseMediaSafety.test.ts`: regressões garantindo compatibilidade `Polia`/`Máquina`, preservação de `Bíceps` em `Rosca Scott HBH` e aderência à política anatômica.
- **Evidências:** `node scripts/catalog-health.mjs` (880 registros, 873 imagens válidas na revisão `1932bd844`) e `npx tsx scripts/check-curated-media.ts` (203 caminhos verificados, 0 ausentes).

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

## Rodada final (Missão Final — Registro automático, Área Eu, Catálogo e Publicação)
- **Estado:** `Validada` (aguardando abertura/merge do PR para `main` e validação do deploy no Netlify)
- **Entregas consolidadas:**
  - **Registro automático transacional (`src/utils/sessionLifecycle.ts`, `src/types/diary.ts`, `src/App.tsx`, `src/utils/diary.ts`, `src/utils/setTracking.ts`):** `trackingReducer` sincroniza sessão ativa e histórico idempotente por `activeSessionIds[splitId]`, distingue sessões `in_progress` vs `completed`, exclui a sessão em andamento de `"Últ."` (`excludeSessionIds`), protege travessias de meia-noite (`< 8h`) vs retomada de dia posterior (`>= 8h`), e remove `Treino guiado`, `Finalizar`, `Reiniciar marcações`, `"Finalizar anterior"` e `GuidedWorkout.tsx`.
  - **Nova central pessoal `Eu` (`src/components/DiaryModal.tsx`, `src/components/PrivateBackupPanel.tsx`):** navegação em lista empilhada em contêiner único com altura estável (`Minha evolução`, `Medidas e fotos`, `Minha ficha`, `Backup e sincronização`, `Instalar aplicativo`, `Preferências` com tema `Claro`/`Escuro`/`Sistema` + som de descanso, e `Sair da conta`), seletor acessível de arquivos em PT-BR e `Escape` por camada.
  - **Auditoria do catálogo e política anatômica (`exerciseCatalog.ts`, `defaultPlan.ts`, `ExerciseDetailPanel.tsx`, `THIRD_PARTY_NOTICES.md`):** inclusão de `rosca-scott-barra-h` em `b-6`, independência entre anatomia e mídia, remoção de `'Corpo todo'` e documentação completa da investigação de fontes anatômicas.
  - **PDF A4 e UX de ficha (`pdfExporter.ts`, `AddExerciseModal.tsx`, `EditExerciseModal.tsx`, `ExercisePicker.tsx`, `ExerciseConfigForm.tsx`):** busca ranqueada, 2 passos obrigatórios, 1 divisão por página A4 com continuações identificadas e cabeçalho limpo sem instalação permanente.
- **Evidências recentes:** `npm run lint`, `npm test`, `npm run build`, `npm run verify:pwa`, `npm run verify:bundle`, `catalog-health.mjs`, `check-curated-media.ts`, `npm audit --omit=dev`, `scripts/e2e-smoke.mjs` e auditoria Playwright estendida com renderização visual das páginas A4 do PDF em Edge.

## Missão L — Revisão e publicação
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Push da branch, abertura de PR, CI verde e confirmação do deploy no Netlify (`https://treinoficha.netlify.app/`).
- **Próximo passo exato:** Abrir/atualizar o Pull Request da branch `feat/missao-definitiva-treinoficha` para `main` no GitHub, conferir o CI/Deploy Preview e realizar o merge após revisão (`gh`/`netlify` CLIs não estão instalados neste ambiente).

## Consolidação de animações anatômicas e catálogo completo (`feat/animations-and-full-catalog`)
- **Estado:** `Validada` (branch `feat/animations-and-full-catalog` após merge do PR #10 em `main`)
- **Entregas realizadas:**
  - **Animações anatômicas licenciadas (`src/data/exerciseMedia.ts`, `src/components/ExerciseVisualStage.tsx`, `src/components/ExerciseRow.tsx`, `src/data/catalogSources.ts`):** `97` sequências anatômicas em 3 quadros SVG (`bryllim/workout-guide@aac599224` / Everkinetic CC BY-SA 4.0) ativadas com alternância `Animação` / `Passo a passo`, reprodução ping-pong (`1×` / `0,5×`), pausa automática fora da aba/movimento reduzido, adaptação claro/escuro e atribuição CC BY-SA 4.0 na interface, além de resolução sob demanda para exercícios `open:*`.
  - **Catálogo ampliado em PT-BR (`src/data/extendedCatalog.ts`):** pareamento de `free-exercise-db` (`Unlicense`) com `gugeldev/exercicios-bd-ptbr@6bb9118e4` (`CC0-1.0`, `873` traduções) mantendo aliases em inglês para busca bilíngue.
  - **Limpeza de código morto:** remoção de `onWeightChange` / `handleWeightChange` não utilizados em `App.tsx`, `ExerciseDetailPanel.tsx`, `ExerciseRow.tsx`, `SharedAccessPage.tsx`, `TrainerWorkspace.tsx` e `TrainerOfferPage.tsx`, e remoção de `getExerciseGifUrl` de `ExerciseRow.tsx`.
- **Evidências recentes:** `npm run lint`, `npm test` (`188/188`), `npm run build`, `npm run verify:pwa` (`29` assets, `20` arquivos em assets), `npm run verify:bundle` (`Entrada JS 583.5 KiB / 167.4 KiB gzip`, `CSS 58.8 KiB`), `catalog-health.mjs`, `check-curated-media.ts` (`203` fotos, `97` animações, `873` traduções PT-BR, `0` ausentes), `npm audit --omit=dev` (`0` vulnerabilidades) e `scripts/e2e-smoke.mjs` (`QA OK`) + inspeção visual em Edge (`Supino reto com barra` animado e busca `"Abdominal 3/4"` no acervo de `834` exercícios).

## Missão Final — Auditoria Integral, Laboratório de QA e Consolidação (`feat/missao-final-meu-treino`)
- **Estado:** `Integrada à main via merge V17 (da4ef5f) em 09/12/2026`
- **Entregas realizadas:**
  - **Laboratório reutilizável de QA (`scripts/qa-lab/`):** `20` personas distintas (iniciante a histórico extenso, casa/halteres/academia, 20–150 min, menor de idade, limitações, aluno com personal, personais com 3 e 50 alunos) com estado persistente/resetável, CAS PostgREST/Storage/Edge simulados, `run-exploratory.mjs`, `open-persona.mjs`, `check-production.mjs` e comandos `qa:*` no `package.json`.
  - **Gerador guiado e qualidade científica (`src/features/guidedCreation/engine.ts`, `GuidedCreation.tsx`, `src/utils/guidedPlanVerifier.ts`):** cobertura real de costas, ombros, tríceps e cardio em casa/halteres dentro do orçamento de tempo, atalho `"Ir para editor manual"` quando barrado na triagem e verificador objetivo da matriz de perfis (`guidedPlanVerifier.test.ts`).
  - **Sincronização cross-tab e miniaturas (`src/hooks/useCloudDiary.ts`, `src/components/ExerciseThumbnail.tsx`):** atualização entre abas da mesma conta via evento `storage`, revalidação em `visibilitychange` (`>= 15 s`), recuperação automática no botão `syncNow()` em estado `'erro'` e placeholder `<Dumbbell />` enquanto miniaturas carregam.
  - **Inventário integral e regressões (`scripts/audit-catalog.mjs`, `src/data/exerciseDemonstrations.test.ts`):** relatório reproduzível dos `1.323` registros com formatos, URLs, disponibilidade offline (`1.323` via poster/WebP local), fallback e duplicatas PT-BR (`18`), além de regressões explícitas do §12.
- **Limitações externas reais:** `gh`, `netlify` e `wrangler` CLIs não estão disponíveis/autenticados localmente neste terminal. Por isso, a abertura/merge do Pull Request para `main`, o deploy pós-merge no Netlify, o desligamento oficial do selo no painel Netlify (ou migração prévia em Cloudflare Workers Static Assets) e testes em aparelhos físicos/OAuth real permanecem como etapas operacionais fora deste sandbox. Registrar todas as descobertas e evidências detalhadas em [AUDITORIA_MISSAO_FINAL.md](docs/AUDITORIA_MISSAO_FINAL.md).

## V18 — Cobertura integral do catálogo visual (branch `feat/catalog-visual-review-v18`)

- **Estado:** **integrado à `main` e publicado em produção em 10/12/2026**, pelo PR #20, commit de merge `f3c7084`. Site principal `https://meutreino.cv/`, espelho Netlify `https://treinoficha.netlify.app/`. Release detalhada em [LANCAMENTO_V18.md](LANCAMENTO_V18.md).
- **Inventário fixo:** 1.323 fontes `ExerciseGymGifsDB@v1.1.0`, com 228 pares de fotografias reais, 1.069 pares ilustrados exatos e 26 posições únicas explicadas na interface. Há 2.164 WebP locais (18,07 MiB), 19 grupos, nenhuma mídia órfã nem par duplicado ou vazio. O gerador de quadros aplica filtro de clareza, armazena checksum e proveniência, preserva manifestos em falhas e removeu 41 arquivos gerados obsoletos.
- **Regressões evitadas:** substituição por outra variação ou equipamento, dupla foto inventada em isometria e em movimento dinâmico com quadro único, fantasmas translúcidos, mídia local sem cache, gramática ou nome de variante ambíguos em PT-BR (oito rótulos corrigidos).
- **Provas locais nesta revisão:** `npm run qa:all` (255/255 testes, lint, build, PWA, orçamento de bundle, RLS, catálogo), `python scripts/qa-stage-media.py` (0 duplicatas/0 quadros de baixo movimento/0 baixa clareza), `scripts/e2e-smoke.mjs` (Edge, 390px, fotos, animações, imagens locais, offline e casos estáticos/dinâmicos), `scripts/e2e-media-offline.mjs`, `scripts/e2e-cycle-v15.mjs` e laboratório `npm run qa:lab` (26/26). Inspeção visual de 38 pares amostrados dos 19 grupos, sem indícios óbvios de mistura de poses na amostra.
- **Para a próxima rodada:** confirmar GitHub Actions/PR e Deploy Preview, realizar smoke externo não destrutivo, homologar aparelho/contas reais e recuperação administrativa de backup antes de retirar o beta. **Não** remover dados legados, não aplicar migrações no Supabase de produção e não automatizar merge/deploy sem esses controles. A `main` continua como base estável.
- **Direitos:** o responsável informou autorização de uso do acervo, sem declaração jurídica automatizada de direitos sobre todas as imagens. Preservar comprovantes e créditos conforme `docs/CATALOGO_VISUAL_V18.md`.

O detalhamento do algoritmo, contrato de mídia, limites e execução dos testes está em [CATALOGO_VISUAL_V18.md](CATALOGO_VISUAL_V18.md).

## V18.0.1 — Hardening e operação contínua (10/12/2026)

- **Supabase real:** migração `20261210140029_lockdown_legacy_rpc_and_unused_graphql_v18` aplicada; verificado `has_function_privilege('anon'/'authenticated') = false`, `service_role = true`, extensão `pg_graphql` ausente e RLS preservada. **Zero avisos** dos Advisors de performance e saúde; security advisor reporta apenas `auth_leaked_password_protection`. Não houve perda de registros (cinco diários, um legado) nem alteração dos sete cadastros Google.
- **Operação:** novo teste de disponibilidade de produção (`npm run qa:production`), agendado diariamente em GitHub Actions e acionável manualmente. Testa ambos os domínios, PWA e mídias exatas, sem acessar contas ou escrever dados.
- **Backup:** corrigido endereço explícito da CLI v3 `--remote=<URL>`, preservada compatibilidade v2, exigida integridade do dump de Auth/Storage/dados de negócios/legado e incluído `backup:doctor` (somente diagnóstico). A cópia e recuperação de produção **não foram homologadas** por ausência de credenciais e de armazenamento pessoal cifrado configurados. Não armazenar dados privados no SERVIDOR corporativo.
- **Operação sensível:** exclusão autônoma da conta permanece desabilitada até a migração específica e o ensaio real de restauração. Solicitações de privacidade devem seguir procedimento privado documentado; não reiniciar o RPC antigo anonimamente.
- **Acompanhamento:** [Operação](OPERACAO.md), [Backup](OPERACAO_BACKUP.md), [Exclusão](EXCLUSAO_CONTA.md), [Lançamento V18](LANCAMENTO_V18.md).

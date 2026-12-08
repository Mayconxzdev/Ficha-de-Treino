# Estado do Projeto — TreinoFicha

Documento único de acompanhamento das missões da entrega definitiva (`feat/missao-definitiva-treinoficha`, originada de `main@2ed18c0`).

Estados permitidos: `Não iniciada` | `Em implementação` | `Implementada, aguardando validação` | `Validada` | `Publicada e verificada` | `Bloqueada por requisito externo`.

---

## Missão A — Experiência de uso e design
- **Estado:** `Em implementação`
- **Objetivo:** Design limpo, consistente, responsivo (celular, tablet e desktop), tokens consolidados e painel lateral de demonstração sem ambiguidade visual.
- **Estado inicial:** Base Tailwind v4 funcional, mas sem tokens semânticos centrais em `src/index.css`; painel lateral desktop sem identificação numérica clara do exercício em foco; cards HIIT verbosos.
- **Alterações realizadas:**
  - Tokens semânticos light/dark (`--tf-bg`, `--tf-surface`, `--tf-surface-muted`, `--tf-border`, `--tf-text`, `--tf-text-muted`, `--tf-accent`, `--tf-accent-soft`) adicionados em `src/index.css`.
  - Indicador explícito `Exercício selecionado · XX de YY` adicionado ao cabeçalho desktop de `src/components/ExerciseDetailPanel.tsx` e destaque integral com rótulo `Em foco` em `src/components/ExerciseRow.tsx`.
  - Ajuste de posicionamento e altura máxima do `aside` sticky em `src/App.tsx`.
- **Arquivos relevantes:** `src/index.css`, `src/components/ExerciseDetailPanel.tsx`, `src/components/ExerciseRow.tsx`, `src/App.tsx`.
- **Testes executados:** `npm run lint`, `npm test`, `npm run build`, `npm run verify:pwa`, `npm run verify:bundle`.
- **Pendências reais:** Auditoria visual multi-viewport (320px a 1920px, claro/escuro, site publicado vs local) e refinamento completo de modais e tablet.
- **Próximo passo exato:** Executar auditoria visual automatizada em Playwright na Onda 3 após concluir Onda 2 (Personal e PDF).

## Missão B — Simplificar o treino ativo
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Registro rápido orientado à execução na academia; HIIT e técnicas intervaladas sem excesso de formulários.
- **Estado inicial:** `Corrida em HIIT` e protocolos intervalados renderizavam múltiplos cards grandes com 3 inputs abertos por tiro acima/abaixo do relógio.
- **Alterações realizadas:**
  - `src/components/ProtocolTimer.tsx`: resumo compacto do protocolo, barra de progresso por fases (esforço vs recuperação), botão de pular etapa e ação explícita `"Marcar tiro/rodada atual como feito"` sem auto-marcar pelo relógio.
  - `src/components/SetTracker.tsx`: modo `isIntervalFirst` com checklist de 1 toque para cada tiro/rodada e métricas opcionais recolhidas por padrão (expandidas automaticamente caso já existam valores digitados).
- **Arquivos relevantes:** `src/components/ProtocolTimer.tsx`, `src/components/SetTracker.tsx`, `src/utils/trainingPrescription.test.ts`.
- **Testes executados:** Regressão unitária de HIIT e Tabata em `src/utils/trainingPrescription.test.ts`.
- **Pendências reais:** Validação visual e interativa no navegador em celular e desktop.
- **Próximo passo exato:** Cobrir fluxos de HIIT/Tabata e treino ativo nos testes E2E por perfis na Onda 3.

## Missão C — Motor universal de prescrição e execução
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Arquitetura orientada a dados separando movimento, equipamento, variáveis, alvos, blocos, etapas e condições.
- **Estado inicial:** PR #9 já introduziu `metricDefinitions.ts`, `trainingStructure.ts`, `trainingPrescription.ts`, `exerciseMetrics.ts`, `workoutFlow.ts`, `PrescriptionEditor.tsx`, `StageEditor.tsx`, `MetricSelectionEditor.tsx`, `GuidedWorkout.tsx`.
- **Alterações realizadas:** Integração de execução intervalada limpa em `SetTracker`/`ProtocolTimer` respeitando `fields`, `stages` e `endCondition`.
- **Arquivos relevantes:** `src/utils/metricDefinitions.ts`, `src/utils/trainingStructure.ts`, `src/utils/trainingPrescription.ts`, `src/utils/exerciseMetrics.ts`, `src/utils/workoutFlow.ts`.
- **Pendências reais:** Revisão de UX de criação de variáveis personalizadas no editor rápido e validação com modalidades inéditas (Perfil 10) e exportação PDF.
- **Próximo passo exato:** Integrar o interpretador universal ao gerador de PDF e validar Perfil 10 na Onda 2/3.

## Missão D — Catálogo e demonstrações
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Corrigir demonstrações ausentes (como a puxada fechada no Treino B) e auditar correspondências e licenças.
- **Estado inicial:** `defaultPlan.ts` definia `equipmentOverride: 'Máquina'` em `b-w2` e `b-1` (`puxada-triangulo`, cujo catálogo usa `equipment: 'Polia'`), fazendo `resolveCatalogVisual()` retornar `null`. Em `rosca-scott` (`b-6`), `equipmentOverride: 'Barra H'` difere de `Barra W` no catálogo (sem foto verificada para Barra H).
- **Alterações realizadas:**
  - `src/types/workout.ts` e `src/data/exerciseCatalog.ts`: suporte explícito a `compatibleEquipment` apenas para máquinas com cabo equivalentes (`Polia` / `Máquina` em `puxada-triangulo`, `puxada-aberta`, `remada-baixa`, `pulldown-bracos-estendidos`) e novos aliases PT-BR abreviados (`puxada fechada na maq`, etc.).
  - `src/data/defaultPlan.ts`: removida sobrescrita incompatível em `b-w2` e `b-1`.
  - `src/utils/catalogAudit.test.ts`: testes de regressão cobrindo `Treino B`, fichas legadas com `Máquina` e rejeição de equipamentos incompatíveis.
- **Arquivos relevantes:** `src/types/workout.ts`, `src/data/exerciseCatalog.ts`, `src/data/defaultPlan.ts`, `src/utils/catalogAudit.test.ts`.
- **Pendências reais:** Executar `scripts/catalog-health.mjs` e `scripts/check-curated-media.ts` com verificação de rede/imagens no navegador.
- **Próximo passo exato:** Validar carregamento visual real no navegador em Treino B e rodar auditoria de saúde do catálogo.

## Missão E — Criação de fichas para alunos e personais
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Editor rápido, duplicação de fichas/treinos/exercícios, reutilização de modelos, organização de alunos no Espaço do Personal e compartilhamento revisado.
- **Estado inicial:** `TrainerWorkspace.tsx` funcional, porém básico (`window.prompt`, sem modelos reutilizáveis, duplicação rápida, prévia ou exportação PDF).
- **Alterações realizadas:**
  - `src/trainer/planUtils.ts`: helpers `duplicateTrainerSplit`, `duplicateTrainerExercise`, `reorderTrainerSplits`, `clonePlanAsNewStudent`.
  - `src/components/AddExerciseModal.tsx`: opção `"Continuar adicionando"` com contador para inclusão rápida de múltiplos exercícios.
  - `src/trainer/TrainerWorkspace.tsx`: busca de alunos/fichas, criação com escolha de modelo inicial (`Em branco` ou cópia de ficha existente), edição rápida inline (séries, reps, pausa), duplicação de treino/exercício/ficha para outro aluno, reordenação de divisões, botão direto `"Baixar PDF"`, e links de convite com **Copiar**, **WhatsApp** e **Compartilhar**.
  - `src/components/ShareModal.tsx`: suporte a **WhatsApp** e **Compartilhar** nativo além da cópia de link.
- **Arquivos relevantes:** `src/trainer/planUtils.ts`, `src/trainer/planUtils.test.ts`, `src/trainer/TrainerWorkspace.tsx`, `src/components/AddExerciseModal.tsx`, `src/components/ShareModal.tsx`.
- **Testes executados:** `src/trainer/planUtils.test.ts`.
- **Próximo passo exato:** Validar fluxos de personal e aluno no navegador (Perfis 5 e 6) na Onda 3.

## Missão F — Exportação profissional em PDF
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Exportação client-side em A4 com texto selecionável (versão compacta e ilustrada), lazy-loaded sem impactar o bundle inicial, compatível com reimportação pelo TreinoFicha.
- **Estado inicial:** Nenhuma geração de PDF existia no código.
- **Alterações realizadas:**
  - Dependências MIT client-side adicionadas (`jspdf`, `jspdf-autotable`), carregadas exclusivamente por importação dinâmica.
  - `src/utils/pdfExporter.ts`: layout A4 em português com cabeçalho, metadados opcionais (personal, validade, orientações), tabela por divisão separando aquecimento/treino principal, modo compacto e ilustrado (miniaturas verificadas do catálogo), rodapé paginado e garantia de exclusão de cargas realizadas, medidas e fotos privadas.
  - `src/components/ExportPdfModal.tsx`: modal acessível integrado tanto no `TrainerWorkspace.tsx` quanto no menu `"Mais"` da ficha pessoal em `src/App.tsx`.
- **Arquivos relevantes:** `src/utils/pdfExporter.ts`, `src/utils/pdfPlanCodec.ts`, `src/components/ExportPdfModal.tsx`, `src/utils/pdfExporter.test.ts`, `src/App.tsx`.
- **Testes executados:** `src/utils/pdfExporter.test.ts` (texto selecionável, acentuação PT-BR, omissão de carga realizada, modalidades inéditas).
- **Próximo passo exato:** Gerar e inspecionar visualmente PDFs reais no navegador e validar download mobile na Onda 3.

## Missão G — Importação inteligente
- **Estado:** `Implementada, aguardando validação`
- **Objetivo:** Revisão de `workoutParser.ts`, `pdfExtractor.ts`, `ocrPdf.ts` e `ImportModal.tsx`, incluindo reimportação fiel de PDFs gerados pelo TreinoFicha.
- **Alterações realizadas:**
  - `src/utils/pdfPlanCodec.ts` e `src/utils/pdfReader.ts`: embutimento opcional `TFPLAN1:` nos metadados do PDF gerado e leitura segura validada por `validateTrainerPlan`.
  - `src/components/ImportModal.tsx`: detecção automática de fichas geradas pelo TreinoFicha na importação de PDF, preservando técnicas, etapas e variáveis personalizadas sem perda.
- **Arquivos relevantes:** `src/utils/pdfPlanCodec.ts`, `src/utils/pdfReader.ts`, `src/utils/pdfExtractor.ts`, `src/components/ImportModal.tsx`.
- **Testes executados:** Roundtrip completo em `src/utils/pdfExporter.test.ts`.
- **Próximo passo exato:** Testar importação de PDFs reais/sintéticos e OCR no navegador na Onda 3.

## Missão H — Histórico e evolução
- **Estado:** `Não iniciada`
- **Objetivo:** Auditar compatibilidade de unidades, equipamentos e continuidade ao editar/trocar fichas.
- **Próximo passo exato:** Revisar e validar na Onda 2/3.

## Missão I — Arquitetura, sincronização e segurança
- **Estado:** `Não iniciada`
- **Objetivo:** Auditar persistência offline, conflitos, RLS, compartilhamento e orçamento de bundle.
- **Próximo passo exato:** Revisar e validar com testes na Onda 3.

## Missão J — Performance e acessibilidade
- **Estado:** `Não iniciada`
- **Objetivo:** Medir bundle, lazy loading, contraste, foco, área de toque e validar com Axe-core.
- **Próximo passo exato:** Executar na Onda 3 após concluir Onda 2.

## Missão K — Testes reais por perfis de usuários
- **Estado:** `Não iniciada`
- **Objetivo:** Simulação completa dos 10 perfis em Playwright (mobile/tablet/desktop, claro/escuro, offline) com evidências visuais.
- **Próximo passo exato:** Expandir suíte Playwright na Onda 3.

## Missão L — Revisão e publicação
- **Estado:** `Não iniciada`
- **Objetivo:** Revisão independente, PR na `main`, CI verde, verificação no Netlify (`https://treinoficha.netlify.app/`).
- **Próximo passo exato:** Executar ao concluir Ondas 2 e 3.

## Missão M — Documentação e continuidade
- **Estado:** `Em implementação`
- **Objetivo:** Consolidar guias oficiais e manter `docs/ESTADO_DO_PROJETO.md` atualizado.
- **Alterações realizadas:** Criação inicial de `docs/ESTADO_DO_PROJETO.md`.
- **Próximo passo exato:** Atualizar a cada onda e consolidar guias finais na Onda 3/4.

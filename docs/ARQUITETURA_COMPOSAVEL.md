# Motor composável — TreinoFicha

## Objetivo e princípios
Movimento, técnica, estrutura da sessão, condições de término, métricas e metas são conceitos independentes. A técnica conhecida oferece defaults editáveis, não determina o formulário. Uma métrica própria pode ser criada sem alterar código. A prescrição não preenche nem fabrica o resultado realizado.

## Componentes
- metricDefinitions: registro de 37 variáveis incorporadas, definição própria, tipo, unidade, agregação e direção de progresso. Metas exatas, faixas, limite inferior/superior e orientação textual.
- trainingStructure: condições manuais, temporizadas, por meta informada ou falha; etapas de aquecimento, trabalho, recuperação, transição e volta à calma.
- trainingPrescription: resolve compatibilidade com fichas anteriores e configurações por exercício e série.
- exerciseMetrics / measurementInference: seleção, leitura, escrita, inferência conservadora a partir de unidades explícitas, snapshots históricos.
- MetricSelectionEditor / StageEditor / PrescriptionEditor: edição compartilhada entre ficha pessoal e personal. Escolher modo Combinar variáveis livremente, adicionar/remover/reordenar variáveis e abrir Estrutura avançada ou Personalizar alvos de cada bloco.
- MetricRows / StructuredStageLog / HistoricalMetricRows: formulário e leitura de resultados por esquema; campos distintos por bloco/etapa, sem colunas vazias irrelevantes.
- workoutFlow / GuidedWorkout: sequência a partir de grupos consecutivos, séries, etapas e pausas. Confirmação explícita do esforço, recuperação automática com relógio e retorno à ficha.
- metricHistory / ExerciseEvolution: evolução por variável, unidade, contexto e agregação; não mistura kg com N nem valores realizados com metas.

## Persistência
Campos opcionais na versão 3 existente do documento. Valores antigos mantêm campos diretos; novos campos usam mapa metrics com IDs estáveis. Histórico salva definições e metas à época da execução. Cópia pelo personal e compartilhamento preservam prescrições. Novas séries começam vazias; séries/etapas concluídas entram no histórico. Conflitos de rascunho remoto preservam uma cópia arquivada quando substituídos. Não foi criada tabela adicional nem executada alteração destrutiva no Supabase.

## Exemplos de uso (não são prescrições médicas ou de treino)
- Transporte: carga + distância em m + tempo, meta por distância.
- Bicicleta: potência W, cadência rpm, frequência cardíaca bpm, tempo; faixas de meta.
- Natação: distância, braçadas, ritmo em s/100 m; etapas de recuperação.
- Mobilidade: amplitude, tempo, qualidade textual, lado.
- Nova variável: tensão em N, decimal, melhor valor máximo, ou medida própria por texto.
- Série 1 com carga e reps, série 2 com tempo e amplitude, série 3 com etapas de trabalho e descanso, sem criar novas técnicas no código.

## Limites e decisões
20 variáveis por seleção e 20 definições próprias por exercício; 30 séries e 30 etapas por estrutura; tempo máximo por condição 36000s. Limites operacionais para tamanho de documentos e interface. Agrupamento por identificador igual em exercícios consecutivos. A condição por métrica/falha exige confirmação humana: não há sensor integrado. Ritmo em min/km decimal; natação em segundos/100m. O relógio em aba suspensa usa tempo decorrido, mas não garante notificações com app fechado. Inferência textual é conservadora e não conhece todas as fichas; revise os alvos. Presets permanecem para rapidez e retrocompatibilidade.

## Validação e próximos incrementos
Suíte composableTraining.test.ts cobre combinações, overrides, condições, etapas, grupos, sincronização de modelo, snapshots e agregação, importação por unidade e rejeição de esquemas inválidos. e2e-smoke.mjs usa credenciais e REST fictícios. Homologação física e persistência real entre contas independentes ainda precisam de testes controlados. Evoluir biblioteca de modelos reutilizáveis, agrupamentos aninhados, assistente de importação com revisão por campo, comparação longitudinal entre fichas e testes de carga de documentos extensos. Medir performance real em celulares antes de prometer latência.

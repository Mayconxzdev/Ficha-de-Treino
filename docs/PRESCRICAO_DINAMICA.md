# Prescrição dinâmica de exercícios e técnicas

## Modelo único
- Movimento e variação: identidade do catálogo, equipamento e mídia confirmada. Não se altera a execução visual por escolher outra técnica.
- Método: séries tradicionais, pirâmides crescente/decrescente, drop set e mecânico, rest-pause, cluster, bi-set/super-set, série gigante/circuito, isometria, HIIT, Tabata, intervalado, até a falha, cadência, EMOM, AMRAP, myo-reps, GVT, FST-7, método 21 e personalizado.
- Métricas: carga/reps, reps, duração, duração/reps, cardio (tempo, velocidade, distância), carga/duração, assistência/reps, duração/voltas e carga/duração/reps. A regra automática considera o movimento e equipamento; o personal pode sobrescrever explicitamente.
- Alvo por série: tipo (principal, aquecimento, até a falha, redução), repetições, carga prescrita textual, duração e pausa; cadência, lado, grupo, etapas e micropausa.
- Execução: cada série mantém resultado real, RPE/RIR, observações e etapas/lados opcionais. Carga prescrita não se torna carga realizada. A carga anterior continua disponível para reutilização voluntária.

## Como usar
Na ficha pessoal ou no espaço do personal, abra Adicionar exercício > Configurar técnica e alvos ou Editar exercício. Escolha o método; confira as métricas, número de séries (1–30), repetições/tempo, intervalo e alvos individuais. As sugestões iniciais HIIT, Tabata, EMOM, AMRAP, GVT, FST-7 e método 21 são editáveis, não prescrições universais. No editor, o seletor de métrica permite adequar variantes incomuns. A área Prescrição completa apresenta os alvos inclusive no convite e na visualização do personal.

Para grupo bi-set/super-set/série gigante, use o mesmo identificador em exercícios consecutivos da mesma fase. Registre cada exercício. O descanso automático ocorre depois de todos os participantes da rodada estarem concluídos e segue o intervalo do último exercício do grupo. Sem agrupamento explícito, o sistema não adivinha pares.

## Cronômetro
HIIT, Tabata, intervalado, EMOM e AMRAP usam uma sequência de fases calculada a partir dos alvos, inclusive tempos diferentes por rodada. HIIT não inclui pausa final por padrão; Tabata clássico inclui. EMOM conta janelas de 60 s. A posição usa tempo de relógio para resistir à suspensão temporária de ticks. Iniciar outro protocolo ou descanso encerra o anterior. Pause/continue/reinicie na ficha. O relógio **não marca execução nem inventa resultados**. Marque a série apenas se realizou. Mantenha a tela aberta; não há garantia de alerta com navegador fechado ou sistema suspendendo a PWA.

## Importação e compatibilidade
Fichas antigas continuam legíveis por inferência; novos campos opcionais preservam o esquema 3 e não exigem DDL. O personal pode revisar os alvos interpretados ou criar uma técnica personalizada. Importação textual e OCR não entendem todos os layouts: quando faltar recuperação de um protocolo reconhecido, o importador pede confirmação em vez de iniciar um relógio com pausa fictícia. Limite por exercício: 30 séries; divida sequências mais longas. A mídia não é garantida para todo exercício personalizado; sem correspondência verificada, não se deve inventar uma demonstração.

## Evolução
Use dados de séries concluídas; o histórico agora distingue cardio, duração, voltas e assistência, além de carga/repetições. Menor assistência não é uma carga levantada. Distância total e duração podem ser parciais se não forem preenchidas em todas as séries; compare a mesma variante, unidade, protocolo e esforço. Registros detalhados de etapas e lados ficam no diário; a agregação avançada por segmento e lado ainda não substitui uma avaliação profissional.

## Limites conscientes
- O cronômetro EMOM/AMRAP é por exercício, não um construtor de blocos multiexercício com transições automáticas. Circuitos agrupados usam a ordem da ficha e a confirmação manual.
- A estrutura admite métodos combinados por alvos/etapas e orientação personalizada, mas não promete reconhecimento automático de toda técnica, esporte, idioma ou PDF.
- A aplicação registra e organiza a prescrição; não prescreve intensidades, progressões de peso ou limites de esforço sem orientação do profissional.

## Verificação
`src/utils/trainingPrescription.ts` centraliza regras; `intervalSchedule.ts` define a sequência; `PrescriptionEditor`, `PrescriptionSummary`, `SetTracker` e `SharedSetRows` reutilizam a interpretação. `trainingPrescription.test.ts` cobre a ficha de referência, métricas, recuperação, grupos, histórico, importação e compartilhamento. `scripts/e2e-smoke.mjs` inclui a criação/edição no personal com dados fictícios e os três protocolos em viewport estreito.

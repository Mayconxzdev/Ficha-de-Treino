# Auditoria V6 — Alunos, profissionais e fichas reais

Estado desta auditoria: atualização incremental do TreinoFicha React/Vite/Supabase. O foco é preservar a experiência rápida da ficha e testar com perfis distintos, sem substituir dados existentes. As verificações automatizadas **não** substituem homologação presencial com personal, especialmente biomecânica, técnica de execução e permissões de dados sensíveis.

## Perspectivas e cenários

| Perspectiva | Entrada | Expectativa | Teste / limitação |
|---|---|---|---|
| Aluno iniciante | ficha A full-body escrita | importar, ajustar carga em cada série | `personaMatrix.test.ts`; instrução técnica pode exigir revisão |
| Aluno com ficha PDF de personal | aquecimento, principal, HIIT e tempo | detectar séries e etapas, não perder aquecimento | testes do `workoutParser`; PDF imagem/escaneado não é OCR |
| Atleta de força | 5×5, pausas longas | manter séries independentes e descansar | testes de parser, acompanhamento existente |
| Hipertrofia | pirâmide, GVT, FST-7, myo-reps | registrar cada série/etapa sem somar incorretamente | `catalogAudit.test.ts`, `setTracking` |
| Mobilidade e isometria | bastão, prancha, tempos | segundos em vez de exigir kg | `personaMatrix.test.ts`, `SetTracker` |
| Condicionamento | Tabata, HIIT, EMOM, AMRAP | ciclos, tempo e metas distintos | parser; intervalos complexos ainda exigem conferência |
| Personal com aluno A e B | fichas próprias para cada aluno | independência de exercício e progresso | `planUtils.test.ts`, tabela `trainer_plans` com RLS |
| Personal que também treina | abrir espaço do personal | não substituir seu próprio diário | Studio separado do `treino_diary` |
| Aluno recebe convite | link e Google | preview antes do aceite; preservar sessões/medidas antigas | `accept.ts` e teste de domínio; validação E2E com duas contas pendente |
| Treinador com conta errada | link restrito a email | rejeição de aceitar com email divergente | autenticação no serviço; smoke/validação E2E pendente |
| Usuário sem internet | PWA instalado | registro local, sincronizar ao reconectar | testes PWA anteriores; requer teste físico de conflito |
| Usuário recebe exercício desconhecido | nome não catalogado | exibir nome da ficha sem mostrar animação inventada | testes negativos de catálogo |

## Problemas reais encontrados

1. O antigo onboarding iniciava com uma ficha modelo completa, mesmo para um iniciante que queria começar vazio. A V4 já ajustou a entrada em duas escolhas. A V6 preserva isso.
2. Não existia uma coleção de fichas próprias do profissional: convidar alguém para editar a ficha do aluno não equivale a criar dez fichas para dez pessoas. A V6 separa `trainer_plans` (conteúdo do coach) e `treino_diary` (dados do aluno).
3. Catálogo amplo não significa mídia correta. Correspondência de visual exige equipamento explícito; divergência impede fallback. Exercícios personalizados podem não possuir mídia verificada.
4. Técnicas de treino não são todas “3×10”: foi ampliado o enum de registro sem inventar equivalência entre séries, etapas e circuitos. Alguns protocolos precisam observações individuais.
5. A lógica de UI e persistência se acumulou em `App.tsx` após versões anteriores. O Studio e a adoção de convites foram separados em componentes e módulos lazy para evitar carregar fluxo de profissional no treino diário.
6. O Supabase possui alertas herdados de `SECURITY DEFINER` (`treino_site_sync` e `rls_auto_enable`). **Não** removê-los cegamente: o primeiro pode atender ao site antigo. Diagnóstico e migração de consumidores primeiro.

## Fluxo profissional sem sobrescrever o aluno

- O profissional abre **Personal**, cria uma ficha por aluno, edita treinos A, B, C, F etc., ou importa PDF/texto.
- A ficha é salva na conta do profissional sob RLS por `coach_id` com revisão otimista, sem gravar nas linhas de outros usuários.
- Para enviar, cria um convite com token aleatório cujo SHA-256 fica no banco. Pode opcionalmente vincular a um e-mail Google; links possuem expiração e revogação.
- Quem recebe vê primeiro a proposta, sem precisar de conta para visualizar. Para adicionar à conta, precisa autenticar com Google e confirmar; as sessões concluídas e as medidas antigas são preservadas.
- Acompanhamento contínuo de progresso do aluno continua por **Compartilhar** da conta do aluno, com dados e prazo explicitamente autorizados. O convite de ficha não concede vigilância automática sobre medidas ou fotos.

## Regras de integridade

- Treinos individuais por usuário; RLS com `auth.uid()` nos planos de coach. Aceitar proposta não dá ao coach direitos de edição direta sobre o diário do aluno.
- Revisão (`revision`) exigida nos updates para evitar sobrescrita silenciosa por dois dispositivos. Em conflitos, alertar o usuário.
- IDs de exercícios e divisões renovados na cópia do coach para o aluno, impedindo que o mesmo ID gere progresso cruzado.
- Preservar medidas, fotos e sessões finalizadas ao substituir a ficha. Não migrar “carga em andamento” de exercícios antigos para outros por coincidência de nome.
- PDF sem texto selecionável não é interpretado como se contivesse prescrições reconhecidas. Confirmar visualmente equipamentos e técnicas antes de usar.
- Sem chave de administrador no navegador. Edge Function é servidor; cliente só usa publishable key.

## Fontes de exercícios e mídia

- Catálogo principal em PT-BR com orientações específicas e IDs estáveis.
- Consulta complementar a `yuhonas/free-exercise-db`, licença Unlicense; atribuições e URLs devem ser revisadas ao publicar mídia.
- Não importar automaticamente produtos com restrições comerciais (ex.: tiers gratuitos de ExerciseDB), nem prometer que toda foto estática é vídeo contínuo.
- Instruções de treino são explicativas e precisam respeitar prescrição do profissional e limitações individuais. Divergência de nome/equipamento: “não conferido” em vez de mostrar movimento errado.

## Arquitetura — fronteiras

- `src/trainer/planUtils.ts`: regras puras de criação, divisão, clonagem e aceitação.
- `src/trainer/trainerApi.ts`: acesso Supabase por usuário com CAS/revision e emissor de convite.
- `src/trainer/TrainerWorkspace.tsx`: UI de múltiplos alunos; carrega somente quando solicitada.
- `src/trainer/TrainerOfferPage.tsx`: preview público e fluxo de aceite.
- `src/trainer/accept.ts`: commit autorizado ao diário do aluno, com backup do histórico.
- `supabase/functions/training-offer/index.ts`: valida token, e-mail ao aceitar e expiração.
- `src/utils/workoutParser.ts`: parser de prescrições e seleção conservadora de mídia.
- `src/utils/setTracking.ts`: estratégias de séries por método.
- `src/components/ExerciseDetailPanel.tsx`: descrição e movimento; manter compartilhado entre aluno, personal e links.

## Pendências de homologação (não confundir com testes aprovados)

- Teste real no Netlify com **dois logins Google distintos**, um deles vinculado a convite por e-mail.
- Sessão PWA real em Android com interrupção de internet e tentativa concorrente de edição no PC.
- Comparação visual e técnica por profissional de exercícios menos comuns, incluindo sinônimos regionais.
- Inventário completo de dependências e mídia externa antes de uso comercial de catálogos complementares.
- Investigação de alertas de funções antigas com prévia de todos os consumidores para eliminar privilégio indevido sem regressão.
- Modo calendário/fases/macrociclo multi-semana mais estruturado, se o personal precisar de programação profissional além de fichas independentes.
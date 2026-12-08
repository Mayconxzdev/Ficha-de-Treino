# Studio do personal — operação e validação

## Fluxo simples

1. Aluno acessa o TreinoFicha com Google e escolhe **Importar ficha** ou **Criar ficha**. A conta não recebe automaticamente a ficha de outra pessoa.
2. Profissional também entra com Google e abre **Personal** no topo do aplicativo.
3. Cria uma ficha por aluno, adiciona uma divisão ou exercícios do catálogo, ajusta séries/métodos, ou importa texto/PDF com texto selecionável. Os nomes de exercícios não identificados são mantidos sem demonstrativo automático.
4. Uma gravação com revisão de versão salva a ficha na conta do profissional. Ela **não** modifica dados do aluno.
5. O profissional gera um convite de 30 dias, opcionalmente restrito a um endereço Google. Pode revogá-lo quando quiser.
6. O aluno abre a prévia por link mesmo sem login; para adotar a ficha, entra com Google e confirma a substituição. Registros de treinos concluídos, medidas e fotos continuam no histórico. Os pesos do treino anterior que ainda não foram finalizados são arquivados como dados históricos da ficha anterior, não misturados à ficha nova.
7. Se desejar acompanhamento contínuo pelo profissional, o próprio aluno gera um segundo compartilhamento de **Acompanhamento**, com prazo e permissões explícitas. Entregar uma ficha **não** habilita visualização automática do corpo ou das cargas do aluno.

## Esquema e segurança

- Migração: `supabase/migrations/20261208_trainer_workspace.sql`.
- Tabelas: `trainer_plans` (cada `coach_id` tem seu registro JSON, revisão, nome do aluno e e-mail opcional) e `trainer_plan_offers` (convite assinado com hash SHA-256, validade e revogação).
- Ambas habilitam RLS por `coach_id = auth.uid()` e permissões de escrita exclusivamente `authenticated`. A função pública `training-offer` valida token e origem; o aceite exige JWT de usuário real e confere o destinatário quando informado. A função não edita o diário do aluno: o próprio usuário o atualiza sob as políticas do `treino_diary`.
- A chave `service_role` só é usada pelo serviço server-side no ambiente Supabase. O frontend carrega somente a chave publicável.
- A atualização do diário usa `revision` e `SELECT ... WHERE revision = ...`, impedindo sobrescrita silenciosa quando houve alteração concorrente.
- O conteúdo dos convites é legível para quem possui o link completo enquanto ele existir; não compartilhe os links com terceiros.

## Matriz de verificação

| Caso | Evidência | Status |
|---|---|---|
| Plano de dois alunos não reusa ID | `planUtils.test.ts` | Automatizado |
| Aluno recebe nova ficha sem perder medidas/sessões | `planUtils.test.ts` | Automatizado |
| Dados não finalizados são arquivados antes da troca | `planUtils.test.ts` | Automatizado |
| Exercício com aparelho divergente não mostra demonstração falsa | `catalogAudit.test.ts`, `diverseRoutines.test.ts` | Automatizado |
| Texto real de personal com A, B, C, HIIT, Cluster, pirâmides | testes do parser e `personaMatrix.test.ts` | Automatizado |
| Profissional com outra conta não lê o registro | transação SQL, com rollback | Verificado |
| Token errado, ausente e Origin inválido | workflow `trainer-offer-smoke.yml` | Verificado |
| Login Google, aceitar oferta e cronômetro PWA | teste no navegador físico com duas contas | **Pendente** |
| Revisão técnica de execuções de exercícios especiais | profissional habilitado | **Pendente** |

## Alertas legados a não silenciar

O diagnóstico anterior do Supabase mostrou alertas de `SECURITY DEFINER` em `treino_site_sync` e `rls_auto_enable`. Nenhum deles integra as novas tabelas, mas uma integração antiga pode depender de `treino_site_sync`; não retirar acesso sem inventariar consumidores do site antigo. O banco do aluno original deve permanecer intacto em todas as migrações do Studio.

## Limites do produto

- Fichas para múltiplos alunos e convites individuais estão implementados. Calendário macrocíclico multi-semanal, pagamentos, prescrição clínica, sistema de mensagens e relatório profissional avançado **não** são pressupostos como existentes.
- PDF escaneado (apenas imagem) exige transcrição. Nenhum catálogo gratuito garante mídia adequada para todas as variações; usar instrução textual revisável quando faltar fonte exata.
- O profissional é responsável pela adequação de exercícios e intensidade à pessoa. O aplicativo facilita registro e compartilhamento, não substitui avaliação individual.
# Meu Treino V20 — Integridade e recuperação dos pesos

## Diagnóstico (15/12/2026)

Relato real: pesos informados numa semana pareciam desaparecer quando o usuário retornava na semana seguinte. O código anterior mostrava **três situações diferentes**:

1. **Apenas digitar não conclui uma série**. `createWorkoutSession` não grava sessão sem série/etapa efetivamente concluída. Portanto, cargas não marcadas ficam no progresso atual e não necessariamente no histórico de séries concluídas.
2. **Checkpoint tardio**. O estado era salvo no navegador após um debounce de 200 ms e a tentativa durante `pagehide` podia terminar quando o navegador já estava encerrando. Não existe garantia de conclusão de transações assíncronas após fechar o app.
3. **Troca de ficha-modelo**. `shouldArchiveOnSwitch` ignorava pesos e repetições digitados se nenhuma série estivesse marcada, podendo descartar o rascunho sem arquivamento.

Essas são **causas reproduzíveis identificadas no código**; não demonstram, sem acesso ao aparelho/backup original, qual delas causou a perda particular da semana passada.

### Evidência remota preservando a privacidade

Uma consulta de **somente leitura e agregada** ao banco conectado encontrou 7 diários, 15 campos de carga em sessões no intervalo de 07–14/12 e 22 campos de carga no progresso atual. São totais de várias contas. Nenhum identificador, nome, carga individual, foto ou documento pessoal foi exportado pela auditoria. Não é correto atribuir os totais a uma pessoa específica.

## Correções na branch `feat/v20-integridade-cargas-e-recuperacao`

- **Checkpoint antes de pintar a tela:** `App.tsx` faz o checkpoint síncrono em localStorage no commit de estado do React (`useLayoutEffect`), seguido do espelho transacional em IndexedDB; sem depender do atraso de 200 ms. A cópia ainda pode falhar se não houver quota/armazenamento, o que é sinalizado.
- **Rascunho é dado real:** a troca de ficha preserva as cargas, repetições e observações digitadas, ainda que nenhuma série tenha sido marcada concluída.
- **Snapshots limitados:** IndexedDB esquema 2 mantém até 21 pontos de recuperação por conta, preservando cópias quando muda o dia, a ficha ou quando indicadores de dados diminuem. A cópia atual e o ponto de recuperação fazem parte da mesma transação; nenhum desses pontos transforma rascunho em treino concluído. A exclusão de conta também limpa esses pontos.
- **Busca sem alteração:** Eu → Minha evolução → **Encontrar pesos antigos e rascunhos** pesquisa sessões, progresso da ficha, fichas arquivadas, snapshots locais e chaves legadas da mesma conta (`ficha_diary_v3`, `ficha_progress_v2`, `ficha_plan_v2`).
- **Restauração conservadora e confirmada:** somente preenche `loadKg` vazio da ficha **atual**, se ID, nome, exercício e equipamento forem compatíveis entre a cópia e a ficha atual. Não muda cargas já preenchidas, nem séries marcadas, fichas, sessões ou fotos. É possível baixar o JSON da cópia para conferência.
- **Compatibilidade de testes:** o ensaio `e2e-smoke.mjs` não tenta abrir a versão antiga do IndexedDB depois do upgrade.
- **Testes:** regressões das regras de arquivamento, identificação de cargas antigas e isolamento das chaves legadas; Playwright reproduz peso digitado sem concluir, offline, reload, busca de recuperação e cenário de semana seguinte.

## Como investigar pesos antigos com segurança

1. **Não limpe os dados do navegador**, não desinstale o PWA e não apague a conta. Use o aparelho e o perfil de navegador em que os pesos foram informados, se disponíveis.
2. Faça backup do estado atual por **Eu → Backup e sincronização** e guarde a cópia de maneira privada. JSON contém dados pessoais e não deve ser anexado a issues públicas.
3. No preview V20 aprovado, abra **Eu → Minha evolução → Encontrar pesos antigos e rascunhos**, pesquise o exercício e confira a origem de cada valor: sessão concluída, apenas digitado, ficha arquivada, snapshot ou dado legado.
4. Faça download da cópia antes de qualquer recuperação. Se houver campos vazios compatíveis, escolha o ponto de recuperação e use a ação **Recuperar campos vazios**, que exige confirmação.
5. Se os registros só existirem em outro aparelho, exporte o backup desse aparelho e use o processo explícito de importação/mesclagem após conferir a identidade da conta.
6. Valores que nunca foram efetivamente gravados, ou cujo único armazenamento foi apagado e não possui backup, não podem ser reconstruídos com precisão. **Não inventar cargas**.

## Restrições e limitações honestas

- Os históricos locais são exclusivos do aparelho/origem. Um navegador pode remover dados do site; checkpoints não substituem backup privado restaurável.
- O fluxo remoto principal ainda utiliza `treino_diary` JSONB com revisão otimista; a estrutura normalizada V19 está criada mas o cliente ainda não usa sincronização por operações. **A V20 completa precisa de uma migração transacional com reconciliação e backup restaurado previamente**, sem dual-write não atômico.
- Não houve alteração em dados reais, RLS, Edge Functions, R2 nem DNS de produção nesta missão. O preview de produção permanece Netlify/V19. Não promover a branch até a suíte de navegador e testes em dispositivos reais serem aprovados.
- A autorização/licença das mídias é afirmada pelo mantenedor do projeto e não foi alterada por estas correções. Nenhum arquivo de mídia foi modificado.
- Um teste sintético de reload/offline não garante durabilidade absoluta diante de falha de hardware, quota esgotada, desinstalação do PWA ou exclusão manual de armazenamento.

## Gates de aceitação

- [ ] Lint, tipos, testes unitários, build, verificações PWA, bundle, mídia e RLS aprovados.
- [ ] Playwright: regressão de pesos digitados sem marcar; retornar uma semana depois; recuperar campo vazio sem sobrescrever carga nem completar série.
- [ ] Playwright: conta isolada, mesclagem remoto/local e testes de navegação existentes.
- [ ] Playwright: 2.227 demonstrações divididas em dois shards; 0 falhas nos dois.
- [ ] Teste autorizado em dois dispositivos físicos, com offline/reconexão e retorno após reiniciar.
- [ ] Backup administrativo cifrado e restauração real isolada comprovados antes da migração normalizada.
- [ ] Preview isolado V20 publicado e homologado; DNS `meutreino.cv` intocado até aprovação.
- [ ] Tráfego e quota mensal gratuitos verificados antes de qualquer implantação custosa.

## Roadmap posterior — não confundir com escopo já entregue

1. Transações locais por entidade e fila de operações idempotentes (não somente snapshots completos).
2. Normalização incremental com deduplicação, replay e tombstones, mantendo migração reversível.
3. Teste de concorrência real em contas e aparelhos independentes.
4. Motor de progressão explícito, prescrição composável e UX de referência das cargas anteriores.
5. Catálogo canônico e auditoria biomecânica de demonstrações, com mídia autorizada e offline.
6. Hosting otimizado, backup e observabilidade sem depender de serviços pagos.

A **resolução da perda histórica específica** depende de encontrar uma cópia anterior confiável; a **prevenção de novos incidentes** depende também da homologação física e da sincronização incremental completa.

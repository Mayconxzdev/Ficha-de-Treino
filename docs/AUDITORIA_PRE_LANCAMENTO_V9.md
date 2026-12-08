# TreinoFicha — auditoria independente e plano de lançamento comunitário

**Data da revisão:** 08/12/2026  
**Aplicativo:** https://treinoficha.netlify.app  
**Repositório:** https://github.com/Mayconxzdev/Ficha-de-Treino  
**Escopo:** experiência de alunos e personais, código V8, persistência e segurança do Supabase, PWA, licenças, custos do plano gratuito, referências concorrentes e cenários de teste.  
**Importante:** a análise distingue observações de código e banco, testes automatizados e comportamentos que **ainda não foram comprovados no navegador com contas reais**. A leitura do dashboard Netlify está disponível, mas o controle interativo da sessão autenticada não estava disponível nesta conversa.

## 1. O produto em uma frase

**O TreinoFicha é um caderno de treino digital e gratuito: o aluno importa ou monta a ficha, vê a carga e as repetições anteriores, registra as séries em segundos e acompanha a evolução; o personal cria e compartilha planos sem assumir controle dos dados privados do aluno.**

O uso acontece no site/PWA hospedado, com login Google e dados privados, **sem exigir GitHub, conhecimentos de programação ou pagamento**. O código-fonte aberto viabiliza transparência, contribuições e continuidade do projeto. Não é uma plataforma de prescrição médica, dieta, pagamentos, anúncios, redes sociais ou administração completa de academias.

## 2. Como a auditoria foi realizada

1. Leitura direta do repositório na branch `main` (V8, commit `9a27fac`), incluindo os principais componentes React, domínio de fichas, importador PDF, editor, demonstrador visual, SetTracker, diário, treinador, OAuth, compartilhamentos, PWA, testes e rotinas GitHub Actions.
2. Inspeção do projeto Supabase, RLS, índices, políticas, funções com `SECURITY DEFINER`, Edge Functions, tamanho agregado e contagens **sem copiar fichas reais para logs**.
3. Leitura da página de overview Netlify conectada; o dashboard indicava projeto público e deploys anteriores. Seu conteúdo disponível pode estar desatualizado e **não comprova que todos os modais foram navegados ou que o último commit está Published**.
4. Pesquisa de referências oficiais e comunidades sobre Hevy, openGym, wger, Liftosaur, GitHub, IndexedDB/PWA, Netlify, Supabase e LGPD.
5. Correção concreta em branch de QA V9: mesclagem em nuvem que marcava dados como sincronizados cedo demais; endurecimento da função interna de RLS; proteção de orçamento de JS inicial; clareza do backup JSON sem fotos. Testes CI são a evidência, não uma homologação com pessoas reais.

## 3. As telas e modais essenciais — manter simples

| Tela/fluxo | O que um usuário precisa conseguir | Encontrado no código | Verificação restante |
|---|---|---|---|
| Entrada Google | Entrar e retomar conta de onde parou | Existe OAuth e chave Supabase pública; proteção por conta | Teste com 2 contas reais e troca de conta |
| Primeira ficha | Escolher **Importar** ou **Criar** sem receber ficha pessoal de outro usuário | Onboarding V8 implementado | Teste do zero, recarregar e retomar |
| Importar PDF | Importar PDF textual, revisar, ajustar exercícios incertos e confirmar | PDF.js sob demanda, parser, aviso para correspondência visual incerta | PDFs brasileiros com colunas/tabelas/abreviações; imagem escaneada ainda não é OCR |
| Criar manualmente | Treinos A..Z, nomes, exercícios, equipamento, séries/tempo, descanso | Editor de divisões e exercícios, catálogo PT-BR e externo | Fluxo no celular usando teclado de uma mão |
| Ficha em academia | Marcar séries, kg e repetições; ver execução; cronômetro | SetTracker por série, painel de execução e PWA | Medir rapidez real e acessibilidade |
| Peso do último treino | Mostrar na linha de exercício e reutilizar com um toque, sem modificar histórico | “Último treino” e “Usar cargas anteriores” já implementados | Variações da mesma máquina e treino A vs. treino B |
| Técnicas especiais | Pirâmide, drop, cluster, HIIT, aquecimento, tempo e falha | Dados e campos existentes | Agrupamentos efetivos de supersets, unilateral esquerda/direita e RIR requerem validação/adaptação |
| Evolução | Data, cargas, séries, correções, gráficos básicos, medidas e fotos | Histórico e medidas por data existem | Sequências de meses; exportação também das fotos |
| Compartilhar sem login | Mostrar a mesma ficha, sem editar nem lançar cargas | Link de acesso por token e visualização compartilhada | Testar em janela anônima, expirado e revogado |
| Personal com login | Editar **somente** a ficha autorizada pelo aluno | Convite por e-mail Google, verificação servidor | Teste real com 2 contas; conflito ao editar durante sessão |
| Personal com vários alunos | Criar fichas independentes, enviar convite, aluno adotar se quiser | Workspace + plano/convite em tabelas isoladas | Homologar envio/adoção e negação de acesso cruzado |
| PWA Android/iOS | Instalar, marcar offline, retomar depois | Manifest, worker, armazenamento local e relógio por prazo | Dispositivos reais e perda de conexão na troca de conta |
| Backup | Restaurar ficha/histórico sem perder fotos | JSON funciona; fotos privadas são **separadas** | Backup central independente e teste de restauração completo |
| Exclusão da conta | Apagar dados e fotos a pedido do titular | **Não identifiquei fluxo de autoexclusão completo** | Implantar mecanismo autenticado e confirmável |

### Regra de UX do MVP

A tela principal deve mostrar **o que fazer hoje, qual peso foi feito na última vez e como marcar esta série**. Opções extras ficam recolhidas. Nunca exigir navegar por três modais para registrar uma série. O guia de execução mostra **exatamente o exercício prescrito**, seus passos verificáveis e um aviso de ausência de mídia quando necessário, sem inventar variações.

## 4. Problemas reais e riscos técnicos encontrados

### P0 — antes de divulgar para muitas pessoas

**P0-A. Backups externos e restauração verificada.** O Supabase Free não fornece downloads de backups automáticos. O JSON do aluno não contém bytes de fotografias; base de dados e objetos do Storage devem ser protegidos separadamente. Definir armazenamento privado **cifrado**, retenção, restauração de amostra e custos. **Não colocar backups de dados pessoais como GitHub Actions Artifacts em repositório público.**

**P0-B. Função legada pública privilegiada.** O banco tinha duas funções `SECURITY DEFINER` com `EXECUTE` por usuários externos. A função interna `public.rls_auto_enable()` foi corrigida na V9: `anon` e `authenticated` não podem mais invocá-la, mas o dono do banco pode. A função `public.treino_site_sync(...)` **continua com acesso `anon`**, protegida por segredo legado, e ligada ao ambiente antigo de Sites (`treino_internal.site_diary` tem 1 registro). Não cortar sem migrar/desativar o consumidor antigo. Planejar cópia e desativação segura da API legada, confirmando não haver dependências, e então revogar `anon` ou trocar por endpoint com autenticação apropriada.

**P0-C. Sincronização confiável.** O hook `useCloudDiary` marcava um resultado de **mesclagem** como salvo no remoto antes de fazer o upload. Corrigido na V9 e coberto por teste. Continuar com teste verdadeiro A/B: dois dispositivos, modo avião, mudanças simultâneas e sinalização de erro/estado pendente. O código ainda pode criar uma sessão “Recuperado durante a mesclagem” para preservar marcações conflitantes; essas entradas precisam ser apresentadas como **rascunho recuperado**, não necessariamente como um treino voluntariamente finalizado.

**P0-D. Direitos do titular e transparência.** Explicar o uso de dados e fotografias, compartilhar/revogar, retenção, exportação **incluindo fotos**, e solicitação de exclusão da conta/dados. Os dados corporais podem demandar cuidados adicionais. Manter políticas de acesso por UID e testar isolamento de personal/aluno/visitante. Evitar dados pessoais em logs/analytics.

**P0-E. Testes completos com contas reais.** 91+ testes de lógica e build PWA são bons, mas não provam login real/Netlify publicado, importação real, upload de foto, edição do personal, offline, exportação/restauração ou usabilidade no celular. Precisa de homologação com dados fictícios e **duas contas Google** antes de anunciar “sem perda”.

### P1 — melhorar durante beta fechado

**P1-A. Banco local:** `localStorage` é síncrono e o app grava diversas cópias do mesmo diário em cada mudança. Migrar gradualmente para IndexedDB com versionamento e transação, chave por conta, migração automática dos dados legados e testes de queda de energia/aba fechada; só remover chaves antigas após migração e backup. O status visível deve distinguir “salvo neste celular”, “aguardando envio” e “salvo na nuvem”.

**P1-B. Crescimento do histórico:** hoje o Supabase recebe um documento JSONB inteiro por usuário. Simples para começar, mas pouco eficiente conforme aumenta número de sessões e concorrência. Sem refatorar tudo de uma vez: primeiro medir tamanho e frequência de upload, depois extrair `workout_sessions` e `session_sets` em tabelas normalizadas, com migração para preservar IDs e histórico.

**P1-C. Importador:** PDF textual funciona parcialmente; PDFs escaneados não têm OCR. Adicionar teste de layout de ficha brasileira e confirmação humana, com correspondência exata de exercício/equipamento. OCR local opcional e carregado só quando necessário, após medir peso de download e precisão.

**P1-D. Catálogo:** manter fonte fixa `free-exercise-db` e curadoria PT-BR. Dedupe pelo ID canônico + equipamento + variação **conferida**. Incluir apenas conteúdo de terceiros com licença verificável (mídias/GIFs separadas do código). Não prometer que todos os GIFs têm licença aberta ou execução perfeita.

**P1-E. Observabilidade simples e privada:** guardar métricas técnicas agregadas de erros não sensíveis, falhas de sincronização e web vitals; não contratar plataformas externas sem necessidade. Adicionar budget CI (na V9) para impedir que o leitor de PDF entre no bundle inicial.

**P1-F. Fluxo do personal:** validar se, ao enviar proposta, o aluno consegue visualizar sem conta, aceitar após entrar com Google, preservar seus dados antigos e opcionalmente autorizar acompanhamento. Contas distintas não podem editar cargas concluídas do outro. Evitar CRM e cobrança.

### P2 — após receber pessoas reais

Filtros de histórico por mesmo treino vs. qualquer treino, notas persistentes por exercício, indicação de recordes pessoais, marcações separadas de lado direito/esquerdo quando prescritas, supersets realmente **vinculados entre exercícios** em vez de apenas uma etiqueta, importação opcional de Strong/Hevy/FitNotes, avaliações de acessibilidade e melhor histórico de desempenho. Tudo opcional e sem complicar a tela de treino.

## 5. Comparação externa: boas ideias e coisas para não copiar

| Referência | Aprender com | Evitar no TreinoFicha |
|---|---|---|
| Hevy | Histórico por série, preencher valores anteriores, compartilhar rotina sem levar cargas do criador | Feed social, rankings, gamificação invasiva, monetização |
| openGym | PWA offline, importadores, exportação, avisos visíveis de fila de sincronização | Infra self-hosted completa, apps nativos paralelos antes de estabilizar PWA |
| wger | Modelo aberto de catálogo e organização de exercícios | Nutrição, gestão de academia e dezenas de serviços |
| Liftosaur | Prescrições avançadas e registro de progressão | Linguagem de scripts para quem só quer anotar cargas |
| Comunidades Reddit | Pedidos recorrentes de UX rápida, últimas cargas, notas permanentes, RIR e unilateral | Seguir cada pedido indiscriminadamente; primeiro validar necessidades |

Hevy: https://help.hevyapp.com/hc/en-us/articles/34953501503895-How-to-Share-Workouts-and-Routines-in-Hevy
openGym: https://github.com/JoshuaMarkle/opengym
wger: https://github.com/wger-project/wger
Liftosaur: https://github.com/astashov/liftosaur
Exemplos Reddit: https://www.reddit.com/r/Hevy/comments/1lt75gt/ ; https://www.reddit.com/r/Hevy/comments/1xhiu3a/

**Licenciamento:** não incorporar código de projeto AGPL num repositório MIT sem analisar as implicações. Inspirar-se na experiência não significa copiar código/mídias.

## 6. Evidência objetiva de arquitetura/performance (não estimativa)

No build V8 verificado pelo GitHub Actions, os principais arquivos gerados foram:

| Arquivo | Tamanho bruto | Observação |
|---|---:|---|
| Entrada `index-*.js` | 564,91 kB | gzip 162,45 kB, carregado inicialmente |
| `App-*.js` | 87,03 kB | gzip 23,72 kB, importado sob demanda após autenticação |
| CSS `index-*.css` | 59,81 kB | gzip 10,23 kB |
| `pdfExtractor-*.js` | 443,58 kB | gzip 133,51 kB, sob demanda |
| `pdf.worker.min-*.mjs` | 1.271,91 kB | separado do fluxo principal |

A V9 inclui verificação automática de teto de tamanho do JS inicial e CSS, e exige que o leitor PDF esteja em chunk separado. Isso **não equivale a medir métricas de campo** como LCP/INP e nem garante velocidade em aparelhos básicos. Recomendo Lighthouse com modo celular e simulação de rede lenta, além de Chrome Android real.

Pontos de modularização a fazer de modo incremental: `src/App.tsx` (~1.161 linhas V8), `src/utils/workoutParser.ts` (~925), `src/utils/exerciseInterpreter.ts` (~655), `src/data/exerciseCatalog.ts` (~1.797, principalmente dados estáticos). Não quebrar catálogos em microserviços; extrair regras de domínio, estado e componentes sem duplicação. **Tamanho de arquivo sozinho não prova lixo.**

## 7. Matriz de aceite — perfis e tarefas verificáveis

| Pessoa e cenário | O que deve acontecer | Evidência hoje |
|---|---|---|
| Primeira visita sem Google | Consegue ver proposta compartilhada, mas não criar histórico privado | Fluxo implementado; teste real pendente |
| Novo usuário Google | Escolhe importar/criar; não vê ficha pessoal de outro | Regra implementada; e2e pendente |
| Aluno com PDF bem formatado | Prévia A/B/C e revisão antes de salvar | Parser com testes; amostra real ampla pendente |
| Aluno com PDF escaneado | Mensagem amigável e entrada manual, nunca importação falsa | Fallback implementado |
| Aluno alternando barra/halter | Mídia e instruções da variação exata, sem sobrescrever histórico | Regras e testes unitários; revisão humana pendente |
| Pirâmide de 12–10–8 | Guarda carga e reps por série, mostra próxima vez | Dados/testes existentes; uso real pendente |
| Isometria/mobilidade | Duração ou reps conforme prescrição, sem pedir peso errado | Regras V8; teste por rotina pendente |
| Supersérie e unilateral | Pares de exercícios e lados separados quando prescritos | **Parcial**: rótulos/métodos não modelam toda a relação |
| Celular sem internet | Salva alterações locais, avisa estado, reconcilia depois | Implementado, erro crítico corrigido na V9; e2e offline pendente |
| Dois aparelhos com alterações | Não descarta dados nem inventa treinos concluídos | CAS existe; cenário dos rascunhos concorrentes pede revisão |
| Personal com três alunos | Fichas separadas, convites distintos, sem enxergar fotos por padrão | RLS testada, e2e de convite pendente |
| Visita com link expirado | Bloqueia e não divulga dados | Smoke de token inválido passou; expiração real pendente |
| Aluno revoga autorização | O personal perde acesso imediatamente | Regra no servidor, teste real pendente |
| Avaliação com 4 fotos | Salva com data, pode consultar e exportar imagens | Upload/histórico implementados; backup real das fotos pendente |
| Exclusão de conta | Apaga dados, convites e fotos com confirmação | **Não pronto** |
| PWA Android e iPhone | Instala, abre, retoma e atualiza sem apagar treino | Build PWA aprovado, aparelhos reais pendentes |

### Critérios de 'pode divulgar publicamente'

- [ ] Backup externo cifrado do Postgres e dos objetos privados, com **restore de teste** documentado.
- [ ] Encerrar ou isolar o RPC legado `treino_site_sync` sem quebrar o Site antigo.
- [ ] Excluir conta/dados/fotos de forma autônoma ou por processo público e verificável.
- [ ] Passar nos cenários de duas contas e dois dispositivos **sem perda**.
- [ ] Passar importação, cadastro manual, histórico, imagens e convites em celular real.
- [ ] Garantir restrição de RLS/convites/token, política de privacidade e licença das mídias.
- [ ] Confirmar deploy `Published` do commit testado e monitoração de quotas Netlify/Supabase.

**Se esses itens ainda não estiverem concluídos, divulgar como 'beta gratuito em testes', não como produto totalmente homologado.**

## 8. Arquitetura ideal — manter uma aplicação, não construir uma plataforma gigante

```text
Navegador/PWA TreinoFicha (React + Vite)
  ├── Interface aluno: ficha, séries, histórico, medidas
  ├── Interface personal: fichas independentes, convites
  ├── Domínio: Exercise, WorkoutPlan, WorkoutSession, SetEntry
  ├── Catálogo: PT-BR curado + base aberta fixada + licença/proveniência
  └── Camada offline: IndexedDB + outbox por conta + estado de sync
                             │
                             ▼
Supabase: Auth Google, RLS, PostgreSQL, Storage privado, Edge Functions
                             │
                             └── Backup privado cifrado fora do projeto

GitHub: CI + revisão de PR + Dependabot + testes/QA, sem auto-merge
Netlify: preview para revisão, publicação apenas de main aprovada
```

Mudanças no banco devem ser feitas por migrações versionadas, com teste de reversibilidade e reconciliação do histórico. Preferir processo gradual em vez de reescrever toda a aplicação de uma vez. Melhorar a manutenção **sem acrescentar outra API paga, um microserviço ou um agente de IA no caminho crítico.**

## 9. Operação gratuita e longevidade

A documentação Netlify informa plano Free com **300 créditos/mês e 15 créditos por deploy de produção**, enquanto Deploy Previews não consomem créditos de deploy. Portanto, usar branches de teste e liberar poucas versões consolidadas. O programa Netlify Open Source pode oferecer **10.000 créditos/mês e deploys de produção gratuitos**, mediante candidatura e aprovação.

O Supabase Free pode pausar com baixa atividade, e não disponibiliza downloads de backups automáticos. Fotos privadas consomem Storage; comprimir uploads, limitar tamanho, expirar URLs assinadas e monitorar quotas. Não coletar dados de usuários para estatísticas de marketing. Fontes de catálogo externas também podem ficar offline: manter fonte local e instruções textuais como fallback.

### Atualização automática correta

- Dependabot propõe PRs de dependências; CI e revisão humana antes de aceitar.
- Catálogo semanal observa alterações, mas **não troca mídias sem curadoria**.
- Testes de segurança, tamanho do bundle e regressão de histórico.
- Backups/alertas somente em canal privado sem dados pessoais em logs.
- Uma nova funcionalidade só entra quando reduz esforço de quem treina.

## 10. Próximas entregas organizadas

**Rodada A — confiabilidade pública (bloqueadores):** backup cifrado + teste de restauração, desativação segura RPC legado, autoexclusão de conta e fotos, E2E com duas contas, correção da semântica de rascunho recuperado, status claro de sincronização pendente.

**Rodada B — qualidade beta (alto valor):** testes Playwright das telas/modais, IndexedDB transacional com migração das chaves antigas, teste Android, importação de 20 fichas fictícias de formatos variados, metas de desempenho, correções de acessibilidade, revisão de superconjuntos e unilateralidade.

**Rodada C — melhorias somente com feedback real:** importador de outros apps, análise de progressão por exercício/routine, notas persistentes, exportação CSV e gráficos pequenos. Não implementar nutrição, feed, anúncios, IA prescritor automático, agendamento de academias ou painel financeiro.

## 11. Fontes selecionadas (consultadas nesta rodada)

- Supabase: https://supabase.com/docs/guides/deployment/going-into-prod ; https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/auth/row-level-security
- Netlify: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/ ; https://www.netlify.com/open-source/
- MDN Web Storage/IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API ; https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- PWA: https://web.dev/learn/pwa/assets-and-data ; https://web.dev/learn/pwa/update
- Hevy: https://help.hevyapp.com/hc/en-us/articles/34953501503895-How-to-Share-Workouts-and-Routines-in-Hevy
- Repositórios: https://github.com/JoshuaMarkle/opengym ; https://github.com/wger-project/wger ; https://github.com/skulptapp/skulpt ; https://github.com/yuhonas/free-exercise-db
- Comunidade: https://www.reddit.com/r/Hevy/comments/1lt75gt/ ; https://www.reddit.com/r/Hevy/comments/1xhiu3a/
- Lei Geral de Proteção de Dados: https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm

**Observação final:** testes de unidade, autenticação correta no banco, builds verdes e links funcionando **não são substitutos** de ensaio real com aluno e personal. O lançamento honesto tem duas etapas: beta pequeno primeiro, e divulgação ampla quando os critérios de não perda de dados e direitos do titular estiverem completos.

## 12. Adendo de execução real da QA (08/12/2026)

Esta seção registra ações e testes concluídos **após** a redação inicial do relatório, sem reescrever retroativamente o estado de lançamento no item 7:

- **QA de interface Chromium/Playwright (dados simulados): aprovada.** GitHub Actions [run 48092152166](https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48092152166) executou no Ubuntu 24.04. Usou conta Google fictícia e interceptou os endpoints Supabase, sem tocar nos dados reais. Cobriu login móvel, link inválido, onboarding de conta nova, criação de divisão e exercício, tela de evolução e exportação. As capturas do navegador estão nos artefatos desse workflow.
- **CI TypeScript com `strict`, `noUnusedLocals`, `noUnusedParameters`: aprovado.** A auditoria detectou dez símbolos sem uso que foram retirados, e a verificação mais rigorosa passou a ser parte de `npm run lint` normal, não uma rotina temporária.
- **95 testes automatizados, build PWA e orçamento de bundle aprovados** na branch QA. A entrada JavaScript comprimida era ~157,3 KiB gzip; o leitor PDF e worker continuam carregados separadamente. Isso não substitui Lighthouse ou teste no celular real.
- **Sincronização:** o resultado de uma mesclagem agora conserva o último estado efetivamente confirmado na nuvem como referência e não se apresenta como salvo antes do upload. Rascunhos recuperados deixam de contar como treinos finalizados. Testes de regressão foram adicionados.
- **Segurança no Supabase:** `PUBLIC`, `anon` e `authenticated` perderam `EXECUTE` da função interna `public.rls_auto_enable()`, mantendo acesso do proprietário do banco para o evento DDL. Migração aplicada e verificações confirmadas. A função antiga `treino_site_sync(...)` **continua pendente**, ligada ao Site antigo.
- **Backup individual:** a interface agora avisa que o JSON exportado não inclui os bytes das fotografias privadas.
- **Limpeza de automações:** o workflow temporário de inspeção de tipos foi removido. O teste Chromium fica como QA acionável por PR/manualmente, em vez de consumir capacidade em todo deploy.

**Ainda não homologado:** upload/restauração de fotografias, importação de lotes diversos de PDFs brasileiros, duas contas Google reais para aluno e personal, offline simultâneo em dois dispositivos, backup externo cifrado + restore, exclusão de conta e revogação da API legada. Por isso, a recomendação permanece **beta controlado antes de divulgação ampla**.

**Referências adicionais recentes:** [Hevy — valores anteriores por rotina](https://help.hevyapp.com/hc/en-us/articles/36011896355479-How-to-Use-Previous-Workout-Values-to-Improve-Performance-in-Hevy), [Gym WP](https://gymwp.app/pt/), [MFIT Personal](https://ajuda.mfitpersonal.com.br/ajuda/professor/quais-funcoes-o-app-da-mfit-oferece/), [Supabase — backups](https://supabase.com/docs/guides/platform/backups), [Netlify — créditos](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/).
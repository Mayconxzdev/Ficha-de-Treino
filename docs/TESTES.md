# Testes e critérios de aceitação

## Execução
```sh
npm ci
npm run lint
npm test
npm run build
npm run verify:pwa
npm run verify:bundle
npm run qa:catalog
npm run qa:rls
# Consolidado estático/unitário/build/PWA/catálogo/SQL:
npm run qa:all
```

O CI em Node 22 executa validação, QA de navegador, recuperação sintética de backup e exclusão em banco descartável. Consulte [Actions](https://github.com/Mayconxzdev/Ficha-de-Treino/actions).

Para QA local de navegador e laboratório reutilizável de personas, use `npm install --no-save --package-lock=false playwright@1.57.0 @electric-sql/pglite@0.6.3`, `npm run preview -- --host 127.0.0.1 --port 54123` (terminal separado) e:
- `TF_QA_BASE=http://127.0.0.1:54123 PLAYWRIGHT_CHANNEL=msedge node scripts/e2e-smoke.mjs`
- `TF_QA_BASE=http://127.0.0.1:54123 PLAYWRIGHT_CHANNEL=msedge node scripts/e2e-cycle-v15.mjs`
- `TF_QA_BASE=http://127.0.0.1:54123 PLAYWRIGHT_CHANNEL=msedge node scripts/e2e-media-offline.mjs`
- `TF_QA_BASE=http://127.0.0.1:54123 PLAYWRIGHT_CHANNEL=msedge npm run qa:lab` (20 personas persistentes em `scripts/qa-lab/`, matriz responsiva `320px–1920px` claro/escuro, multi-aba, offline e 50 alunos do personal)
- `node scripts/qa-lab/open-persona.mjs --persona iniciante-absoluto --headed` (abre qualquer persona em navegador real preservando/resetando estado sem conta Google pessoal)
- `PLAYWRIGHT_CHANNEL=msedge node scripts/qa-lab/check-production.mjs` (checagem não destrutiva de visitante em `https://meutreino.cv/`)

As rotas de Auth/PostgREST/Edge usadas nos ensaios locais são interceptadas com dados fictícios. Nunca use dados reais. Capturas e estados em `artifacts/` não são versionados.

## Evidência de desenvolvimento
O ensaio de navegador em Windows/Edge validou login simulado, link revogado, onboarding, criação de exercício em dois passos (`buscar → selecionar → configurar → confirmar`), registro automático de sessão sem `Finalizar`, carga anterior, IndexedDB e reload offline, exportação cifrada, reconhecimento real de PDF composto só de imagem, adoção de convite com histórico, área `Eu` em lista empilhada, PDF A4 paginado por divisão e responsividade em claro/escuro (`320px` a `1920px`). Testes unitários cobrem ciclo transacional de sessão, auditoria semântica do catálogo, merge de planos e recuperação de registros locais. A auditoria npm retornou zero vulnerabilidades conhecidas na revisão testada. Resultados atuais por commit estão no CI.

## Homologação que exige ambiente real
- Google: contas descartáveis A/B, isolamento, acesso e revogação.
- Android Chrome e Samsung Internet; iOS Safari: instalação, modo standalone, troca de aparelho, perda de rede, bloqueio de tela durante descanso, atualização do worker.
- Personal envia e aluno aceita, altera plano durante treino ativo, conflitos, foto privada, exporta e restaura com bytes conferidos.
- Operação: backup administrativo cifrado real e recuperação em ambiente isolado.
- Exclusão: habilitar só após migração, funções, teste A/B e comprovação de restauração; nunca testar excluindo conta real do mantenedor.

Não confunda navegador simulado/SQL descartável com a homologação de produção. Bugs devem ter teste de regressão e evidência de execução.

## Técnicas e prescrição

A suíte `trainingPrescription.test.ts` cobre os três exemplos de referência, métricas independentes, agrupamento e recuperação, importação, cópia/compartilhamento, evolução e validação. O smoke de navegador verifica os campos dinâmicos, cronômetro, alvos individuais e criação/edição pelo personal, com conta fictícia e REST simulado. A homologação em aparelhos físicos continua necessária.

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

## V18 — Qualidade de demonstrações e identidade do catálogo

O teste de tipo `src/data/illustratedStagePairs.test.ts` verifica as identidades exatas, o equipamento, os pares de posições e o pré-carregamento seletivo. `src/data/illustratedExceptions.test.ts` garante que movimentos sem duas poses úteis tenham uma única ilustração e nunca sejam trocados por movimentos semelhantes. `src/data/gymGifCatalog.test.ts` verifica a diferenciação das variantes em PT-BR.

Além de `npm run qa:all`, execute a auditoria **real dos arquivos WebP** (Python 3.11+, Pillow e NumPy). Ela não faz chamadas de rede nem lê dados de pessoas:

```powershell
python -m pip install -r scripts/requirements-media.txt
python scripts/qa-stage-media.py
```

A auditoria rejeita inventário incompleto, quadros idênticos, arquivo órfão, fonte/estratégia de geração incorreta, imagem vazia, arquivo inválido e divergência entre JSON, proveniência e arquivos físicos. Esse teste também faz parte da CI.

Para testes no **Edge no Windows**, após `npm run build` e `npm run preview -- --host 127.0.0.1 --port 4173`, configure:

```powershell
$env:TF_QA_BASE='http://127.0.0.1:4173'
$env:PLAYWRIGHT_CHANNEL='msedge'
node scripts/e2e-smoke.mjs
node scripts/e2e-media-offline.mjs
node scripts/e2e-cycle-v15.mjs
npm run qa:lab
```

O smoke testa, além da criação/uso da ficha: fotografias autênticas, duas imagens locais do mesmo exercício, pausa/recarregamento offline com mídia armazenada, posição mantida verdadeira, movimento dinâmico com apenas uma pose nítida e versões de 390px. Nenhuma fixture usa usuários reais ou o Supabase de produção. Os resultados ficam em `artifacts/` e não devem ser commitados. Consulte [o inventário V18](CATALOGO_VISUAL_V18.md).

## V18.1 — Verificação integral de cada demonstração (10/12/2026)

O [relatório de QA visual](QA_INTEGRAL_DEMONSTRACOES_V18_1.md) cobre **2.227 entradas** e impede que um exercício fique vazio quando a fonte exata oferece imagens. Uma mesma modalidade pode estar presente em dois catálogos e, portanto, ser contada duas vezes no inventário de entradas.

Além dos testes normais, executar:

```powershell
python scripts/qa-stage-media.py
python scripts/qa-gif-posters.py
python scripts/qa-photo-media.py
python scripts/qa-anatomical-media.py
node scripts/audit-gif-decode.mjs
npm run dev -- --host 127.0.0.1 --port 4179
# Em outro terminal, navegador Edge instalado:
$env:TF_QA_BASE='http://127.0.0.1:4179'
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run qa:browser-catalog
```

Os inventários locais usam SHA-256, decodificação real e caminhos fechados. `src/data/exhaustiveDemonstration.test.ts` verifica os 2.227 IDs por identidade/equipamento, os 1.596 links fotográficos fixados, os dois novos esquemas e os três casos com pares originais fotográficos idênticos. A CI rejeita arquivos ausentes/orfãos no catálogo. O teste de navegador exige `img.decode()` de cada exercício. As imagens anatômicas e fotográficas só entram no cache conforme a pessoa as abre (não são pré-baixadas integralmente).

`qa-catalog.html` e `src/qa/CatalogAuditHarness.tsx` são harness de desenvolvimento; o build de produção padrão publica apenas o aplicativo, não a página de QA.

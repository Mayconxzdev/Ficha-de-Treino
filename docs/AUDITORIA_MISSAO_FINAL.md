# Auditoria Integral — Missão Final Meu Treino

**Branch de integração:** `feat/missao-final-meu-treino`  
**Base (`origin/main`):** `c7cc719` (`Merge V16 — progresso de medidas e comparação de fotos`)

## Comparativo de Linha de Base vs Estado Final

| Métrica | Linha de base (`c7cc719`) | Estado final (`feat/missao-final-meu-treino`) |
|---|---|---|
| `npm run lint` (`tsc --noEmit`) | 0 erros | 0 erros |
| `npm test` (unitário + integração) | `237/237` aprovados (`11,44 s`) | `240/240` aprovados (`7,45 s`) |
| Entrada JS / CSS (`verify:bundle`) | `595.8 KiB` (`171.5 KiB` gzip) / `60.3 KiB` | `595.8 KiB` (`171.5 KiB` gzip) / `60.4 KiB` |
| PWA (`verify:pwa`) | `42` assets em precache (`35` em `assets/`) | `42` assets em precache (`35` em `assets/`) |
| Inventário `gymGifCatalog.json` | `1.323` IDs · `228` pares · `87` WebPs · `0` erros | `1.323` IDs · `228` pares · `87` WebPs · `1.323` offline (`poster/webp`) · `0` erros |
| Saúde `free-exercise-db` + curado | `880` base · `873` imagens · `201` fotos / `96` SVGs / `873` PT-BR | Mantido (`0` ausentes) |
| Laboratório de QA exploratório | Inexistente (`3` scripts pontuais) | `scripts/qa-lab/` com `20` personas persistentes e `26/26` checks aprovados |
| `npm audit --omit=dev` | — | `0` vulnerabilidades |

## Registro Completo de Auditoria (`AUD-01` a `AUD-10`)

| ID | Recurso | Problema encontrado | Gravidade | Correção aplicada | Verificação e resultado | Evidência |
|---|---|---|---|---|---|---|
| AUD-01 | Criação guiada em casa (`src/features/guidedCreation/engine.ts`) | Pool `home` possuía `back: []`, `shoulders: []`, `biceps: []`, `triceps: []` e apenas 1 exercício de peito; `dumbbells` tinha apenas 1 de peito e 1 de tríceps; cardio opcional ficava bloqueado fora de `place === 'gym'` | Alta | Pools `home` e `dumbbells` completados apenas com movimentos reais `Peso corporal` / `Halteres` do catálogo; cardio leve/moderado (`polichinelo`/`escalador`) liberado em casa/halteres respeitando orçamento de tempo | Aprovado | `src/utils/guidedPlanVerifier.test.ts` + `guidedCreation.test.ts` + `qa:lab` |
| AUD-02 | Verificador científico de qualidade (`src/utils/guidedPlanVerifier.ts`) | Ausência de verificador automático de volume, duração vs tempo disponível, compatibilidade estrita de equipamentos, descansos e ausência de cargas inventadas | Média | Criado `verifyGuidedPlanQuality(profile, draft)` cobrindo todos os critérios do §11 | Aprovado | `240/240` em `npm test` |
| AUD-03 | Sincronização multi-aba e recuperação (`src/hooks/useCloudDiary.ts`) | Faltavam listener `storage` cross-tab e revalidação ao retornar à aba (`visibilitychange`); `syncNow()` em estado `'erro'` exigia recarregamento manual | Média | Adicionado listener `storage` na chave escopada por usuário (`ficha_diary_snapshot_v10`), revalidação com cooldown de `15 s` em `visibilitychange` e disparo direto de `retry()` em `syncNow()` quando em `'erro'` | Aprovado | `src/hooks/useCloudDiary.ts` + `J8` multi-aba em `qa:lab` |
| AUD-04 | Laboratório reutilizável de QA (`scripts/qa-lab/`) | Não existia ambiente reutilizável com múltiplas personas realistas, estado persistente/resetável, CAS nuvem, fotos PNG sintéticas e 50 alunos do personal | Alta | Criados `personas.mjs` (`20` personas), `harness.mjs`, `open-persona.mjs`, `run-exploratory.mjs` e `check-production.mjs`, mais comandos `qa:*` no `package.json` | Aprovado (`26/26` checks em `104 s`) | `artifacts/qa-lab/report.json` |
| AUD-05 | Inventário completo de `1.323` registros e casos §12 (`scripts/audit-catalog.mjs`, `exerciseDemonstrations.test.ts`) | Relatório não listava formatos, URLs, fallback, offline e duplicatas PT-BR; faltavam regressões agrupadas para casos críticos do §12 | Média | Inventário enriquecido com todos os campos do §22 e adicionados testes explícitos para `supino-reto-barra`, `rosca-direta-barra`, `puxada-triangulo`, `remada-cavalinho`, `rosca-concentrada`, além de `triceps-testa-w`, `corrida-hiit`, `rosca-scott-barra-h`, `mobilidade-ombro-bastao` e `pendurada-passiva` | Aprovado | `npm run qa:catalog` + `npm test` |
| AUD-06 | Timeout em fotos externas sob latência IPv6 (`scripts/e2e-smoke.mjs:422`) | Download de 2 fotos de `raw.githubusercontent.com` levou ~19 s por imagem na rede local, estourando timeout de `25 s` | Baixa | Confirmado HTTP 200 / `naturalWidth: 850` no Edge e ajustado apenas o timeout da espera da rede externa em `e2e-smoke.mjs` para `60000 ms` | Aprovado | `e2e-smoke.mjs` (`QA OK`) |
| AUD-07 | Exploração visual `320px–1920px`, 50 alunos, medidas/fotos e produção (`https://meutreino.cv`) | Necessidade de comprovar comportamento sem overflow, imagens quebradas e resposta de produção | Média | Verificados `320`, `360`, `390`, `430`, `768`, `1366` e `1920` (claro e escuro), busca/edição em 50 alunos, medidas/fotos multi-ângulo e visitante/link revogado em `https://meutreino.cv/` | Aprovado | `artifacts/qa-lab/screenshots/*.png` |
| AUD-08 | Atalho manual após bloqueio na triagem (`src/features/guidedCreation/GuidedCreation.tsx`) | Usuário menor de idade ou com restrição via aviso `"Você pode usar o editor manual"` na etapa final, mas sem botão direto na tela | Média | Adicionado botão `"Ir para editor manual"` junto ao alerta de triagem na última pergunta quando `onManual` está disponível | Aprovado | Inspeção visual em `02-triagem-menor-de-idade.png` |
| AUD-09 | Infraestrutura R2, Netlify badge e alternativa Cloudflare | Necessidade de auditar bucket R2, custos e caminho oficial para remover o selo **Powered by Netlify** sem contornos | Média | Confirmado em `docs/V13_R2.md` e `netlify.toml` que R2 segue privado (`dry-run` com ledger cumulativo), selo do Netlify continua intacto sem CSS/CSP enganoso, e `meutreino.cv` já responde via Cloudflare DNS/proxy sobre o host Netlify | Documentado | `docs/ESTADO_DO_PROJETO.md` + cabeçalhos `https://meutreino.cv/` |
| AUD-10 | Placeholder em miniaturas durante download (`src/components/ExerciseThumbnail.tsx`) | Enquanto uma miniatura externa era baixada, a caixa ficava vazia (quadrado cinza em branco) antes de `onLoad` | Média | Mantido `<Dumbbell />` visível até `loadedSrc === src`, com transição limpa em `onLoad` | Aprovado | Inspeção visual em `vp-1366-dark.png` |

## Auditoria complementar: importação real de PDFs (09/12/2026)

Após a missão de 20 personas, uma nova auditoria de 62 PDFs locais revelou falhas na interpretação de tabelas, séries e divisões apesar de todas as suítes antigas passarem. A correção introduziu um normalizador conservador de tabelas, novos testes para prescrições convencionais e especiais e uma confirmação explícita nos casos ambíguos. O corpus atualizado abriu 62/62 PDFs; 9/9 jornadas de importação no Edge confirmaram os números mostrados no app. Esses indicadores não provam fidelidade universal: documentos avançados e manuais longos precisam de conferência pelo usuário.

Limites de importação textual: 40 MB, 80 páginas e limite de texto preservado. PGlite e Playwright passaram a ser dependências diretas de desenvolvimento, permitindo executar o teste de RLS e o laboratório no checkout limpo.

**Detalhes, procedimento e riscos:** [QA_IMPORTACAO_PDFS.md](QA_IMPORTACAO_PDFS.md). Os PDFs, resultados JSON, fotos e outros dados de teste locais não fazem parte do Git.

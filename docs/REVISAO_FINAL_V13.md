# Revisao de fechamento V13 — segunda rodada

Base: b0369ca, PR 13. Os workflows do commit base passaram no GitHub (CI 48347213058, QA 48347212883).

## Correcoes
- Wizard: bloqueio sincrono das operacoes concorrentes, controles desabilitados durante processamento, foco de teclado e scroll de modal.
- Aplicacao de ficha: nao arquivar placeholder vazio, confirmar substituicao de ficha existente e manter modal aberto ao cancelar criacao manual. Mensagem contextual de criacao guiada.
- Navegacao entre links: limpar capability antiga quando uma nova e aberta explicitamente.
- Estado de midia offline: distinguir parcial, sem rede e cache indisponivel.
- Exclusao de conta: SQL staged e fixtures agora incluem avaliacoes V13. Revogacao de links do titular na transacao, protecao de escrita e preservacao de outra conta.
- Inventario: scripts/audit-catalog.mjs gera artifacts/catalog-audit.json sem rede, com lacunas por ID; nao equivale a auditoria de direitos ou biomecanica.

## Evidencias
- 219/219 testes locais, TypeScript, build, PWA (42 assets), bundle 170.4 KiB gzip e CSS 60.0 KiB.
- E2E Edge com dados ficticios: agora confirma gravacao e reload de ficha guiada, cancela e confirma nova ficha manual; regressao de treino, OCR, PDF, convites e offline passou.
- E2E media: HTTP Range 206, MP4 offline e seek 1.5s, WebP e fotos recuperadas.
- PostgreSQL descartavel (PGlite): cinco scripts de fixture/migracao/seed/operacao/assert passaram, incluindo nova tabela. Nenhuma conta real excluida.
- Supabase real: training-assessment ativo, token sintetico invalido retornou HTTP 404; RLS ligada nas cinco tabelas publicas. Avisos restantes: RPC legado treino_site_sync, descoberta GraphQL autenticada e protecao de senhas.
- Site atual retornou HTTP 200; isso nao prova deploy da V13.

## Limites
- Exclusao real continua desabilitada: respeitar docs/EXCLUSAO_CONTA.md e homologar Auth + Storage com contas descartaveis em ambiente seguro antes de ativar. Nao aplicar SQL staged a producao sem essa etapa.
- RPC legado possui dependencias historicas nao homologadas; nao revogar antes de confirmar migracao e backup.
- A cobertura de midia nao e integral; nao distribuir fontes sem direitos comprovados; bucket R2 permanece privado.
- Motor de sugestao ainda necessita revisao profissional antes de ser tratado como prescricao validada.
- Dominio e rebranding Meu Treino deliberadamente adiados.

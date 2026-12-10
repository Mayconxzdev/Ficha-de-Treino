# Lançamento do Meu Treino V18 — 10/12/2026

## Status real de publicação

**V18 integrada à `main`, implantada e confirmada nos domínios públicos.** PR [#20](https://github.com/Mayconxzdev/Ficha-de-Treino/pull/20), merge `f3c7084c270120312117d10693831da2a31e7738`. Domínios oficiais:

- https://meutreino.cv/
- https://treinoficha.netlify.app/

Ambos foram verificados após o deploy com HTTP 200, mesmo entrypoint JavaScript `index-DDQy7LDn.js` e imagens reais `/demonstracoes/stages-v1/cardio/burpee-0.webp` disponíveis como `image/webp`. O teste não destrutivo de visitante em produção foi aprovado em mobile e desktop (Google sign-in visível, compartilhamento revogado negado, sem erro JavaScript ou overflow). O início do fluxo OAuth Google foi testado com interceptação local do redirecionamento, sem autenticar usuário real.

## Entrega técnica

- `1.323/1.323` exercícios da versão fixada de ExerciseGymGifsDB com demonstração visual: 228 pares fotográficos, 1.069 pares ilustrados e 26 posições únicas (não fingir duas poses).
- 2.164 WebP locais e 18,07 MiB de mídia em 19 grupos. 41 arquivos gerados obsoletos excluídos, sem afetar fichas/contas.
- Seleção de quadros opacos sem fantasmas, origem fixada, proveniência SHA-256, manifestos atômicos, cache público sob demanda e resolução exata por equipamento e exercício.
- 8 traduções PT-BR revistas; diferenciação entre variações de pegada e equipamento.
- **255/255 testes**, build/PWA/lint, auditoria de mídia em Python (zero duplicatas/arquivos órfãos/frames de baixa clareza), navegador e offline, ciclos históricos, e laboratório de 20 personas (26/26 verificações). GitHub Actions [CI #269](https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48559832951) e [browser #58](https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48555984264) aprovados.

## Integridade e rollback

A entrega visual **V18 original** não exigiu migrações de dados. Posteriormente, a V18.0.1 aplicou somente uma migração de **privilégios do RPC legado e retirada da extensão GraphQL não utilizada**, sem alterar registros de usuários, fichas ou histórico. Antes da V18 a `main` estava em `da4ef5fe56d612eaffe3ecab1d4b0f03e9670110`. O GitHub preserva o commit anterior e o Netlify mantém o histórico de deploys. Para rollback, preferir restaurar pelo painel Netlify o deploy anterior compatível ou criar revert controlado do merge V18, sempre verificando CI e domínio real. **Não resetar o banco nem reabrir os privilégios públicos do RPC legado** durante rollback do frontend; a implantação visual não depende dessa exposição antiga.

## Segurança e limitações ainda verificáveis

O frontend foi lançado com login Google, RLS ativa nas cinco tabelas públicas, Storage privado e exclusão definitiva de conta propositalmente desabilitada. Isso não significa que todos os fluxos com contas reais foram homologados.

**Ações operacionais que permanecem necessárias para liberar divulgação sem ressalvas:**
1. Implantar um destino privado, cifrado e independente para **backup administrativo integral**, incluindo SQL, Auth e Storage; verificar restauração em ambiente isolado. O CI de backup disponível é sintético e não substitui essa comprovação. Ver [OPERACAO_BACKUP.md](OPERACAO_BACKUP.md).
2. Testar dois usuários Google reais autorizados (A/B), isolamento, convite personal/aluno, recuperação de acesso e uso em Android/iOS físicos. Não utilizar usuários existentes para testes destrutivos.
3. **Segurança resolvida em 10/12/2026:** o RPC legado `treino_site_sync` perdeu `EXECUTE` para `anon`, `authenticated` e `PUBLIC`. Permanece acessível somente pela administração; o registro antigo não foi apagado e exige recuperação assistida se solicitado. Migração `20261210140029_lockdown_legacy_rpc_and_unused_graphql_v18.sql` aplicada e verificada (nenhum acesso comum, serviço preservado).
4. **GraphQL removido, sem dependências**, pois o aplicativo utiliza REST/RLS; a inspeção de segurança do Supabase não apresenta mais avisos sobre tabelas GraphQL nem RPC público. **Alerta restante:** a proteção contra senhas vazadas do Supabase Auth continua desativada; todos os cadastros atuais são identidades Google, mas essa proteção pode ser habilitada pelo administrador no painel Auth. Referência: https://supabase.com/docs/guides/auth/password-security.
5. Monitorar quotas do plano gratuito, saúde do OAuth, Netlify e Supabase, erros de sincronização e política de retenção. Ver [OPERACAO.md](OPERACAO.md).

Estas tarefas são **limites operacionais reais**, não falhas ocultadas nem justificativa para desativar segurança. A V18 está disponível publicamente com os recursos validados. Não prometer uptime ilimitado, ausência absoluta de perda de dados ou revisão biomecânica profissional de todos os movimentos.

## Links de continuidade

- [V18 catálogo visual](CATALOGO_VISUAL_V18.md)
- [Estado atual do projeto](ESTADO_DO_PROJETO.md)
- [Testes e homologação](TESTES.md)
- [Plano de backup e restauração](OPERACAO_BACKUP.md)

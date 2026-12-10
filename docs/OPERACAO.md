# Operação e manutenção

## Serviço
A main é a fonte única de código corrente. PRs pequenos, CI antes de merge, branches incorporadas podem ser removidas sem apagar commits. Releases e deploys anteriores são preservados para auditoria e rollback. Não use scripts de publicação direta ou git add -A indiscriminado.

## Custo
A infraestrutura atual utiliza Netlify, Supabase, Google OAuth e fontes abertas. Consulte [Supabase pricing](https://supabase.com/pricing) e [Netlify pricing](https://www.netlify.com/pricing/) antes de crescer. Monitorar tamanho do banco, Storage, tráfego, usuários ativos e créditos de deploy; não prometer gratuidade ilimitada. OCR em português roda no aparelho, mas seu download inicial consome tráfego.

## Backup e segurança
[Backup administrativo](OPERACAO_BACKUP.md) cobre SQL e objetos. Destino privado, senha separada, volume cifrado e recuperação isolada são pré-requisitos para lançamento amplo. Não use servidor corporativo, GitHub público ou artifacts de CI para armazenar dados de usuários. A versão pública pode receber atualizações de frontend não destrutivas em beta; não habilite a exclusão autônoma ou retire o legado antes da recuperação comprovada.

## Rotina
Acompanhar GitHub Actions, erro de sincronização, estado do deploy, disponibilidade do catálogo, quotas e advisors do Supabase. Dependabot abre propostas que devem ser revisadas, não integradas automaticamente. Publicar somente código validado; se houver falha, recuperar último deploy compatível e registrar incidente. Não apague banco, buckets ou políticas para resolver problemas de interface.

## Pendências de produção
Configurar destino de backup e credenciais num ambiente pessoal autorizado, restaurar cópia, homologar duas contas Google e celulares reais; coordenar [exclusão de conta](EXCLUSAO_CONTA.md), migrar o registro legado e revogar RPC somente após aceite. Manter canal privado de privacidade e política de retenção. A interface não garante, por si só, conformidade jurídica integral.

## Monitoramento automático de produção (V18.0.1)

O workflow `.github/workflows/production-health.yml` é executado uma vez ao dia (09h10 BRT, horário UTC-3) e também por acionamento manual em **Actions → Meu Treino - saúde pública diária**. Não precisa de senha e não toca em contas reais: `npm run qa:production` verifica nos dois domínios HTTP 200, JavaScript versionado, manifest PWA, Service Worker, cabeçalhos de segurança e WebP de exercícios exatos. Falhas aparecem no GitHub Actions; não significa vigilância em tempo real nem garante SLA de hospedagem. Após mudança de domínio/estrutura de mídias, atualizar os testes para refletir a nova release sem remover proteções. O teste diário não substitui backup do banco, auditoria RLS ou teste com duas contas Google reais.

**Hardening de 10/12/2026:** migração `20261210140029` revogou acesso público ao RPC legado e removeu `pg_graphql` sem uso; nenhuma tabela foi removida. Os avisos correspondentes desapareceram do Supabase Advisor, restando somente proteção de senha vazada no Auth, não usada pela experiência OAuth Google. Ative a proteção no Dashboard caso passe a aceitar senha por e-mail. O único registro legado não foi apagado e precisa de recuperação assistida para seu titular, sem reabrir RPC público.

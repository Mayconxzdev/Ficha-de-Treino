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

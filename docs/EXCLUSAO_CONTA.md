# Exclusão de conta — ativação coordenada

**Não disponível em produção nesta rodada.** A migração foi validada em PostgreSQL descartável; as Edge Functions passaram na checagem de tipos. Não houve remoção de contas reais.

## Ordem obrigatória de ativação

1. Confirmar backup administrativo cifrado, recuperação isolada e canal privado para solicitações de privacidade; consultar OPERACAO_BACKUP.md.
2. Em ambiente de teste separado, versionar uma cópia de supabase/operations/account_deletion_v10.sql como nova migração com timestamp único, revisar diff e aplicar. A migração cria proteções e RPCs; não inicia exclusões.
3. Publicar as três funções account-delete, training-share e training-offer no ambiente de teste. As funções compartilham o novo guard de conta ativa; a SQL precisa estar aplicada antes. Usar o mecanismo de verificação JWT compatível com as chaves do projeto. Caso seja necessário --no-verify-jwt, manter obrigatoriamente as verificações de token, identidade e autorização feitas no servidor; não retirar nenhuma delas. As funções de compartilhamento possuem ações públicas por token de convite.
4. Configurar VITE_ENABLE_ACCOUNT_DELETION=true somente no build de homologação. Conferir confirmação digitada, autenticação Google recente, erros recuperáveis, retirada de convites, inventário de objetos, descarte de cache e rejeição de token antigo.
5. Testar com duas contas descartáveis reais. A conta A deve ter ficha, sessões, medidas, fotos e links; a conta B deve ter seus próprios dados e convite autorizado. Excluir A e comprovar que B continua funcional. Conferir auth.users, tabelas de negócio e ambos os buckets sem expor dados pessoais.
6. Verificar, no servidor, a inexistência de registros ativos e objetos de A; confirmar estado terminal da operação. Registrar apenas IDs técnicos de execução e contagens, em local privado. Repetir com falha simulada de storage e tentativa de retomada.
7. Somente depois de aprovado: repetir a ordem backup → migração → três Edge Functions → teste de compartilhamento → publicação do frontend → teste final. Nunca copiar credenciais administrativas para Netlify ou para o GitHub público.

## Operação e limites

- A autenticação recente é validada no servidor; a confirmação na interface não substitui autorização.
- O registro de exclusão em esquema privado impede leituras/gravações por JWT antigo e permite acompanhar uma exclusão em curso. Não apagar este registro para tentar reativar a conta.
- Se houver falha durante a operação, não remover registros diretamente em storage.objects. Conferir status e executar a recuperação pelo fluxo autorizado; caso não seja possível, tratar em canal privado de suporte.
- Cópias baixadas pelo usuário, pelo destinatário de um link ou em outro dispositivo não são apagadas remotamente. Links temporários já emitidos podem permanecer válidos até expirar.
- Fichas independentes de autoria de outro personal podem exigir revisão específica; não apagar indiscriminadamente registros de terceiros.
- Backups administrativos devem ter retenção documentada e não reintroduzir contas apagadas.
- A existência da funcionalidade não comprova conformidade jurídica integral com a LGPD.

## Desativação do RPC legado

**Proteção aplicada em 10/12/2026:** a migração `20261210140029_lockdown_legacy_rpc_and_unused_graphql_v18.sql` retirou o privilégio `EXECUTE` de `PUBLIC`, `anon` e `authenticated` para `public.treino_site_sync(text,text,text,bigint,jsonb)`. O RPC e o único registro em `treino_internal.site_diary` **permanecem preservados** para recuperação administrada por `service_role`. O antigo cliente anônimo já não consegue sincronizar: orientar eventual titular a exportar sua ficha anterior e recuperá-la pelo fluxo autenticado do aplicativo. Não reabrir o RPC de segredo compartilhado para contornar isso. Também foi removido o `pg_graphql` não utilizado; não altera REST, RLS nem dados. **Migração do último registro legado continua exigindo identificação/autorização do titular**, sem apagá-lo. A exposição anônima não deve ser restaurada sem revisão de segurança independente.

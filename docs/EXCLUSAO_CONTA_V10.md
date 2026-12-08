# Exclusão de conta V10 — ativação coordenada

**Não disponível em produção nesta rodada.** A migração foi validada em PostgreSQL descartável; as Edge Functions passaram na checagem de tipos. Não houve remoção de contas reais.

## Ordem obrigatória de ativação

1. Confirmar backup administrativo cifrado, recuperação isolada e canal privado para solicitações de privacidade; consultar OPERACAO_BACKUP_V10.md.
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

O endpoint treino_site_sync continua disponível para preservar o site anterior. Assinatura observada: text,text,text,bigint,jsonb. Há registro legado no banco. Identificar o consumidor e o titular, recuperar e comparar dados no novo diário, conservar exportação cifrada e confirmar que nenhuma dependência precisa do RPC. Após aceite, versionar/aplicar supabase/operations/retire_legacy_rpc_v10.sql. A operação revoga privilégios, não executa DROP nem apaga a tabela. Não executar antes de validar a migração.

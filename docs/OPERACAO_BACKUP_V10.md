# Operação de backup V10 (administrador)

**Estado:** ferramenta adicionada à branch V10. O ensaio CI usa apenas dados sintéticos. O destino privado e a restauração de um backup real ainda precisam ser configurados e homologados antes de lançamento amplo.

## Escopo

- Banco completo: roles, schema, data e histórico de migrações. Inclui o esquema legado treino_internal.
- Storage: todos os buckets retornados pelo remote S3; o script exige os dois buckets conhecidos (body-photos e body-progress-private).
- Código: migrações e Edge Functions versionadas, mais commit identificado no manifesto.
- Arquivos cifrados e deduplicados pelo restic, com SHA-256 por arquivo e restauração de bytes conferida a cada execução.
- Nenhum dado real ou credencial deve entrar em logs, artefatos públicos, repositório ou frontend.

## Configuração única

Instalar gratuitamente Node 22+, Supabase CLI, Docker (se exigido pelo CLI), rclone e restic. Configurar o remote S3 do Supabase seguindo a documentação oficial; utilizar credencial restrita ao projeto e guardá-la apenas na máquina autorizada. A conexão do banco deve usar TLS e a porta de conexão direta ou session pooler (não transaction pooler).

Em um computador autorizado e volume cifrado (BitLocker/LUKS ou equivalente), configurar:

- TF_BACKUP_STAGE_DIR: diretório dedicado existente, fora do Git e de qualquer pasta compartilhada/sincronizada em texto claro.
- TF_BACKUP_STAGE_ENCRYPTED=YES: confirmação explícita de que o volume temporário está cifrado.
- SUPABASE_DB_URL: string de conexão administrativa, mantida fora do Git e logs.
- TF_STORAGE_REMOTE: nome do remote rclone S3, por exemplo treinoficha-s3:
- RESTIC_REPOSITORY: destino restic separado, privado e com espaço suficiente (disco externo cifrado ou backend remoto autorizado).
- RESTIC_PASSWORD_FILE: caminho de arquivo de senha forte, protegido, fora do repositório. Conservar uma segunda cópia da chave em local independente. Não gravar senha em .env versionado.

O script não cria repositório restic implicitamente. Executar uma vez `restic init` com as variáveis configuradas. Depois, em período de baixa atividade, a partir da raiz do repositório:

```bash
node scripts/backup-project.mjs backup
node scripts/backup-project.mjs verify ID_DO_SNAPSHOT
```

O comando não apaga snapshots nem altera dados de produção. O resultado confirmado inclui ID, número de arquivos e bytes. Um snapshot só é aceito pelo procedimento quando a cópia cifrada foi restaurada e os hashes coincidiram. O dump SQL e os objetos não são uma transação global: repetir em caso de atividade durante o backup e reconciliar as referências no teste de restauração.

## Ensaio de recuperação (isolado, obrigatório)

1. Desconectar o ambiente de teste de OAuth/integrações de produção. Não ligar webhooks, cron ou notificações. Usar projeto Supabase de teste ou stack local, nunca o projeto ativo.
2. Restaurar o snapshot restic em diretório privado e cifrado. Conferir manifesto com o verificador. Os dados restaurados são sensíveis, inclusive auth e metadados.
3. Seguir o guia oficial de restore Supabase CLI para roles, schema, data e histórico. Conferir extensões e customizações de auth/storage; reaplicar somente as políticas/triggers que não estiverem no dump, sem duplicar migrações.
4. Restaurar objetos pelo Storage API/S3, não por INSERT/DELETE direto em storage.objects. Reconciliar metadados e objetos conforme o guia oficial de migração. Reconfigurar Google OAuth, chaves, Edge Functions, Storage settings e segredos separadamente (não são todos recuperáveis via SQL).
5. Conferir contagens agregadas e, em conta de teste autorizada, comparar ficha, sessões, cargas, medidas, convites, fotos e recuperação do legado. Testar usuário A/B, RLS, permissões de link e login sem usar o domínio público.
6. Registrar data/ID do snapshot, ambiente isolado, versão do código, resultado dos testes e duração. Apagar com segurança o ambiente temporário quando terminado.
7. Reaplicar as solicitações válidas de exclusão posteriores à data do snapshot antes de disponibilizar uma recuperação. O operador deve manter registro privado de exclusões e política de expiração de backups; não reintroduzir dados apagados.

## Cadência proposta

Backup diário quando houver atividade, antes de qualquer migração e antes de retirar o RPC legado. Manter pelo menos duas cópias independentes e verificar periodicamente a restauração. Definir retenção limitada e documentada conforme a política de privacidade. Não habilitar `restic forget --prune` até que o operador valide a retenção e o destino.

## Fontes

- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/storage/s3/compatibility
- https://restic.readthedocs.io/
- https://rclone.org/s3/

O CI usa PostgreSQL 17 local e uma foto fictícia, não restaura produção. Sua aprovação não prova que as credenciais, objetos privados ou destino remoto do operador estejam configurados.

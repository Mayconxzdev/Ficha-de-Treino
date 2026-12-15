# Operação de backup (administrador)

**Estado:** ferramenta versionada no projeto. O ensaio CI usa apenas dados sintéticos. O destino privado e a restauração de um backup real ainda precisam ser configurados e homologados antes de lançamento amplo.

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

## Revisão de integridade do backup — V18.0.1 (10/12/2026)

O utilitário de backup foi atualizado para as diferenças reais entre Supabase CLI v2 e v3:

- v3: `--remote=postgresql://...`, apontando **explicitamente** para o banco indicado e não para o projeto vinculado por acidente; v2: `--db-url postgresql://...`. Os testes rejeitam URLs incompletas e flags incompatíveis.
- Após `--data-only --use-copy`, a rotina confere sem ler dados em logs a presença dos comandos `COPY` de `auth.users`, `auth.identities`, `storage.buckets`, `storage.objects`, cinco tabelas públicas e `treino_internal.site_diary`. **Se qualquer tabela essencial faltar, o processo falha fechado e não publica um snapshot incompleto.**
- O `restic` criptografa os dados, e a validação existente restaura os **bytes** do snapshot e confere hashes antes de aprová-lo. Ainda é indispensável restaurar a base em outro ambiente para testar semântica e relacionamentos, além de reconfigurar OAuth, API keys, Storage e Edge Functions quando necessário. Não confundir restauração de arquivos com recuperação validada do serviço.
- Novo diagnóstico pré-execução (não exporta dados nem imprime segredos):

```powershell
npm run backup:doctor
```

Só depois do diagnóstico aprovado em **computador pessoal autorizado** e com destino privado realmente cifrado é permitido executar `node scripts/backup-project.mjs backup`. Não usar o computador corporativo SERVIDOR, pasta compartilhada de trabalho, repositório Git, Actions público ou artefatos de CI para cópias de informações de usuários.

**Estado operacional observado em 10/12/2026:** o equipamento SERVIDOR acessível não tem configurados `SUPABASE_DB_URL`, `TF_BACKUP_STAGE_DIR`, `TF_BACKUP_STAGE_ENCRYPTED`, `TF_STORAGE_REMOTE`, `RESTIC_REPOSITORY`, `RESTIC_PASSWORD_FILE` nem os utilitários `supabase`, `rclone` e `restic`. Portanto, **não existe evidência de backup administrativo completo e restauração real** nesta data; o usuário deve fornecer o destino cifrado e as credenciais no computador pessoal de confiança. Não os envie pelo chat nem coloque em arquivos do repositório.

Referências: https://supabase.com/docs/reference/cli/global-flags e https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore.

## V19 — extensão da cobertura de dump (15/12/2026)

A rotina exige também os cabeçalhos COPY de `user_active_state`, `workout_sessions`, `body_measurements`, `archived_plans`, `trainer_templates`, `student_coach_links` e `treinoficha_private.account_deletions`. A ausência de qualquer uma dessas tabelas bloqueia a aceitação do dump. O ensaio de exclusão no banco descartável utiliza as migrações V19 e duas identidades fictícias. Nem esse ensaio nem a restauração sintética comprovam uma restauração administrativa real. A exclusão efetiva continua condicionada a esse gate.

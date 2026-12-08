# TreinoFicha V10 — evidências e liberação (08/12/2026)

Base V9: c21e1c5. Implementação: feat/v10-launch-hardening, PR #6. A main e o ambiente de produção não foram alterados nesta rodada.

## Entregas

- Histórico anterior por série, sem confundir metas prescritas, rascunhos ou equipamentos diferentes; preenchimento opcional preserva séries já registradas.
- Evolução por exercício e rotina, usando apenas séries concluídas.
- Diário local versionado: journal de localStorage e cópia transacional IndexedDB, isolados por conta; migração de dados legados, sem gravações redundantes nas antigas chaves.
- Sincronização: associação a UID ativo, proteção de respostas assíncronas e revisão otimista; estado pendente até confirmação da nuvem. O modelo JSONB do servidor permanece.
- Backup pessoal .tfbackup com AES-GCM/PBKDF2, fotos disponíveis, validação de caminhos e integridade, restauração que não sobrescreve imagens existentes. Limite de 28 MiB para fotos e 48 MiB para o pacote; JSON permanece compatível.
- Importador: revisão de séries/repetições/carga/descanso, aviso de prescrição provisória, formatos com segundos, limites de PDF e descarte do worker. OCR não incluído.
- Backup administrativo restic/rclone/Supabase CLI, manifesto SHA-256, ensaio SQL e objetos fictícios.
- Exclusão de conta, guard RLS e funções de compartilhamento preparadas; desligada por padrão até implantação coordenada.
- RPC legado: script de revogação preparado, sem execução.

## Evidência de CI

Commit funcional 11d499a568ea61d3b347b7f2d495bcf7c3ce4b60: quatro workflows verdes.
- 136 testes aprovados, TypeScript, build e orçamento de bundle: https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48101742454
- Chromium: dados fictícios, histórico anterior, edição offline, remoção do journal e recuperação IndexedDB ao recarregar, exportação cifrada: https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48101742286
- Backup sintético cifrado e restore, conferência de hashes, consulta SQL no banco restaurado: https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48101742250
- Exclusão de conta: PostgreSQL descartável, isolamento, convites, cascata, inventário, JWT antigo e typecheck das Edge Functions: https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48101742430

Os testes de importação utilizam vinte formatos textuais fictícios de ficha brasileira, não vinte PDFs reais. A exportação de fotos tem testes de unidade com bytes fictícios; ainda não foi homologada com objetos reais. A aprovação de CI não certifica publicação Netlify nem OAuth real.

## Checklist para liberação

- [ ] Configurar destino privado cifrado, executar backup de produção e recuperar em ambiente isolado. Conferir referências a objetos, contas, fichas, sessões, histórico e legado. Ver OPERACAO_BACKUP_V10.md.
- [ ] Preparar ambiente separado de homologação, OAuth de teste e dois usuários Google descartáveis.
- [ ] Executar a sequência de migração e Edge Functions de EXCLUSAO_CONTA_V10.md, testar exclusão antes de habilitar a flag de produção.
- [ ] Testar em celular Android e iOS: instalar, importar ficha PDF real, marcar séries, fechar/reabrir offline, alternar aparelhos e comparar histórico; validar conflito em duas contas e duas sessões da mesma conta.
- [ ] Testar personal A → aluno B: criar ficha, enviar e aceitar, editar durante sessão ativa, revogar link e garantir isolamento de cargas, medidas e fotos.
- [ ] Criar fotos de teste e exportar/restaurar .tfbackup em conta autorizada, comparar bytes e histórico, confirmar comportamento sem rede e senha incorreta.
- [ ] Migrar dados do site legado e revogar RPC somente após aceite do titular.
- [ ] Integrar a branch quando os gates estiverem aprovados, publicar Netlify, confirmar hash do build Published e repetir smoke no domínio real.
- [ ] Abrir beta comunitário pequeno; validar feedback, crescimento do JSONB e uso das quotas gratuitas antes de divulgação ampla.

## Rollback e continuidade

Antes de voltar à V9, conferir a confirmação da nuvem e exportar backup pessoal dos dados V10. As chaves antigas foram preservadas, mas deixam de ser atualizadas na V10; não são backup atualizado. Não limpar IndexedDB nem armazenamento local durante rollback. Não desfazer restrições de segurança ou tombstones automaticamente. Caso a versão frontend apresente regressão, desativar a opção de exclusão na flag e restaurar o build anterior somente após preservar os registros. Para alterações de banco, usar revisão e plano específico validado no ambiente isolado.

## Escopo futuro sem aumentar complexidade

OCR local opcional, técnicas avançadas (RIR, unilateral, superséries), normalização gradual do JSONB/outbox conforme volume e testes, e melhorias pontuais de interface conforme feedback. Não adicionar assinatura paga, IA de prescrição, rede social ou gestão comercial. Nenhuma nova dependência npm ou assinatura foi introduzida; o backup administrativo exige armazenamento privado suficiente, mesmo que seja um disco já existente.

# Segurança — TreinoFicha

O TreinoFicha guarda dados pessoais, fotografias opcionais e históricos de
treinamento. Trate qualquer acesso cruzado a contas como vulnerabilidade grave.

## Relatar com segurança
- No GitHub, utilize **Security → Advisories → Report a vulnerability**, caso
  o recurso esteja habilitado para este repositório.
- Se a opção privada não estiver disponível, abra uma issue pública sem
  detalhes exploráveis ou dados pessoais, solicitando um canal reservado.
- Não compartilhe senhas, tokens, chaves `service_role`, capturas com dados
  médicos, fotografias íntimas ou conteúdo de fichas reais.

## Para mantenedores
- Não coloque chaves secretas no Vite/Netlify frontend; apenas publishable keys.
- Todos os dados de conta são isolados por `auth.uid()` e políticas RLS.
- Convites privados precisam validar token, expiração, permissões e revogação
  **no servidor**, nunca confiando em flags no endereço.
- Testes de duas contas devem impedir leitura ou escrita cruzada.
- Dependabot cria PRs, nunca faz merge automático para produção.
- Backups completos devem ser cifrados e guardados **fora do repositório público**,
  com teste periódico de restauração. Supabase Free não inclui backup automático.

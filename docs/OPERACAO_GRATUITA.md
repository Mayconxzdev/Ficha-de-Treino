# Operação gratuita e longevidade do TreinoFicha

## Serviço público sem cobrança

Os usuários utilizam https://treinoficha.netlify.app e podem instalar o PWA,
criar/importar fichas, registrar séries, evolução e fotos opcionais. A fonte
aberta do GitHub é para revisão e contribuições, não um requisito de uso.

## Infraestrutura atual

| Componente | Uso | Limitação |
|---|---|---|
| Netlify | Hospedagem PWA, HTTPS, deploy da main | Plano gratuito com créditos mensais |
| Supabase Auth | Entrar com Google | Limites do plano; precisa manter o OAuth |
| Supabase Database | Fichas, histórico, personal, convites e RLS | 500 MB no Free |
| Supabase Storage | Fotos privadas de avaliações | 1 GB no Free |
| GitHub | Código, issues, PRs, Dependabot, CI | Workflows agendados dependem das regras do GitHub |
| free-exercise-db | Fotos e metadados | Revisão fixa e monitorada, sem garantir disponibilidade perpétua |

Fontes oficiais atuais:
- https://supabase.com/pricing
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://supabase.com/docs/guides/platform/backups
- https://www.netlify.com/pricing/
- https://www.netlify.com/open-source/

## Plano Open Source do Netlify

O projeto gratuito e sem fins comerciais pode **se candidatar** ao
[Netlify Open Source](https://www.netlify.com/open-source/). A aprovação não
é automática. A licença MIT, este código de conduta e o link à Netlify
ajudam a cumprir os requisitos públicos. Confirmar elegibilidade no formulário.

## Atualização automática sem atualizações perigosas

- Dependabot sugere PRs de npm e GitHub Actions; CI roda antes do merge.
- Toda segunda-feira, GitHub Actions verifica a fonte externa e seus caminhos.
- Catálogo de produção usa revisão fixa, sem absorver mudanças silenciosas.
- Somente commits testados na `main` iniciam deploys de produção.
- Novos fornecedores NÃO devem ser adicionados só porque são gratuitos.

## Backups: requisito pendente para uso público amplo

O Free do Supabase **não tem backups automáticos**. O usuário consegue
exportar seus próprios dados, mas isso NÃO substitui o backup central.

Antes de divulgar para muitas pessoas, preparar:
1. Cópias cifradas do PostgreSQL pelo `supabase db dump` para destino privado.
2. Backup separado dos objetos do Storage: dumps do banco guardam referências,
   **não os arquivos de fotos**.
3. Retenção e exclusão por prazo, exportação por usuário e recuperação testada.
4. Credenciais via secretos de ambiente, jamais no repositório ou nos logs.
5. Teste periódico de restauração em projeto separado, com dados protegidos.
6. Alertas de uso da cota, principalmente fotos e tráfego de mídia.

Este fluxo precisa de destino privado de armazenamento e autorização antes de
ser configurado. Não se deve publicar backups dos alunos como artifacts de um
repositório público, mesmo que os workflows estejam funcionando.

## Privacidade e consentimento

Fichas, medidas e fotografias são dados pessoais. Cada conta só pode acessar
dados próprios, salvo compartilhamentos explícitos e revogáveis. Minimizar
coleta, explicar retenção, oferecer exportação e exclusão, e cumprir regras
brasileiras aplicáveis (LGPD) antes de ampliar o público.

## Disponibilidade

O Supabase Free pode pausar depois de uma semana de baixa atividade.
Não há garantia de hospedagem gratuita ilimitada por anos. A arquitetura aberta,
backups e possibilidade de migração são o que permitem continuidade.

# Implantação

## Ambientes
Use Supabase de teste/local e .env.local com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Variáveis VITE são públicas. Nunca inclua service_role, segredo Google ou senha do banco. Node 22, npm ci, npm run dev (porta 3000). O build público conserva configuração publishable existente; desenvolvimento não faz fallback para produção.

## Netlify
Conecte o repositório à main. O netlify.toml define Node 22, npm run build, saída dist, fallback SPA e cabeçalhos. Não há Netlify Functions. Domínio público https://treinoficha.netlify.app. Verifique o commit do deploy e manifeste/ícones/service worker via HTTPS, não apenas o build local. Mantenha VITE_ENABLE_ACCOUNT_DELETION=false até o procedimento de ativação.

## Google OAuth
Crie cliente Web no Google Cloud, com tela de consentimento e público adequados. Configure origin público e ambiente de teste. O redirect autorizado pelo Google é https://<project-ref>.supabase.co/auth/v1/callback. No Supabase Auth, habilite Google e registre Client ID e Client Secret somente no painel. Configure Site URL e redirects exatos para o domínio e localhost de teste; não use wildcard amplo em produção. Confirme login com duas contas descartáveis antes de divulgação.

## Banco e funções
Os SQL em supabase/migrations documentam a base e o histórico do projeto; há arquivos de referência com prefixos históricos repetidos, que não correspondem exatamente aos IDs de migração já aplicados na instância pública. Antes de usar supabase db push, compare supabase migration list e o schema real em ambiente isolado, reconciliando o histórico sem repetir DDL. Não renomeie/repare o histórico remoto às cegas. Para nova instância, aplique a referência treino_diary, compartilhamento/fotos, personal, e restrição de RPC interno se ele existir. Revise grants, buckets privados e RLS. As funções atuais training-share e training-offer em produção permanecem nas versões compatíveis já publicadas.

Os arquivos de account deletion e retirada do legado em supabase/operations são propostas de operação coordenada, não migrações automáticas. As novas funções no código dependem do guard SQL e não devem ser publicadas isoladamente. Leia [exclusão](EXCLUSAO_CONTA.md), [backup](OPERACAO_BACKUP.md) e [testes](TESTES.md).

## Publicação
Use PR com CI aprovado, merge em main e confirme publicação real. Não aplique SQL destrutivo na mesma operação de publicação visual. Preserve o deploy anterior como rollback, e reverta somente código compatível; não reverta esquema por tentativa.

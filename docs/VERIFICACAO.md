# Verificação — 08/12/2026

## Implementação
- Base: ZIP do aplicativo React/Vite/TypeScript já disponibilizado em conversa anterior.
- Login obrigatório com Google (`src/auth/AuthGate.tsx`), sem permitir navegação pela ficha antes da sessão autenticada.
- `src/cloud/scopedStorage.ts`: armazenamento local isolado por Supabase User ID.
- Cada usuário pode modificar exercícios, carga, séries e equipamentos, mantendo histórico em snapshots.
- A ficha inicial é um modelo personalizável de A a E. PDF pessoal removido do site público.
- `netlify.toml`: build e fallback de SPA, Node 22.
- API Supabase: projeto `kdjfabewdldvcrharzzp`, tabela `public.treino_diary` já existente e RLS ativa.

## Testes realizados
- 35/35 testes de lógica passaram por transpilação TypeScript e `node --test`.
- Teste de RLS em transação revertida: uma sessão com outro `auth.uid()` não lê a linha do primeiro usuário (0 retornadas). Sem dados persistidos.
- Análise sintática de código TS/TSX por `transpileModule` sem diagnóstico sintático.

## Limitações — para não confundir com homologação completa
- **Não foi realizado `npm install` ou build Vite real** porque o ambiente não consegue resolver `registry.npmjs.org` (EAI_AGAIN). O script do GitHub `publicar-no-github.bat` faz esses testes antes do push.
- **Não foi testado login Google real.** O provedor OAuth do Google precisa do Client ID e Secret criados por você no Google Cloud, gravados no Supabase Auth; há um guia completo na raiz.
- O repositório conectado pelo GitHub estava vazio na inspeção. A publicação do código exige execução do script de push pelo usuário autenticado no Windows (não há um canal de transferência de arquivos do container para o GitHub via este conector).
- Netlify, domínio e OAuth não são considerados ativos até completar o assistente web e testar em navegador.
- Nenhum registro anterior da tabela `treino_diary` foi apagado, restaurado ou alterado.

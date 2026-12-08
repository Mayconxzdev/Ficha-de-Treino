# Publicar a ficha — GitHub + Netlify + login Google

**Status:** o código já usa o Supabase existente. Falta habilitar o provedor Google no painel
com o **Client ID e Client Secret** criados por você no Google Cloud. Nenhum segredo
privado deve ser colocado no repositório, no frontend ou em mensagens públicas.

## 1. GitHub — código-fonte já enviado

O projeto foi publicado **diretamente na branch `main`**:
https://github.com/Mayconxzdev/Ficha-de-Treino

O GitHub Actions passou com sucesso em `npm install`, TypeScript,
testes e build Vite de produção:
https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48056717795

**Não execute `publicar-no-github.bat` para esta publicação.** Esse script foi
mantido somente para atualizações futuras no seu computador. No Netlify,
selecione o repositório acima e configure os campos abaixo.

## 2. Netlify — campos da tela

Link de importação: https://app.netlify.com/start

| Campo da tela | Valor |
| --- | --- |
| Team | Mayconxzdev's team |
| Project name | `treinoficha` se ainda estiver disponível |
| Branch to deploy | `main` |
| Base directory | **deixar vazio** (o `package.json` está na raiz) |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | deixar padrão/vazio; o app não precisa de functions |

O arquivo `netlify.toml` já guarda build, Node 22 e fallback SPA. Não precisa preencher
variáveis para usar o **projeto Supabase Treino**: a URL e a chave **publishable**
estão como valores públicos padrão no código. Se quiser mudar de Supabase depois,
use `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no Netlify.

Depois do Deploy, se o nome não mudar, a URL será:
`https://treinoficha.netlify.app`

## 3. Google Cloud — configurar consentimento e credenciais

Abra https://console.cloud.google.com/auth/overview

1. Selecione/crie um projeto Google Cloud de autenticação. Em **Branding** defina
   nome do app `Minha Ficha`, email de suporte e demais campos exigidos.
2. Em **Audience**, selecione **External** para permitir qualquer conta Google.
   Caso a página esteja em modo Testing, inclua o seu email como Test user para
   testar; passe para **In production** quando for abrir a todos.
3. Em **Clients** crie **OAuth client ID** do tipo **Web application**.
4. **Authorized JavaScript origins**:
   - `https://treinoficha.netlify.app`
   - `http://localhost:3000` (apenas enquanto estiver testando)
5. **Authorized redirect URIs** (no Google Cloud, NÃO é o domínio Netlify):
   - `https://kdjfabewdldvcrharzzp.supabase.co/auth/v1/callback`
6. Copie **Client ID** e **Client Secret** gerados; não publique o Secret.

Documentação oficial: https://supabase.com/docs/guides/auth/social-sign-in/auth-google

## 4. Supabase — ativar Google e informar URLs

Em https://supabase.com/dashboard/project/kdjfabewdldvcrharzzp/auth/providers
ative o provedor **Google** e preencha **Client ID** e **Client Secret** do passo 3.

Em https://supabase.com/dashboard/project/kdjfabewdldvcrharzzp/auth/url-configuration :

- **Site URL:** `https://treinoficha.netlify.app`
- **Redirect URLs:**
  - `https://treinoficha.netlify.app/**`
  - `http://localhost:3000/**` (opcional para testes)

Se o domínio Netlify efetivo for outro, substitua `treinoficha` nos dois painéis.
Se futuramente usar domínio próprio, adicione-o nos dois painéis também.

## 5. Verificação de ponta a ponta

1. Abra o site Netlify em janela anônima; a ficha não deve aparecer antes do login.
2. Clique **Continuar com Google**, confirme sua conta e volte ao site.
3. Abra **Minha evolução → Nuvem e backup** e verifique `sincronizado`.
4. Marque uma série, digite uma carga, aguarde `sincronizado` e atualize a página.
5. Finalize um treino e confira o histórico. Em outro navegador, use **a mesma conta**.
6. Entre com **outra conta Google** e confira que ela NÃO vê a ficha/cargas da anterior.
7. Exporte o backup JSON de teste; restaure para testar a recuperação.

## Cuidados

- A tabela `public.treino_diary` usa a coluna `user_id` com `auth.uid()` em RLS,
  protegendo os dados de cada conta, todos na **mesma instância Supabase**.
- O repositório público não deve conter Service Role Key, Client Secret Google,
  senhas, screenshots pessoais ou PDFs pessoais.
- Um site em outro domínio não tem acesso ao `localStorage` da versão antiga.
  Para resgatar as cargas anteriores, exporte um backup do site antigo e importe-o.
- Não execute novamente a migração SQL em um projeto já configurado sem inspecioná-lo.
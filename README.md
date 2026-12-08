# Minha Ficha — React + Vite + Supabase + Google OAuth

Aplicativo em PT-BR para registrar exercícios, séries, cargas, histórico, evolução
corporal, fichas importadas por PDF e variações de exercícios. Layout responsivo,
cronômetro, catálogo visual, backup JSON e instalação no celular como PWA.

## Publicar em Netlify

**Abra primeiro [`DEPLOY_NETLIFY_GOOGLE.md`](./DEPLOY_NETLIFY_GOOGLE.md).** Lá estão
os valores exatos dos campos que aparecem na tela do Netlify e o passo a passo
para habilitar o login Google, incluindo os URLs exatos do Supabase.

No Windows, após extrair o projeto, rode `publicar-no-github.bat`. Este script
valida o projeto e tenta enviar tudo a https://github.com/Mayconxzdev/Ficha-de-Treino
usando a sua autenticação Git existente. O repositório pode então ser conectado
ao Netlify, com `main`, base vazia, `npm run build` e publicação `dist`.

## Executar localmente

Node.js 22+, depois:

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` (configure-o em Supabase Auth Redirect URLs).

```bash
npm run lint
npm run test
npm run build
```

## Funcionamento dos dados

Cada usuário entra com sua **própria conta Google**. O `user.id` do Supabase é a
chave para uma linha privada em `public.treino_diary`, com RLS por `auth.uid()`.
No navegador, o fallback offline usa chaves separadas por usuário; sair ou entrar
com outra conta não mistura os históricos.

A sincronização guarda a ficha editável, séries marcadas, peso, medidas, sessões
finalizadas e fichas arquivadas. Quando há versões locais e remotas distintas,
o aplicativo mostra opções explícitas de mesclar/usar uma delas. `revision` protege
contra edições concorrentes e existe exportação manual de backup JSON.

Novas contas começam com um **modelo personalizável** de cinco dias, baseado
nas divisões A–E. O modelo não publica o PDF pessoal do desenvolvedor. O usuário
pode editar todo exercício/equipamento ou importar uma ficha própria em PDF/texto.

Importante: os arquivos e cargas do site anterior em outro domínio **não são
migrados automaticamente**. Para recuperar os valores de antes, leia
`ferramentas/exportar-progresso-do-site-antigo.js` e importe o JSON obtido no
menu **Minha evolução → Nuvem e backup**.

## Segurança

`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` são dados **públicos** que
podem ser enviados ao navegador. O código fornece fallback público para a
instância Supabase `Treino` e aceita sobrescrita via variáveis do Netlify.
O **Client Secret Google** é configurado **somente no painel Supabase**.
`service_role`, `sb_secret_...` e demais segredos **não pertencem ao frontend**.
Não remova as regras de RLS existentes para permitir acesso anônimo.

## Qualidade e limites

Foram executados testes unitários de lógica com a implementação publicada neste
pacote; o build Vite e a autenticação Google em produção dependem de Node/npm
com rede e da configuração do provedor. Consulte `docs/VERIFICACAO.md` para os
testes e limites específicos verificados nesta execução.

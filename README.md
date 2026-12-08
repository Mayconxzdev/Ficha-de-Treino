# Minha Ficha — React + Vite + Supabase + Google OAuth

Aplicativo em PT-BR para registrar exercícios, séries, cargas, histórico, evolução
corporal, fichas importadas por PDF e variações de exercícios. Layout responsivo,
cronômetro, catálogo visual, backup JSON e instalação no celular como PWA.

## Visualização e compartilhamento V4

O acesso por link agora usa a mesma interface da ficha do aluno (cards e painel lateral), sem controles de anotação ou edição para visitantes. Personal autorizado com Google pode alterar o plano, sem alterar o histórico. Veja `docs/COMPARTILHAMENTO_VISUAL_V4.md`. Novos usuários recebem apenas as opções Importar ou Criar ficha e não gravam a ficha de exemplo automaticamente.

## Publicar em Netlify

**Abra primeiro [`DEPLOY_NETLIFY_GOOGLE.md`](./DEPLOY_NETLIFY_GOOGLE.md).** Lá estão
os valores exatos dos campos que aparecem na tela do Netlify e o passo a passo
para habilitar o login Google, incluindo os URLs exatos do Supabase.

**Código já publicado:** https://github.com/Mayconxzdev/Ficha-de-Treino,
na branch `main`. O GitHub Actions confirmou `npm install`, TypeScript,
testes e `npm run build` em 08/12/2026. Conecte o repositório ao Netlify
com `main`, base vazia, `npm run build` e publicação `dist`.

O arquivo `publicar-no-github.bat` é **opcional**, para atualizações futuras
realizadas localmente. Você não precisa executá-lo para esta versão.

## Atualização: treino por série e catálogo ampliado (08/12/2026)

Leia [docs/EVOLUCAO_SERIES_CATALOGO_2026.md](docs/EVOLUCAO_SERIES_CATALOGO_2026.md).
O usuário pode criar uma ficha vazia, importar PDF com texto ou escolher modelo.
Cada série aceita carga, repetições reais, tempo e notas, com histórico e referências anteriores.
A mídia não é mais inferida de exercício parecido; um catálogo extra aberto pode ser consultado sob demanda.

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

A execução de CI no GitHub
https://github.com/Mayconxzdev/Ficha-de-Treino/actions/runs/48061856167
terminou com sucesso em 08/12/2026: instalação de dependências, TypeScript,
testes e build Vite de produção. O login Google real exige ativação do OAuth no
Google Cloud e Supabase e testes no domínio publicado. Consulte
`docs/VERIFICACAO.md` para detalhes.

## Compartilhamento com personal e evolução fotográfica (v3)

- **Compartilhar → Acompanhar:** link privado revogável, sem login, com controles separados de cargas, medidas e fotos.
- **Compartilhar → Editar:** convite a um e-mail Google específico. O personal edita divisões e exercícios autenticado; nunca recebe permissão para alterar históricos do aluno.
- **Evolução → Medidas:** avaliações por data, comparação histórica e até quatro fotos opcionais por registro, em bucket privado Supabase.
- **Criar Treino F/G/H:** botão mais visível para criar e renomear quantas divisões precisar, inclusive pelo celular.

Backend adicional: `supabase/migrations/20261208_sharing_and_body_photos.sql` e `supabase/functions/training-share/index.ts`. Documentação completa em [`docs/COMPARTILHAMENTO_PERSONAL_MEDIDAS.md`](docs/COMPARTILHAMENTO_PERSONAL_MEDIDAS.md). **Nunca coloque a chave de serviço do Supabase no Netlify, em arquivos públicos ou no repositório.**
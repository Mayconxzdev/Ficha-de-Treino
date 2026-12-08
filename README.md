# TreinoFicha — treine gratuitamente pelo site ou aplicativo

> **V10 em homologação:** veja [evidências e roteiro de lançamento](docs/RELEASE_V10.md), [backup administrativo](docs/OPERACAO_BACKUP_V10.md) e [ativação segura da exclusão de conta](docs/EXCLUSAO_CONTA_V10.md). Esta branch contém melhorias que ainda dependem de publicação coordenada; não confunda CI verde com ambiente público homologado.

**[ABRIR O TREINOFICHA · GRATUITO](https://treinoficha.netlify.app)**

Qualquer pessoa pode entrar com Google, **importar ou criar sua ficha**, registrar
séries e cargas, acompanhar a evolução e instalar o PWA no celular. Personal
pode organizar fichas de vários alunos. **Não é necessário acessar o GitHub
nem entender programação para usar.**

O aplicativo não cobra mensalidade, não tem anúncios e foi concebido como
projeto comunitário sem fins comerciais. O código original está sob licença
MIT. Consulte [CONTRIBUTING.md](CONTRIBUTING.md) para colaborar,
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) para os direitos de mídias,
e [docs/CATALOGO_E_SUSTENTABILIDADE.md](docs/CATALOGO_E_SUSTENTABILIDADE.md)
para manutenção responsável. Gratuidade depende dos limites da infraestrutura
de terceiros; o serviço não deve prometer capacidade ilimitada.

---

## Implementação React + Vite + Supabase + Google OAuth

Aplicativo em PT-BR para registrar exercícios, séries, cargas, histórico, evolução
corporal, fichas importadas por PDF e variações de exercícios. Layout responsivo,
cronômetro, catálogo visual, backup JSON, backup pessoal cifrado com fotos (V10) e instalação no celular como PWA.

## Visualização e compartilhamento V4

O acesso por link agora usa a mesma interface da ficha do aluno (cards e painel lateral), sem controles de anotação ou edição para visitantes. Personal autorizado com Google pode alterar o plano, sem alterar o histórico. Veja `docs/COMPARTILHAMENTO_VISUAL_V4.md`. Novos usuários recebem apenas as opções Importar ou Criar ficha e não gravam a ficha de exemplo automaticamente.

## Publicar em Netlify

**Abra primeiro [`DEPLOY_NETLIFY_GOOGLE.md`](./DEPLOY_NETLIFY_GOOGLE.md).** Lá estão
os valores exatos dos campos que aparecem na tela do Netlify e o passo a passo
para habilitar o login Google, incluindo os URLs exatos do Supabase.

**Código já publicado:** https://github.com/Mayconxzdev/Ficha-de-Treino,
na branch `main`. O GitHub Actions confirmou `npm ci`, TypeScript,
testes e `npm run build
npm run verify:pwa` em 08/12/2026. Conecte o repositório ao Netlify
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
npm ci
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
contra edições concorrentes. Na V10 há um journal local e uma cópia transacional IndexedDB, além de exportação manual JSON ou cifrada.

Novas contas começam sem a ficha particular do desenvolvedor, com opções de criar ou importar sua própria ficha. O usuário pode editar exercícios e equipamentos ou importar PDF/texto.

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

## Instalação no celular (PWA)

O Meu Treino foi preparado como **PWA instalável**: Chrome no Android pode exibir uma janela de instalação; no iPhone/iPad o menu **Compartilhar → Adicionar à Tela de Início** cria o ícone. Funciona também pelo menu de instalação do navegador no computador. Não se trata de um APK nem de um app da App Store/Google Play.

- Abra **https://treinoficha.netlify.app** com internet e faça login Google.
- Toque em **Instalar** no cabeçalho para abrir o prompt disponível ou as instruções específicas do aparelho.
- Ao iniciar pelo ícone, a interface abre como aplicativo independente, sem a barra normal de endereços.
- Com uma sessão local já válida, o app pode abrir a interface sem internet após o primeiro carregamento conectado. As alterações de séries ficam no armazenamento local isolado por conta e são conferidas com o Supabase na reconexão. O aplicativo não considera uma edição offline sincronizada até receber confirmação do banco; conflito de versões não é sobrescrito sem aviso.
- As imagens de exercícios, o catálogo remoto, fotos privadas, Google Auth e os links compartilhados precisam de rede para funcionar completamente. Se a sessão expirar durante ausência de rede, será necessário reconectar para entrar novamente.
- As atualizações são aplicadas por uma ação do usuário, para não recarregar a ficha enquanto uma série está sendo registrada.

**Validação:** `npm run lint && npm run test && npm run build && npm run verify:pwa`. O build escreve um service worker em `dist/sw.js` com os arquivos estáticos reais gerados pelo Vite; nunca armazena respostas da API, tokens OAuth ou fichas pessoais no cache do service worker.

Guia e checklist de teste por dispositivo: [`docs/PWA_CELULAR.md`](docs/PWA_CELULAR.md).


## Auditoria V6 e espaço do personal

O aluno pode importar/criar a própria ficha. O profissional usa a área **Personal** para criar fichas separadas por aluno, editar ou importar exercícios e gerar convites opcionais de adoção. O aluno só recebe a ficha na própria conta após login Google e confirmação; histórico prévio é preservado. Veja [`docs/AUDITORIA_PERSONAS_E_ARQUITETURA_V6.md`](docs/AUDITORIA_PERSONAS_E_ARQUITETURA_V6.md) e [`docs/PERSONAL_IMPLANTACAO_V6.md`](docs/PERSONAL_IMPLANTACAO_V6.md). A instalação da migração e Edge Function `training-offer` é obrigatória para esse recurso e está descrita no repositório.
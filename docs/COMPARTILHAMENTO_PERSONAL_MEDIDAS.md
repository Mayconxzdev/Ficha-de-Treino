# Minha Ficha v3 — Compartilhamento vivo, personal e fotografias de evolução

## O que muda

A antiga opção `#ficha=...` continua legível como uma **cópia estática** sem login (compatibilidade); não recebe atualizações. O botão **Compartilhar** agora oferece:

1. **Acompanhar**: link `/#share=TOKEN` de 256 bits, sem login, mostra a ficha **atual** lida do Supabase. O dono escolhe se exibe sessões/cargas, medidas e fotografias. Se não autorizar, os campos privados **não são enviados**. Pode expirar após 1, 7, 30, 90 ou 365 dias e pode ser revogado.
2. **Personal editar**: link `/#coach=TOKEN`, associado ao e-mail Google convidado. O professor pode ver o que foi explicitamente compartilhado **sem login**, mas só edita o **plano** depois de entrar pela conta Google autorizada. Nunca pode alterar `progress`, `sessions`, `measurements`, `archivedPlans` diretamente nem operar em contas de outros alunos.

**Importante:** um link de acompanhamento é uma senha de acesso de leitura; não encaminhe sem consentimento. O aplicativo armazena somente o SHA-256 do token, nunca a chave inteira; depois de fechar o modal, gere um novo link se precisar. Qualquer foto baixada por alguém não pode ser apagada do dispositivo remoto mesmo após revogar.

## Atualização automática e conflitos

- O aluno registra peso, séries e medidas na própria conta, com gravação local + Supabase e controle de revisão.
- O personal edita somente o JSON `plan` usando uma função segura com autorização de token + identidade Google e comparação de `revision`. Uma edição do professor arquiva o plano anterior, sem remover histórico, séries ou fotos.
- Quando a ficha muda na nuvem, o aluno recebe a atualização ao voltar à aba (e em checagens periódicas), **somente** se não houver alterações locais pendentes. Caso contrário, o app mostra o conflito e permite escolher a mesclagem. A opção padrão de mesclar privilegia a versão local do plano; se o personal modificou a ficha, o aluno deve conferir essa escolha.
- Trocar a identidade de um exercício cria um ID novo, para não reutilizar cargas antigas num movimento diferente.

## Histórico de medidas e fotos

- Cada avaliação recebe ID e data. Exemplos: 08/12/2026 e 08/01/2027 permanecem como dois registros independentes. São mostradas a diferença da primeira para a última medição e todas as fotografias vinculadas a cada data.
- Até quatro fotos JPG/PNG/WEBP de até 8 MB originais por avaliação. O navegador compacta em JPEG de até 1600 px e envia a um bucket **privado** (`body-progress-private`) no caminho `{uid}/{id-avaliacao}/{uuid}.jpg`.
- RLS de Storage permite leitura/upload/exclusão apenas ao dono; o serviço de compartilhamento concede links assinados de **cinco minutos** somente quando o dono escolhe compartilhar fotos. Os links de visualização não permitem upload, edição ou exclusão.
- Excluir uma avaliação apaga suas fotos do bucket e depois retira o registro do histórico. Se a exclusão da foto falhar, o registro permanece para permitir tentar novamente.
- O arquivo JSON de backup contém o **caminho** das fotos, não os bytes. A migração para outro projeto Supabase exige copiar também as imagens.

## Backend

SQL: `supabase/migrations/20261208_sharing_and_body_photos.sql` cria a tabela `public.training_shares` com RLS por `auth.uid()` e o bucket privado. **Não toca em `public.treino_diary`**.

Função `supabase/functions/training-share/index.ts` atua em URL pública. É publicado com `verify_jwt = false` **intencionalmente** para permitir leitura sem login; o próprio código valida o token secreto, expiração, revogação e permissões. Edição exige adicionalmente token de sessão verificado pelo Supabase Auth e e-mail exato do personal. A função usa uma chave secreta **somente no ambiente Edge**, nunca no browser.

No painel Supabase, o deploy de `training-share` deve estar ativo; `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` normalmente são disponibilizadas automaticamente no ambiente de funções hospedadas. Caso esteja usando variáveis customizadas, nunca configure a chave secreta no Netlify.

## Treino F, G, H…

`Criar Treino F` aparece após A–E; a nomenclatura é automática até `Treino Z`, `Treino AA` etc., mas pode ser renomeada para *Full body* ou outro título. O botão existe também em telas pequenas. Adicionar ou remover uma divisão não apaga sessões anteriores.

## Limitações verificáveis

- O personal precisa autenticar sua própria conta Google autorizada **para editar**; quem tem apenas o link de leitura não pode editar.
- O compartilhamento com fotos cria URLs assinadas temporárias; é esperado atualizar a página depois de cinco minutos para carregar imagens novas.
- Para um uso em produção com muitos usuários, é recomendável implementar limite de tentativas e observabilidade no Edge, além dos tokens de alta entropia já utilizados. O serviço atual não é um prontuário médico.
- PDFs de imagens sem texto selecionável ainda não recebem OCR automático.
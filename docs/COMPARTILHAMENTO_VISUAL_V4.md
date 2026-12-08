# Ficha V4 — visualização unificada e novos usuários

## Objetivo

A página aberta por convite utiliza a mesma linguagem de interface que o aplicativo do aluno: navegação pelas divisões, coluna de cards com miniatura, séries, carga/repetições e coluna lateral com execução e músculos. O tema claro/escuro é preferência de cada navegador, não parte da permissão.

## Permissões

- Acompanhante: leitura apenas. Visualiza séries/cargas correntes e histórico **somente** quando o dono autorizou esses campos ao criar o convite. Não há botões de concluir série, registrar carga ou editar ficha.
- Personal convidado: pode ver a mesma estrutura, entrar com a conta Google autorizada, editar exercícios, movimentar e remover, criar divisões, sem alteração direta do histórico realizado. A verificação definitiva ocorre no Supabase (capacidade/identidade/revisão do documento), nunca apenas pelo estado da UI.
- Ao tocar um exercício no celular, abre-se o painel de execução em uma folha inferior, como no app principal.

## Contas novas

Uma conta ainda não configurada vê somente as opções **Importar PDF/texto** ou **Criar ficha do zero**. A ficha modelo não é gravada na nuvem até a pessoa escolher. O cancelamento da importação retorna às opções; perfis já configurados continuam com sua ficha salva.

## Migração segura da ficha existente

O projeto Supabase já continha a estrutura exata das divisões A–E e exercícios correspondentes ao PDF `Ficha de Treino - Maycon Ferreira`, datado de 02/12/2026. No banco pessoal, a mudança foi **apenas de metadados**, de `source=template` para `source=pdf`, com nome, objetivo e ciclo reais. Foram mantidos ids de exercício, 2 registros de progresso, os demais campos de diário e a mesma conta. Essa operação não importa cargas supostas nem sobrescreve exercícios.

## Verificação de publicação

Execute `npm run lint`, `npm run test` e `npm run build`. No Netlify, valide tanto um link de visualização em janela anônima quanto um convite de personal com a conta Google vinculada. Confira a restrição de cargas quando a opção de compartilhamento de histórico estiver desativada.

O conteúdo do PDF pessoal não é enviado para o repositório público.
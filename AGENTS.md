# Meu Treino — instruções para agentes

## Objetivo e limites
O produto deve facilitar ficha, registro de séries, progressão e entrega de fichas pelo personal. Priorize celular, português brasileiro, acessibilidade, rapidez, privacidade e ausência de complexidade comercial. Não adicione IA de prescrição, rede social, pagamentos ou novos serviços sem solicitação.

## Antes de editar
- Confira branch, HEAD, git status, README, arquitetura e guia de implantação.
- Preserve mudanças de terceiros. Use uma branch curta e PR; não reescreva o histórico nem publique dados reais.
- Use Node 22 e npm ci. Não use o Supabase de produção para desenvolvimento ou fixtures.
- Não copie tokens, bancos, fotos, fichas de usuários ou backups para repositório, CI, servidor da empresa ou chat.

## Onde trabalhar
- src/components: telas e controles; App.tsx coordena os fluxos.
- src/utils e src/data: domínio, treino, parser, OCR e fontes.
- src/cloud e src/hooks: autenticação, journal, sincronização e backup.
- src/trainer: planos, convites e adoção preservando histórico.
- src/pwa e scripts: instalação, assets, service worker e verificações.
- supabase: SQL, políticas e Edge Functions. Não aplique migrações de referência à produção automaticamente.

## Regras invariantes
- Não sobrescrever histórico, registros de outro usuário ou alterações locais pendentes. Revisões otimistas e confirmação de sincronização são obrigatórias.
- Diferencie carga prescrita de carga realizada. Preserve unidades e equipamento.
- Não arquivar uma ficha inteira após editar/remover um exercício ou divisão. Arquive um ciclo apenas quando o usuário realmente iniciar/substituir outra ficha, com confirmação.
- Versões de edição antigas não são ciclos e nunca devem aumentar contagens de treinos; conte somente séries realizadas, sem duplicar sessões que compartilham planId.
- Exclusão de cópia arquivada deve preservar sessões, medidas, fotos, campos privados e seus IDs. Replicar marcadores de exclusão entre dispositivos para impedir ressurreição.
- Ao sugerir a próxima ficha, use identidade exata de movimento e equipamento para comparar histórico. Mostre a última carga como registro, nunca como prescrição ou diagnóstico automático.
- Use somente demonstrações com licença comprovada e correspondência exata. Sem correspondência, apresente instruções e aviso, nunca um exercício aleatório.
- OCR local opcional, pesado sob demanda; não enviar PDF à nuvem sem autorização.
- Nunca desabilitar RLS ou autorização no servidor para fazer um teste passar.
- Exclusão e retirada do legado exigem backup real restaurado, QA isolado e aprovação conforme docs. Não remova dados para limpar branches.

## Validação
npm run lint, npm test, npm run build, npm run verify:pwa, npm run verify:bundle. Para mudanças relevantes, rode QA de navegador e ensaios SQL. Use dados fictícios. Registre comandos, resultados, commit e limitações; não confunda mock com homologação real.

# Contribuir com o TreinoFicha

**Para usar o app gratuitamente:** abra https://treinoficha.netlify.app — não é
necessário instalar Git, programar ou criar conta no GitHub.

**Para contribuir com código, traduções ou exercícios:**

1. Abra uma issue descrevendo o erro ou melhoria e o cenário afetado.
2. Trabalhe numa branch e envie um pull request pequeno e revisável.
3. Rode `npm ci`, `npm run lint`, `npm run test`,
   `npm run build` e `npm run verify:pwa`.
4. Não coloque informações pessoais, chaves Supabase privadas, dados reais
   de alunos, fotografias íntimas ou segredos de API nos commits.
5. Toda nova fonte de exercícios precisa documentar licença, origem,
   ID estável, equipamento, variação, instruções e direito de uso da mídia.
   Não adicione um vídeo ou GIF simplesmente porque aparece no Google.
6. Uma mudança em exercícios deve ter teste de variação (barra vs. halter,
   máquina vs. peso corporal, inclinação, unilateralidade). Use correspondência
   exata; nunca mostre mídia semelhante como se fosse a execução correta.
7. Alterações no banco Supabase e sincronização offline exigem migração,
   política RLS e teste que garanta isolamento entre duas contas.

**Deploy:** nenhum PR é publicado automaticamente em produção; Netlify publica
a branch `main` após revisão e aprovação dos testes.

Código: MIT em LICENSE. Terceiros: veja THIRD_PARTY_NOTICES.md.

Consulte [Testes](docs/TESTES.md) e execute também npm run verify:bundle.

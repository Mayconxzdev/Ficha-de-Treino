# Demonstrações V11 — política de identidade, qualidade e offline

## Resolução
1. ExerciseGymGifsDB v1.1.0, por identidade estável e equipamento compatível; não escolher GIF por músculo ou similaridade textual. A autorização de uso da fonte principal foi informada pelo responsável do projeto.
2. Workout Free Videos v2.0.0 (CC0), exclusivamente variantes explícitas sem GIF equivalente. Clips locais de tríceps testa barra W, desenvolvimento militar e elevação pélvica.
3. Ilustração anatômica/3D legada apenas quando não existe mídia prioritária e há associação exata, com crédito explícito. Nunca disfarçar ilustração ou quadros extraídos de GIF como fotos reais.
4. Fotografia free-exercise-db, revisão de identidade/pegada/equipamento. Uma posição estática legítima (pendurada passiva) usa uma única foto, sem inventar repetições. Não duplicar imagem para preencher a sequência.
5. Quando não houver mídia exata autorizada, mostrar disponibilidade real e instruções. A barra H e mobilidade com bastão têm links externos específicos; não baixar conteúdo externo sem licença.

## Mídia
- 1.323 IDs do catálogo principal preservados, com 228 registros com pares fotográficos (anteriormente 221).
- 87 animações prioritárias convertidas para WebP animado, resolução nativa, sequência de quadros e temporização preservadas salvo mínimo de 20 ms. Os GIFs originais continuam sendo fallback; os demais são carregados sob demanda.
- Reproduzir automaticamente a mídia selecionada; pausa e preferência persistente. As listas usam miniaturas, nunca a animação em resolução reduzida como fonte de execução. Passo a passo permanece manual.
- Resolver central: src/data/exerciseDemonstrations.ts. Gerador incremental: scripts/generate-optimized-animations.py. Fonte de imagens: src/data/generated/reviewedPhotoPairs.json.

## Offline
- Cache separado de mídias públicas, com allowlist de caminhos/versionamento, sem dados privados, credenciais ou respostas Supabase. Até 400 entradas, limite de 12 MiB por arquivo quando Content-Length disponível, sujeito a cota do navegador.
- Preparar mídia da ficha automaticamente quando há conexão apropriada, ou manualmente em Mais. Contagem verifica armazenamento real, não flag persistida. Economizador de dados e conexão 2G evitam download automático. Mais de 180 arquivos novos requer preparação manual.
- Não baixar o catálogo inteiro na instalação. O estado offline cobre os arquivos realmente armazenados, não mídias inexistentes ou links externos. A limpeza/evicção do cache do navegador pode exigir nova preparação.

## Limites
- A revisão de identidade e imagens feita nesta rodada não substitui avaliação biomecânica individual por profissional habilitado. Não há 1.323 pares de fotografias nem tradução editorial integralmente revisada. Os 1.095 registros principais restantes sem par fotográfico podem oferecer posições ilustradas explicitamente identificadas.
- O acervo público do wger foi consultado para variantes especiais; registros de pendurada passiva e mobilidade com bastão não tinham mídias. Não foi adotada fonte de vídeos com procedência de direitos não demonstrada.
- Matriz automatizada: 1.912 exercícios, 20 métodos, 38.240 combinações; não equivale a testar visualmente todas as telas e variações.

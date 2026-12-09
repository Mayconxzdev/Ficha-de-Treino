# Auditoria de demonstrações — ExerciseGymGifsDB v1.1.0

## Fonte principal e cobertura
- 1.323 IDs únicos e arquivos GIF no GitHub, 19 grupos na fonte.
- Árvore verificada: ad35baa323b540705683bec22a7fb6d581a794d9.
- 1.323/1.323 URLs retornaram HTTP de sucesso e Content-Type image/gif na auditoria de 09/12/2026.
- A união dos catálogos preserva a representação dos 1.323 IDs; variantes com equipamento incompatível não recebem mídia por aproximação.
- 135 registros têm pares de fotografias associados por identidade ou crosswalk explícito. Não equivale a cobertura fotográfica integral.
- Nomes PT-BR existentes são aproveitados; os demais preservam nome original e aliases. A tradução integral ainda requer trabalho.

## Reprodução
GIF remoto como fonte preferencial, 3D contínuo MIT e ilustrações SVG como complementos. Fotografias continuam independentes. Não são baixados GIFs em massa no início do aplicativo nem gravados no repositório.

## Verificações
- 190 testes unitários aprovados.
- Lint, build, orçamento do bundle e PWA aprovados.
- npm audit de produção: zero vulnerabilidades.
- Browser Edge: carga dos GIFs de puxada com triângulo, supino reto e burpee; alternância fotográfica, ampliação, fechamento e renderização sem erro de JavaScript.
- A auditoria HTTP confirma disponibilidade e tipo de mídia, não revisão humana da biomecânica de cada arquivo. A revisão visual individual e cobertura fotográfica integral permanecem abertas.

## Reproduzir
- npx tsx scripts/generate-gym-gif-catalog.ts
- node scripts/audit-gym-gifs.mjs
- npm test

## Direitos de mídia
O mantenedor do ExerciseGymGifsDB declara expressamente não possuir direitos sobre os GIFs. A implementação usa as URLs originais, não republica os binários e registra a procedência; isso não substitui autorização para lançamento público. Não tratar os GIFs como MIT, CC ou domínio público.

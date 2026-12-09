# Auditoria de demonstrações — ExerciseGymGifsDB v1.1.0

## Fonte principal e cobertura
- 1.323 IDs únicos e arquivos GIF no GitHub, 19 grupos na fonte.
- Árvore verificada: ad35baa323b540705683bec22a7fb6d581a794d9.
- 1.323/1.323 URLs retornaram HTTP de sucesso e Content-Type image/gif na auditoria de 09/12/2026.
- A união dos catálogos preserva a representação dos 1.323 IDs; variantes com equipamento incompatível não recebem mídia por aproximação.
- 140 registros têm pares de fotografias associados por identidade ou crosswalk explícito. Não equivale a cobertura fotográfica integral.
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

## Revisão de 09/12/2026 — integridade e experiência

- 1.323/1.323 GIFs baixados e amostras do primeiro, intermediário e último quadro decodificadas. Zero GIFs estáticos, falhas e duplicatas binárias SHA-256.
- 1.594/1.594 fotografias distintas decodificadas integralmente; 796 exercícios na fonte fotográfica complementar. Índice local gerado, mídia sob demanda.
- Catálogo unificado: 2.014 opções após deduplicação, preservando os 1.323 IDs da fonte principal. 630 nomes do catálogo GIF usam nomes diferentes do original inglês; tradução controlada, não revisão linguística integral.
- Revisão visual de 71 pares curados e 23 GIFs candidatos. Ajustes no desenvolvimento na máquina, supino máquina, elevação frontal/lateral, crucifixo inverso, tríceps banco e goblet; não selecionar variação incompatível por semelhança.
- Miniatura estática, carregamento preguiçoso e alternativa de posições ilustradas quando não há par fotográfico real. Quadros extraídos do GIF não são fotografias humanas. Créditos recolhidos, instruções redundantes removidas, métricas opcionais podem ser recolhidas após registro.
- 194/194 testes automatizados; lint, build, PWA e orçamento de bundle aprovados; 0 vulnerabilidades npm audit de produção.
- Smoke Edge com conta fictícia e REST isolado: 320/390/768/1440px, modo claro/escuro, login, onboarding, ficha manual, registro e histórico, offline, importação/OCR, backup, convite, personal, PDF, subseções Eu, alternância foto/GIF, posições ilustradas e detalhes móveis. Não é validação clínica ou de produção real.
- Pendências: revisão humana individual de todos os movimentos, correspondência fotográfica integral (140 registros GIF têm pares), tradução integral e permissão dos autores dos GIFs. Rosca Scott barra H sem demonstração exata não deve usar mídia de outro aparelho.

Reprodução adicional: `node scripts/audit-gif-decode.mjs`; `python scripts/audit-photo-decode.py` (Pillow); `node scripts/e2e-smoke.mjs` (Playwright, preview e dados fictícios). Relatórios JSON e screenshots em `artifacts/`, ignorados pelo Git.

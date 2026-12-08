# Fontes de exercícios e direitos de terceiros

A licença MIT deste repositório cobre o **código original do TreinoFicha**.
Ela não transfere direitos sobre fotografias, animações, vídeos, marcas ou
conteúdo de terceiros hospedados fora deste repositório.

| Fonte | Como é usada | Estado da licença |
|---|---|---|
| yuhonas/free-exercise-db | Fotos e dados por consulta no navegador | Unlicense, base principal |
| JahelCuadrado/ExerciseGymGifsDB | Fonte histórica investigada (`v1.1.0`); não renderizada | Autor declara não possuir direitos (ativos originados em bibliotecas comerciais como Gym Visual); redistribuição vetada |
| wger (`wger.de`) | Não renderizada; vídeos com pessoas reais excluídos por política anatômica (`VERIFIED_ANATOMICAL_ANIMATIONS = {}`) | CC-BY-SA 4.0 nos vídeos humanos; sem animações anatômicas equivalentes abertas |
| kinetic-place/exercises-db | Fonte candidata de instruções, NÃO importada automaticamente | Texto e guias MIT; vídeos possuem direitos/licenças separados |
| RepDB/exercise-dataset / hasaneyldrm/exercises-dataset | Pesquisa; NÃO importada automaticamente | JSON aberto / mídias comerciais ou com restrições específicas de republicação |
| AssiamahS/opengym3d / shlomorsh/desk-break | Pesquisa de pipeline 3D futuro; NÃO integrado no cliente | MIT / CC0 (requer renderização 2D anatômica dedicada com destaque muscular para manter leveza no PWA) |

URLs:
- https://github.com/yuhonas/free-exercise-db
- https://github.com/JahelCuadrado/ExerciseGymGifsDB
- https://github.com/wger-project/wger
- https://github.com/kinetic-place/exercises-db
- https://github.com/RepDB/exercise-dataset

**Critério obrigatório:** fonte gratuita não significa automaticamente domínio
público. Exibição por link remoto também exige observar os direitos de uso.
A solução mais sustentável é manter as fotos com licenças claras e só aceitar
novas demonstrações depois de revisão da variação e da procedência.

## OCR local

- Tesseract.js e tesseract.js-core: Apache-2.0. https://github.com/naptha/tesseract.js
- Modelo por.traineddata: distribuído por @tesseract.js-data/por; consulte a licença do pacote e origem dos modelos Tesseract. https://github.com/naptha/tessdata — https://github.com/tesseract-ocr/tessdata_best
- PDF.js: Apache-2.0. https://github.com/mozilla/pdf.js
- Os assets OCR são gerados de pacotes fixados no lockfile; as licenças do motor acompanham a distribuição. O processamento não envia o PDF a serviços externos.

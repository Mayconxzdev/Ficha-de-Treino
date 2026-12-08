# Fontes de exercícios e direitos de terceiros

A licença MIT deste repositório cobre o **código original do TreinoFicha**.
Ela não transfere direitos sobre fotografias, animações, vídeos, marcas ou
conteúdo de terceiros hospedados fora deste repositório.

| Fonte | Como é usada | Estado da licença |
|---|---|---|
| yuhonas/free-exercise-db | Fotos e dados por consulta no navegador | Unlicense, base principal |
| JahelCuadrado/ExerciseGymGifsDB | Fonte histórica; não renderizada no aplicativo atual | Direitos individuais não confirmados; não redistribuir nem reativar sem autorização |
| wger (`wger.de`) | Não renderizada no aplicativo atual; vídeos com pessoas reais foram removidos em favor da política exclusivamente anatômica (`VERIFIED_ANATOMICAL_ANIMATIONS = {}` em `src/data/exerciseMedia.ts`) | CC-BY-SA 4.0 quando aplicável; uso vetado para vídeos humanos enquanto não houver ativo anatômico licenciado e verificado |
| kinetic-place/exercises-db | Fonte candidata de instruções, NÃO importada automaticamente | Texto e guias MIT; vídeos possuem direitos/licenças separados |
| RepDB/exercise-dataset | Pesquisa; NÃO importada automaticamente | Dados/imagens com restrições específicas de republicação |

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

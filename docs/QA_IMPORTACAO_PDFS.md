# QA de importação de fichas — laboratório local

## Escopo e resultado de 09/12/2026

Foram inspecionados **62 documentos PDF**, totalizando **270 páginas**. Há fichas longas, arquivos grandes, divisões ABC, Upper/Lower, PPL, séries variáveis, protocolos especiais e documentos gerais em português e inglês.

O teste utiliza o caminho real do produto: pdf.js, normalizador de tabelas e parser, não apenas uma extração externa.

- Primeira execução: 60 arquivos retornavam conteúdo, 1 tinha mais de 50 páginas e 1 excedia 20 MB. Muitos resultados continham falsos positivos, com cabeçalhos ou texto de manual tratados como exercícios.
- Após correção: **62/62** documentos retornam ao menos um exercício, sem exceções de leitura. Isso mede cobertura de abertura, **não a fidelidade semântica perfeita de todos os arquivos**.
- Ficha ABC sintética, 3 sessões x 7 exercícios: resultado anterior 1 sessão / 24 supostos exercícios / 24 avisos; agora **3 sessões / 21 exercícios / 0 avisos**.
- Upper/Lower: 4 sessões / 28 exercícios, avisos e confirmação de séries variáveis.
- Navegador Edge, login fictício isolado, viewport 390 px: **9/9 importações** com contagens verificadas (8 exemplos sintéticos e uma ficha particular, não copiada ao Git). A aplicação fica bloqueada até revisão explícita nos exemplos ambíguos.

## Estratégia implementada

O módulo src/utils/pdfTableNormalizer.ts reconhece especificamente PDFs tabulares com títulos de treino e cabeçalhos correspondentes. Documentos fora desse padrão continuam no parser genérico. O normalizador divide as sessões e interpreta colunas de séries, repetições e descanso. Protocolos incertos recebem aviso de revisão e nunca recebem cargas inventadas. A prévia em ImportModal.tsx exige confirmação explícita quando existem dados insuficientes ou manuais longos.

Os limites passaram de 20 para **40 MB** e de 50 para **80 páginas**, sem aumentar indefinidamente o processamento em dispositivos móveis. O limite de texto e a extração local permanecem.

**Não publicar ou anexar PDFs, textos extraídos, fotos pessoais ou registros de teste.** Os resultados locais ficam em artifacts/pdf-import-matrix (ignorado pelo Git).

## Execução manual

Em uma máquina com autorização para usar a pasta de casos, executar:

    npx tsx scripts/qa-local-pdf-corpus.ts "C:\Pasta\Com\PDFs"
    $env:TF_QA_BASE = 'http://127.0.0.1:4173'
    $env:PLAYWRIGHT_CHANNEL = 'msedge'
    node scripts/qa-local-pdf-browser.mjs "C:\Pasta\Com\PDFs"

Realizar build e iniciar preview antes de testar no navegador. A pasta deve conter os casos sintéticos nomeados. Para teste com outras fichas, o corpus automático é mais geral. A conta Google real não é necessária: os testes usam personas e backend isolados.

## Limitações que não podem ser declaradas concluídas

- O fato de gerar uma ficha não prova a fidelidade de séries e divisões de PDF arbitrário.
- Giant-set, rest-pause, cluster, EMOM, AMRAP, top set/back-off e periodização podem exigir revisão humana dos parâmetros que não foram representados integralmente.
- Alguns registros de catálogo podem não ter demonstração específica; nunca substituir por movimento diferente.
- Quadros decorativos dentro de PDFs não comprovam técnica ou séries.
- OCR de PDF escaneado segue com restrições e testes específicos; este corpus continha PDFs com texto selecionável.

O usuário deve revisar a prévia e confirmar antes de aplicar. Não foram realizadas alterações destrutivas de contas reais.

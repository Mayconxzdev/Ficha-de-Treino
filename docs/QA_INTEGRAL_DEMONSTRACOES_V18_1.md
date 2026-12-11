# V18.1 — Auditoria exaustiva de demonstrações de exercícios (10/12/2026)

## O que foi realmente testado

**Entradas de catálogo:** 2.227 (108 curadas + 1.323 ExerciseGymGifsDB + 796 free-exercise-db), incluindo exercícios repetidos entre fontes distintas. Não confundir 2.227 entradas com 2.227 movimentos biomecanicamente distintos.

- **2.227/2.227** entradas abriram o componente real `ExerciseVisualStage` em navegador Edge local com viewport 390×844, e os controles passaram ao passo a passo para validar imagens com `HTMLImageElement.decode()`. Nenhum placeholder falso, imagem quebrada ou `pageerror`. Resultados técnicos em `artifacts/qa-entire-catalog/report.json` (não commitado por conter artefatos de execução). O teste foi repetido após corrigir fallback e casos especiais. Comando de reprodução: `npm run dev -- --host 127.0.0.1 --port 4179`, em outro terminal `TF_QA_BASE=http://127.0.0.1:4179 PLAYWRIGHT_CHANNEL=msedge node scripts/qa-browser-entire-catalog.mjs`. O harness `qa-catalog.html` é apenas para desenvolvimento e não é a página de usuário.
- **1.323/1.323 GIFs originais** buscados do tag fixado ExerciseGymGifsDB v1.1.0, todos com estruturas GIF válidas, quadros realmente descomprimidos e nenhuma duplicidade binária. A fonte contém 12–54 quadros por GIF. Programa: `node scripts/audit-gif-decode.mjs` (necessita internet e testa proveniência, não redistribui os GIFs).
- **1.323 pôsteres WebP** da biblioteca principal decodificados, inventário fechado, sem duplicações ou imagens vazias. `python scripts/qa-gif-posters.py`.
- **1.069 pares locais** derivados do próprio GIF e **26 posições únicas** já existentes em `stages-v1` (2.164 WebP), sem "silhueta fantasma" segundo as métricas automatizadas; `python scripts/qa-stage-media.py`. Não confundir quadros extraídos com fotografias independentes.
- **1.596 fotografias exatas** em `photo-v1` (73.935.976 bytes, cerca de 70,5 MiB), de 798 pastas da fonte `free-exercise-db@1932bd844`: downloads e conversão WebP em resolução adaptada (máximo 1200px), hash SHA-256 da origem e do arquivo convertido, imagem decodificada, não vazia, sem arquivo órfão. `python scripts/qa-photo-media.py`. Tratamento especial: `Cable_Judo_Flip/0.jpg` e `1.jpg` são fotos legítimas de 5184×3456 e não devem ser rejeitadas por resolução.
- **302 exercícios anatômicos ×3 quadros = 906 SVGs** (26.465.459 bytes incluindo manifesto), do commit fixado de `bryllim/workout-guide@aac599224`, com validação XML, proibição de conteúdo ativo, SHA-256 e paths fechados. `python scripts/qa-anatomical-media.py`. Fonte original e licença CC BY-SA 4.0 preservadas, crédito no aplicativo.

## Defeitos encontrados e corrigidos

1. **Fotos hospedadas externamente** podiam desaparecer em uso offline ou quando GitHub/Raw oscilava: todas as 1.596 fotografias passaram a carregar do mesmo domínio do aplicativo, sob demanda, com **fallback para a mesma foto da mesma revisão original**, sem substituição por outro exercício.
2. **Ilustrações anatômicas hospedadas em CDN** podiam não carregar offline: as 906 imagens e o índice ficaram locais, também sob demanda, com fallback estrito para a mesma URL versionada se a imagem local falhar. Um Service Worker rígido permite armazenar apenas imagens públicas em caminhos explicitamente autorizados; nenhum dado de aluno/foto privada foi incluído.
3. **Passo a passo vazio quando a animação anatômica existia**, especialmente Abdominal canoa/Hollow Body Hold e Agachamento sumô com halteres: a aba passa a mostrar **os três quadros exatos da própria animação** com indicação de que são ilustrações, não fotografias.
4. **Mobilidade dos ombros com bastão** e **Rosca Scott com barra H** antes exigiam clique em referência externa, deixando a área interna vazia. Foram criados cinco esquemas originais específicos, 3 para bastão e 2 para pegada neutra/H-bar, com contraste, títulos e fontes externas verdadeiras para consulta. São esquemas didáticos, não fotografias, e **não equivalem a aprovação individual de biomecânica**.
5. **Pares de fotografias idênticas**: as fontes originais `Brachialis-SMR`, `Reverse_Grip_Bent-Over_Rows` e `Standing_Hamstring_and_Calf_Stretch` contêm 0/1 idênticos (inspecionados visualmente). A interface agora mostra **uma fotografia real**, não finge duas fases; animação verdadeira segue disponível quando houver. Assim há 227 pares fotográficos visualmente distintos da fonte principal, mais 1 captura estática antes contada entre 228.
6. **Miniaturas e variantes**: miniaturas também usam mídia local com fallback rigoroso; o resolvedor nunca muda o equipamento (barra H, bastão, máquina, halteres etc.) para obter uma imagem parecida. O teste de regressão percorre cada ID e tenta uma alternativa incompatível.
7. **PWA pesado**: as 906 SVGs e 1.596 fotografias **não são pré-baixadas na instalação**, evitando download de ~100MB e ocupação desnecessária; são carregadas e cacheadas seletivamente, respeitando limite de cache do aplicativo.
8. **Nomes de variantes em PT-BR indistinguíveis**: `Decline Crunch` e `Decline Sit Up` apareciam ambos como "Abdominal declinado"; `Dumbbell Lateral Raise` e `Dumbbell Raise` apareciam como "Elevação lateral com halteres". As duas variações antes ambíguas ganharam descrições próprias, e o teste agora exige nomes únicos após normalização de caixa/acentos. Nenhuma identidade de mídia foi alterada.

## Reprodutibilidade e comandos de qualidade

Requer Node.js 22+, Python com Pillow/NumPy e Playwright. Não usar dados reais dos alunos nos testes.

```powershell
npm run qa:all
python scripts/qa-stage-media.py
python scripts/qa-gif-posters.py
python scripts/qa-photo-media.py
python scripts/qa-anatomical-media.py
node scripts/audit-gif-decode.mjs
# Com o servidor local rodando em http://127.0.0.1:4179:
$env:TF_QA_BASE='http://127.0.0.1:4179'
$env:PLAYWRIGHT_CHANNEL='msedge'
node scripts/qa-browser-entire-catalog.mjs
```

Para reproduzir espelhos idênticos, executar `python scripts/mirror-photo-media.py`, `python scripts/mirror-workout-guide.py` e `python scripts/generate-manual-exercise-schematics.py` após confirmar a revisão da fonte. Cuidado: esses scripts realizam downloads mas **nunca usam chaves/arquivos de alunos**. Os relatórios `docs/generated/*MediaProvenance.json` pertencem ao conjunto versionado de imagens.

## Limites da garantia

**Cobertura real e funcionamento não significam prova biomecânica absoluta.** Os testes verificam que o componente usa mídia da identidade e do equipamento corretos, decodifica os arquivos, oferece demonstrações no site e não inventa passos idênticos. Não substituem parecer profissional de especialistas em cinesiologia para cada movimento, nem homologação de todos os navegadores/aparelhos. Um GIF externo pode falhar sem conexão na primeira utilização; pôster e quadros locais ajudam, mas **offline completo de todos os 1.323 GIFs animados não é prometido**. Fotos e anatomia só estão disponíveis offline após serem carregadas e retidas no cache (que possui limite). Fichas de usuário, banco, autenticação e Storage não foram editados nesta missão.

Origem/licenças: [ExerciseGymGifsDB](https://github.com/JahelCuadrado/ExerciseGymGifsDB), [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense), [workout-guide](https://github.com/bryllim/workout-guide) (CC BY-SA 4.0 para imagens; código MIT). Conservar créditos e autorização de uso informada pelo mantenedor para GIFs e derivados; não transformar validação de mídia em declaração de titularidade.

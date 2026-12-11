# Auditoria exaustiva de demonstrações — 11/12/2026

## Resultado comprovado

- **2.227 / 2.227** itens percorridos no componente real `ExerciseVisualStage` usando Edge/Playwright em viewport móvel 390×844, com **0 falhas e 0 exceções de página** no teste completo.
- **2.227 / 2.227** opções de passo a passo abertas e imagens decodificadas, sem placeholders vazios. **1.566** opções de animação habilitadas e aprovadas; **661** itens apresentam passo a passo, mas não oferecem animação habilitada (intencionalmente, não inventar animação).
- Origens: **108** exercícios curados, **1.323** ExerciseGymGifsDB e **796** exercícios do catálogo estendido.
- Auditorias de origem: **1.323 / 1.323 GIFs** acessíveis e cartazes locais decodificados, fotos locais testadas, e **302 sequências anatômicas / 906 quadros SVG** com hash íntegro.
- **115 / 115** combinações curadas com equipamento principal/compatível resolvendo identidade e mídia, inclusive agachamento sumô com halteres via sequência anatômica local.
- **44 / 44** exercícios da ficha PDF de cinco treinos reconhecidos, sendo **9 aquecimentos/mobilidades e 35 exercícios de treino**. Testadas duas penduradas passivas e o apelido `abd. supra curto`.
- Teste real de PWA offline no preview: vídeo com range HTTP 206, reprodução e busca após desconexão, imagens em cache, recurso não cacheado indisponível corretamente e recuperação ao reconectar. Este teste valida uma amostra funcional, **não** afirma que todos os 2.227 arquivos estão pré-cacheados para acesso sem internet.
- `npm run qa:all`: **268 testes automatizados aprovados**, TypeScript, build, PWA, catálogo e regras RLS.
- Teste adicional com WebGL desativado: o Arnold Press perde a animação 3D, mas exibe passo a passo alternativo sem tela vazia.

## Problemas corrigidos

1. `workoutParser.ts`: `pendurada passiva na barra` não deve ser classificada como exercício de barra de pesos. Duas linhas da ficha PDF recuperaram a correspondência com as imagens.
2. `exerciseCatalog.ts`: alias `abd supra curto` passa a reconhecer o abdominal supra, recuperando a terceira linha anteriormente não vinculada.
3. `ContinuousMotionStage.tsx`: fallback para fotos após timeout limitado de 8 segundos na inicialização do WebGL; rejeições e erros síncronos também liberam o timer.
4. `qa-browser-exercise-modes.mjs`: teste exaustivo agora aguarda realmente o lazy loading/ready do componente 3D e observa o fallback, sem confundir placeholder de carregamento com falha definitiva.
5. `e2e-media-offline.mjs`: aguarda o registro do Service Worker e recarrega para garantir um controlador ativo em produção.
6. `.gitattributes`: evita normalização acidental de SVGs/manifesto versionados por hash em checkouts Windows.

## Como reproduzir

```powershell
npm run qa:all
npm run qa:browser-modes
npx tsx --test src/data/importedPdfDemonstration.test.ts src/data/defaultPlanDemonstration.test.ts src/data/exerciseVariationDemonstration.test.ts
python scripts/qa-anatomical-media.py

# Somente em preview de produção na porta 4174
$env:TF_QA_BASE='http://127.0.0.1:4174'
$env:PLAYWRIGHT_CHANNEL='msedge'
node scripts/e2e-media-offline.mjs

# Exercício Arnold, forçando falha de WebGL e exigindo fallback visível
$env:TF_QA_BASE='http://127.0.0.1:4179'
$env:TF_QA_START='1451'
$env:TF_QA_DISABLE_WEBGL='1'
node scripts/qa-browser-exercise-modes.mjs 1452
```

## Limites honestos

Verificar arquivos decodificados, correspondência declarada de equipamentos e renderização real **não substitui revisão profissional individual de cada movimento** quanto à biomecânica ou à qualidade pedagógica da execução. Os testes não efetuam login real de duas contas, não alteram dados de clientes e não certificam todas as condições de rede/dispositivo. Também não substituem a documentação de autorização de direitos de terceiros, que deve ser arquivada pelo mantenedor. A suíte exploratória de personas existente pressupõe dados/telas autenticadas e não deve ser confundida com o resultado da auditoria de demonstrações.

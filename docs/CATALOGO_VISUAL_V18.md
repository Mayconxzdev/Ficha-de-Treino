# V18 — Catálogo visual completo e verificável

## Escopo e resultado — 10/12/2026

A revisão `ExerciseGymGifsDB@v1.1.0` é a fonte exata de 1.323 exercícios. Três classes de mídia distintas compõem o inventário (não somar imagens ilustradas como fotografias):

| Classe de demonstração | Exercícios | Comportamento |
| --- | ---: | --- |
| Fotografias reais revisadas (`free-exercise-db`) | 228 | Passo a passo fotográfico do movimento correspondente |
| Duas posições ilustradas locais (`stages-v1`) | 1.069 | Dois quadros nítidos **do próprio GIF do exercício**; não são fotografias |
| Uma posição ilustrada local | 26 | Fonte original estática, pouco variável ou com transição inadequada; não simular uma segunda pose |
| **Exercícios cobertos** | **1.323/1.323** | Identidade exata e equipamento preservados |

O conjunto `stages-v1` contém **2.164 WebP** de 360×360 px, distribuídos em 19 grupos, com **18,07 MiB**. A auditoria integral verificou assinatura e decodificação WebP, integridade de arquivo, tamanho, diferenças de posição, ausência de pares idênticos, identidade no manifesto, proveniência e ausência de arquivos órfãos. Foram removidos 41 arquivos obsoletos da geração anterior. As 1.323 entradas conservam pôster local.

**Nota técnica:** “posição única” é atributo da **mídia extraível**, não indicação automática de exercício isométrico. Há movimentos dinâmicos nessa classe. Apenas movimentos estáticos explicitamente identificados são descritos como posições mantidas; a interface jamais inventa um segundo quadro.

## Correções da V18

- `scripts/generate-illustrated-stages.py`: seleciona picos de **silhueta opaca e nítida** antes de comparar a distância entre duas poses. Evita quadros com sombras de duas pessoas ou transições fantasma (caso real: burpee). Para movimentos pequenos, aceita amplitude visual real sem produzir pares praticamente idênticos. Não combina GIFs ou equipamentos diferentes.
- O gerador fixa o tag `v1.1.0`, registra SHA-256 do GIF original e índices dos quadros usados. Retomadas só reutilizam resultados que correspondem à versão atual do algoritmo. Manifestos e relatório são gravados com substituição atômica; download inválido não publica catálogo incompleto. A limpeza limita-se a arquivos **gerados** no diretório `public/demonstracoes/stages-v1` após publicação bem-sucedida.
- `src/data/illustratedStagePairs.ts` valida o identificador completo da fonte. `exerciseDemonstrations.ts` dá prioridade às fotografias reais que correspondem à variação/equipamento, usando imagens ilustradas apenas como alternativa adequada.
- `ExerciseVisualStage.tsx` separa “Animação”, “Passo a passo”, “Quadros ilustrados” e “Posição ilustrada”; mantém crédito e explicação, sem criar correspondência por nome aproximado. A definição de quais exercícios são isométricos não é inferida da ausência de fotos.
- `scripts/sw.template.js` permite cache sob demanda de imagens locais `stages-v1` apenas em caminhos públicos estritamente previstos. Mídia de conta, foto privada e outras rotas não entram nesse cache. Não há precache de todo o catálogo.
- `scripts/audit-catalog.mjs` e `scripts/qa-stage-media.py` verificam separadamente pares fotográficos, pares ilustrados, poses únicas, inventário fechado, arquivos, checksum de proveniência, formato e indicadores de movimento.

## Como reproduzir

Ambiente de desenvolvimento: Node 22+, Python 3.11+, Pillow e NumPy; execução a partir da raiz do projeto. Usar dados fictícios e nunca apontar testes para contas reais.

```powershell
python -m pip install -r scripts/requirements-media.txt
python scripts/generate-illustrated-stages.py --pilot --limit 36 --workers 8
python scripts/generate-illustrated-stages.py --workers 8
python scripts/qa-stage-media.py
npm run qa:all
npm run qa:lab
```

`--pilot` gera apenas no diretório descartável `artifacts/stage-pilot`. `--resume` só reaproveita uma geração completa e compatível com a mesma estratégia. `--limit` é proibido no manifesto de produção para não truncar o catálogo. A CI instala dependências Python e executa a auditoria de pixels e proveniência, além dos testes Node/TypeScript.

Para testar a interface: `npm run preview -- --host 127.0.0.1 --port 4173` seguido de `TF_QA_BASE=http://127.0.0.1:4173 PLAYWRIGHT_CHANNEL=msedge node scripts/e2e-smoke.mjs`. No navegador, o ensaio diferencia fotos verdadeiras de imagens extraídas, confere URLs locais e valida duas posições em cache após corte real da rede.

## Contrato de aceite

1. Cada ID do catálogo está presente em exatamente **uma** classe (fotografia, par ilustrado ou ilustração única), sem substituição de outra variação.
2. Toda mídia ilustrada é WebP real com conteúdo não vazio, dimensões e tamanho apropriados, sem duplicatas, com origem, versão, SHA-256 e quadros identificados.
3. O total de arquivos em disco é **exatamente** `2 × pares ilustrados + posições únicas`; arquivos órfãos bloqueiam a auditoria.
4. A mídia e os manifestos chegam à produção pela **mesma revisão do Git**, não por URLs de branches flutuantes; sem novas APIs pagas.
5. Offline refere-se a **mídias que o dispositivo realmente armazenou antes**. Uma primeira utilização sem rede não garante que todas as animações GIF remotas ou fotografias não preparadas estejam disponíveis.
6. Testes sintéticos de conta/personal e Playwright não substituem validação com usuários reais, recuperação testada de backup de produção ou revisão biomecânica individual.

## Direitos de uso e atribuição

O responsável pelo projeto informa ter obtido autorização para utilizar o acervo ExerciseGymGifsDB no aplicativo comunitário. Essa informação foi considerada para a implementação, mas o repositório não contém os documentos que permitiriam auditar o alcance jurídico dessa autorização. Conservar as permissões/termos diretamente com o projeto ou os titulares que as concederam e manter os créditos visíveis. A licença do código de um repositório, por si só, não transforma automaticamente imagens de terceiros em conteúdo sem restrições. O manifesto técnico não declara titularidade, cessão de direitos nem homologação biomecânica.

## Fontes e referências

- https://github.com/JahelCuadrado/ExerciseGymGifsDB
- https://github.com/yuhonas/free-exercise-db
- [Catálogo e sustentabilidade](CATALOGO_E_SUSTENTABILIDADE.md)
- [Testes](TESTES.md)
- [Avisos de terceiros](../THIRD_PARTY_NOTICES.md)

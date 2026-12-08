# Catálogo aberto, qualidade e disponibilidade — TreinoFicha

## Para que serve

**O público usa o aplicativo hospedado** em https://treinoficha.netlify.app,
com login Google e dados próprios no Supabase. Não precisa saber programar.
O repositório aberto existe para transparência e contribuições.

## Estratégia de fontes (sem catálogo duplicado)

1. **Curadoria PT-BR local é prioritária:** instruções, posição, amplitude,
   respiração e alertas do movimento exato.
2. **free-exercise-db (Unlicense) complementa sob demanda:** usa um commit revisado e imutável para JSON e fotos, entra somente
   no catálogo de busca, sem enviar dados de usuários à fonte.
3. A função `mergeCatalogs` mantém **IDs de origem** e elimina entradas externas
   que coincidam em **nome canônico exato + equipamento** com a curadoria.
   Nomes parecidos sem identidade confirmada NÃO são fundidos.
4. Alterações de equipamento anulam a verificação de mídia; não substituir
   demonstração de barra por halter, nem peso corporal por máquina.
5. Metadados externos desconhecidos são rejeitados, não exibidos como se
   fossem um equipamento verificado. O app funciona com a base local offline.
6. As técnicas de treino são da **prescrição**, não do exercício em si.
   Pirâmide, drop set, cluster, HIIT, tempo e afins guardam suas séries e
   etapas separadamente. Não precisam de uma nova fotografia por técnica.

## Candidatos a complementação

- **kinetic-place/exercises-db**: guias passo a passo MIT; serve para preencher
  lacunas de *texto* depois de revisão de correspondência e tradução PT-BR.
  **Não incorporar vídeos sem licença específica.**
- **wger/OpenExerciseDB**: útil para conferência de anatomia, categorias e
  proveniência, mas licenças por entrada exigem auditoria e atribuição.
- **RepDB**: não importar automaticamente: há restrições de republicação.
- **GIFs externos**: desabilitados enquanto os direitos de uso não forem comprovados. Campos históricos permanecem legíveis; o aplicativo usa fotos correspondentes e instruções.

## Atualizações sustentáveis

- `Dependabot` abre PRs semanais para dependências npm e mensais para GitHub Actions.
  **Não há auto-merge**: testes e revisão humana protegem os usuários.
- `catalog-health.yml` verifica semanalmente esquema, IDs e caminhos da fonte
  externa, sem fazer deploy nem substituir a base. Mudanças aparecem no CI.
- `npm ci` usa versões fixadas, com testes de tipos, segurança e PWA.
- Netlify só publica produção após alterações aprovadas em `main`.

## Gratuidade não equivale a capacidade ilimitada

- Supabase Free pode pausar depois de uma semana com pouca atividade e **não
  disponibiliza backups automáticos**. É necessário um plano de backup
  independente, seguro e testado, inclusive dos objetos do Storage.
- Netlify Free trabalha com créditos mensais. O programa específico para projetos
  open source sem fins comerciais pode oferecer limites melhores **após aprovação**.
- Priorizar uploads de fotos comprimidas, limites de tamanho por usuário,
  retenção consentida, exportação e exclusão de dados, para não esgotar quotas.
- Não registrar informações de fichas nem fotos em logs do CI ou na telemetria.

## Critérios para considerar uma nova fonte pronta

1. Licença e origem verificáveis para dados e para cada mídia.
2. Equipamento e movimento correspondem exatamente.
3. IDs estáveis, sem conflito com fichas e históricos antigos.
4. Testes de duplicata, variações, idioma e regressão de importação.
5. Alternativa local e indicação "sem demonstração confirmada" em falhas.
6. Performance no celular e custo total dentro da infraestrutura gratuita.

> Não prometer cobertura universal ou correção profissional automática.
> Uma ficha importada deve permitir revisão humana antes de ser aplicada.

### Versão de origem atualmente revisada

Commit do free-exercise-db: `1932bd844ae839ec2d9bcdc95be43f49636ee0d4`.
JSON e fotos são lidos dessa mesma revisão para impedir mudanças silenciosas de mídia.
Uma nova versão só deve atualizar esses dois endereços juntos, após testes e revisão.

### Verificação da curadoria (auditoria semântica e visual)

- **Total de exercícios curados:** `108`.
- **Com fotografias passo a passo verificadas** (`free-exercise-db` revisão `1932bd844`): **102 exercícios** (**203 caminhos de imagem** conferidos por `npx tsx scripts/check-curated-media.ts`, **0 ausentes**). Catálogo externo: `880` registros, `873` com imagens válidas e `803` com equipamento conhecido.
- **Com animação anatômica verificada (`kind: 'anatomical'`):** **0 exercícios** (`VERIFIED_ANATOMICAL_ANIMATIONS = {}`). Após investigação específica de `JahelCuadrado/ExerciseGymGifsDB@v1.1.0` (sem licença, disclaimer explícito de ausência de direitos, origem comercial tipo Gym Visual), `hasaneyldrm/exercises-dataset`, `RepDB/exercise-dataset` (ativos comerciais) e `wger.de` (vídeos de pessoas reais), nenhuma fonte aberta possui loops 2D anatômicos com destaque muscular licenciados; bases 3D (`AssiamahS/opengym3d` MIT/CC0 e `shlomorsh/desk-break` MIT) permanecem como opção futura de geração offline sem inflar o PWA.
- **Com fotografia + animação anatômica:** **0 exercícios**.
- **Sem correspondência visual exata (exibem instruções e músculos corretos, nunca `'Corpo todo'`):** **6 exercícios** (`rosca-scott-barra-h`, `abdominal-canoa`, `agachamento-sumo`, `kettlebell-swing`, `burpee`, `polichinelo`).
- **Separação entre mídia e anatomia:** `resolveCatalogIdentity` preserva grupos musculares e instruções compatíveis independentemente de haver foto; `resolveCatalogVisual` continua exigindo equipamento exatamente compatível para qualquer imagem.
- **Correções semânticas aplicadas:** inclusão de `'rosca-scott-barra-h'` (`Barra H`, pegada neutra, `b-6`), remoção da foto unilateral `One-Arm_Kettlebell_Swings` no `kettlebell-swing` bilateral, suporte a `'Barra H'` e `'Barra T'` no parser, além das `12` correções anteriores (`remada-cavalinho`, `desenvolvimento-arnold`, `rosca-direta-w`, `elevacao-lateral-polia`, `voador-inverso`, `rosca-inversa`, `roda-abdominal`, `caminhada-inclinada`, `agachamento-goblet`, `gluteo-quatro-apoios`, `agachamento-sumo`, `abdominal-canoa`).
Entradas com equipamento desconhecido devem ser revisadas antes de aparecer
como exercícios de execução confirmada.

Esta verificação confirma **existência declarada dos arquivos**, não se a
fotografia demonstra a biomecânica correta: esta parte continua exigindo
curadoria humana. Nenhum dado pessoal foi utilizado no teste.

# Meu Treino V16 — auditoria e evolução

## Funcionalidades existentes, preservadas
A main já contém V15: nova ficha manual/guiada/modelos, comparação com cargas anteriores sem preencher cargas automaticamente, ciclos verdadeiros separados de versões automáticas de edição, consulta de registros antigos, restauração de ficha sem copiar identidades, exclusão apenas de cópias com marcadores sincronizados, preservação de sessões, cargas, medidas e fotos. O espaço de personal já contém alunos isolados, PDFs, templates e convites. Não duplicar sistemas existentes.

## Novidades incrementais
- Em Eu → Medidas e fotos, diferenças reais para peso, cintura, peitoral, quadril, braço e ombros quando houver ao menos duas datas. Cada indicador apresenta primeiro e último número e intervalo de datas. Valores faltantes não contam como zero e uma única data não gera tendência.
- Na comparação fotográfica, permitir escolher foto 1, 2, 3 etc. de cada avaliação, para selecionar ângulos equivalentes. Manter URL privada assinada, sem IA de reconhecimento de pessoas.
- Sem alteração de schema, chaves, contas, foto/medida ou dados históricos.

## Evidência usada
- ACSM 2026, DOI 10.1249/MSS.0000000000003897: treinos resistidos regulares, adesão, especificidade, intensidade, frequência e volume individualizados. Técnicas avançadas e treinar até a falha não são obrigatórias.
- Revisão sistemática PubMed 35438660: variação excessiva de exercícios sem justificativa não aumenta necessariamente ganhos; manter âncoras de progresso e variar estrategicamente é preferível a trocar a ficha obrigatoriamente todo mês.
- Meta-análise PubMed 40028215 (2025): potencial semelhante de hipertrofia relativa em homens e mulheres saudáveis com protocolos comparáveis. Não inferir carga ou treinamento apenas por gênero. Altura pode influenciar ajuste e amplitude de equipamento, não prediz peso de treino seguro.
- Não classificar alteração de gordura, músculo, saúde, lesões nem evolução positiva/negativa apenas por foto ou diferença de perímetro. Condições clínicas exigem profissional habilitado; participantes menores de idade não devem usar prescrição adulta sem supervisão.

## Selo Powered by Netlify
Documentação: https://docs.netlify.com/manage/projects/powered-by-netlify-badge/
Selo inserido na borda da rede, iframe isolado e não faz parte do React. Em projetos Free recém-criados, desligá-lo globalmente depende da opção oficial em Project configuration > General > Powered by Netlify badge e pode exigir plano Personal/Pro. Não disfarçar o selo por CSS ou por alterações de CSP.
Para removê-lo gratuitamente de todos, testar uma migração **real** para hospedagem sem marca antes de alterar DNS, por exemplo Cloudflare Workers Static Assets: prévia isolada, login Google, Supabase CORS/redirect, HTTPS, SPA, cache PWA, desempenho, custo, rollback e DNS do registrar .cv. Não mover domínio produtivo sem verificar esses requisitos.

## QA necessário
- Unitário: ordenação cronológica, valores válidos, medidas em dias diferentes, fotos preservadas.
- Navegador com identidade fictícia: escolher dois registros e segunda foto em cada data, verificar resultados e histórico de sessões intacto.
- Regressão: CI, compilação, PWA, PDF, armazenamento privado e convites. Nada de dados reais em logs ou screenshots.

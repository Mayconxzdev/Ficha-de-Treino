# Atualização de treino real — dezembro de 2026

## O que mudou

- Registro por série: carga (kg), repetições reais, duração (segundos para cardio e isometria), RPE e notas.
- Pirâmide crescente e decrescente, séries tradicionais, drop set, rest-pause, cluster, superset, série gigante, falha, cadência e HIIT/Tabata: seleção de método na edição; para drop set/rest-pause/cluster, etapas de carga/reps dentro de uma série.
- A prescrição (`setLabels`, `reps`, `restSeconds`, método) é **diferente do realizado**: não confundir meta com carga realmente usada.
- Registro de treinos finalizados com foto imutável dos valores de todas as séries; consulta/edição retroativa no histórico.
- Recomendações de carga do último treino pelo ID do catálogo + equipamento (ou pelo ID interno se não houver catálogo). Um exercício diferente não herda carga automaticamente.
- Ao reiniciar um treino, limpa marcações e repetições feitas, mas **preserva as cargas como referência**, inclusive cada degrau de uma pirâmide.
- O esquema JSON `schemaVersion:3` é preservado: backups antigos com uma carga por exercício continuam legíveis. Campo `setEntries` opcional.
- Na primeira entrada, importar PDF/texto, criar ficha vazia ou usar modelo; adicionar/excluir divisões e exercícios.

## Correção visual

- Catálogo PT-BR existente: aproximadamente 107 exercícios curados. GIFs mapeados por `templateId` exato; fotos reais dos caminhos do mesmo catálogo.
- **Removido o fallback de GIF por padrão biomecânico** (por exemplo, polia, halteres e máquina NÃO são intercambiáveis).
- Catálogo ampliado sob demanda: [yuhonas/free-exercise-db](https://github.com/yuhonas/free-exercise-db) (licença Unlicense), com mais de 800 fichas em inglês e fotos do exercício escolhido; pode falhar se bloqueado por internet.
- Fotos são **duas posições estáticas**, não um vídeo real. GIF é animação contínua quando há arquivo selecionado. Não inventamos uma animação de exercício que não esteja no catálogo.
- O acervo GIF preexistente [ExerciseGymGifsDB](https://github.com/JahelCuadrado/ExerciseGymGifsDB) é distribuído por terceiros: a licença individual da mídia precisa ser confirmada antes de uso comercial; não redistribuímos os arquivos no repositório. A mídia pode ficar indisponível por serviço externo.
- Sempre confira variação, amplitude, pegada e máquina com o profissional. A existência de uma foto não equivale à validação clínica da execução.

## Limites honestos

- PDFs escaneados **sem camada de texto** ainda precisam de transcrição manual; OCR não está implementado.
- Não existe reconhecimento infalível de qualquer ficha. Pré-visualização lista exercícios e sinaliza o que precisa de edição; associação automática pode precisar de revisão.
- A versão antiga do site e o Netlify não compartilham automaticamente dados de `localStorage`. Use exportação JSON e restauração.
- Sincronização Supabase por usuário já existente. A gravação é debounced; confira status em **Evolução → Nuvem e backup** antes de fechar o navegador após um treino longo.
- O dataset aberto contém **instruções em inglês** para as novas entradas não traduzidas, exibidas como originais, para não inserir conselhos inventados.

## Critérios de QA

1. Em uma pirâmide 12–10–8 registre três cargas distintas, três repetições distintas, confirme três séries e finalize.
2. Abra histórico e confira os três valores, edite o segundo e volte; inicie treino novo e verifique referências anteriores.
3. Troque supino barra por halteres: confira imagem e cargas relacionadas só à variação correspondente.
4. Importe ficha nova: confira rótulos/quantidades/variações antes de confirmar. Verifique que ficha anterior ficou arquivada.
5. Faça login com conta diferente e confirme isolamento no navegador e no Supabase.
6. Interrompa a rede, marque série, reconecte e confira sincronização; não force conflito.
7. Teste no celular largura 360–430px, uso com uma mão, alternância de fotos e temporizador.

## Fontes consultadas

- [free-exercise-db](https://github.com/yuhonas/free-exercise-db) — dataset e imagens Unlicense.
- [ExerciseGymGifsDB](https://github.com/JahelCuadrado/ExerciseGymGifsDB) — arquivo de GIFs existente na aplicação, licença de conteúdo não uniformemente confirmada.
- [ACSM Resistance Training Prescription (2026)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/) — princípios gerais de variáveis do treino e sobrecarga progressiva.
- [CERT: Consensus on Exercise Reporting Template](https://bjsm.bmj.com/content/50/23/1428) — documentar carga, repetições, dose e progressão de intervenções de exercício.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) — acesso privado por usuário.
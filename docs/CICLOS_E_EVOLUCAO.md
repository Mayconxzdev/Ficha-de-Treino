# Meu Treino — ciclos, histórico e evolução

## Para quem treina

**Minha ficha → Criar próxima ficha** abre a criação guiada, modelos editáveis e a ficha manual. Antes de substituir a ficha, o aplicativo pede confirmação e preserva histórico de sessões, cargas, medidas e fotos. Um modelo padrão nunca deve ser arquivado como se fosse um ciclo treinado.

**Minhas fichas anteriores** separa ciclos realmente substituídos de versões antigas de edição ou recuperação. Versões criadas pelo aplicativo anterior ao remover um exercício podem aparecer na segunda seção mesmo que nunca tenha ocorrido uma troca de ciclo. Se várias versões têm a mesma identidade de ficha, os registros associados podem ser comuns entre elas: **não são várias sessões novas**.

Cada cópia pode ser aberta para consultar exercícios e seus parâmetros, registros de séries concluídas, baixar o PDF dos exercícios, ou reutilizar **como nova ficha**, com novas identidades de exercícios. Excluir uma cópia remove **só a ficha arquivada** e guarda um marcador sincronizável da exclusão. Séries executadas, fotos e medidas não são apagadas. A exclusão da cópia é diferente da exclusão de conta e da exclusão manual de sessão. Recomenda-se backup antes de qualquer limpeza.

**Minha evolução** utiliza séries concluídas reais, com datas e campos registrados; não atribui repetições ou pesos que não foram feitos. **Medidas e fotos** pode comparar lado a lado fotografias privadas escolhidas por data. Para comparação razoável, mantenha postura, iluminação, ângulo, distância e período semelhantes. Mudança visual não é medição clínica da composição corporal.

## Continuidade entre ciclos

Não existe prazo obrigatório de 30 dias para substituir exercícios. Treinos devem evoluir com aderência, progressão técnica, capacidade de recuperação, preferências, equipamento e objetivos. É razoável manter exercícios principais para medir progressão; variações têm papel complementar se forem sistemáticas e justificadas.

Ao criar nova ficha guiada depois de utilizar uma real, o sistema examina a identidade do exercício **e equipamento correspondente**; mantém movimentos úteis e intercala algumas variações, dentro das restrições de tempo e equipamento. Compara os movimentos mantidos/diferentes e apresenta cargas anteriores **apenas como observação**, não como carga prescrita. Cargas em halteres versus barra ou em máquinas distintas não são intercambiáveis automaticamente. Treino manual e de personal continuam plenamente editáveis.

Um treino inicial deve privilegiar padrões fundamentais e repetibilidade, não 30 exercícios aleatórios distintos por semana. Intervalos, descanso e duração são estimados, e cardio moderado só é incluído onde houver tempo e o usuário escolher condicionamento. Em casa o app não deve fingir que há máquina ou polia.

## Perfil pessoal, diferenças individuais e segurança

A evidência favorece decisões conforme objetivos, experiência, capacidade, técnica, volume, frequência, recuperação e progresso observado. Sexo/gênero não são atalhos confiáveis para impor automaticamente treinos diferentes; homens e mulheres podem obter adaptações relativas de hipertrofia semelhantes. Altura e medidas podem influenciar conforto e ajustes do equipamento e servir de contexto para acompanhamento, mas não permitem calcular sozinhas séries, pesos ou limitar exercícios. Esses dados não precisam ser coletados obrigatoriamente.

Não há cargas inventadas, ranking de corpos por fotografia nem diagnóstico automático de lesões. Triagem adulta e sinalização de restrições continuam obrigatórias para sugestão automática; quem precisa de avaliação recebe orientação para profissional habilitado. O gerador é um início **editável**, não substitui uma prescrição pessoal assinada.

Leituras científicas:
- American College of Sports Medicine (2026): https://pubmed.ncbi.nlm.nih.gov/41843416/
- Revisão sobre variação de exercícios: https://pubmed.ncbi.nlm.nih.gov/35438660/
- Meta-análise sobre hipertrofia relativa por sexo: https://pubmed.ncbi.nlm.nih.gov/40028215/

## Personais

O painel existente de personal permite modelos reutilizáveis, alunos separados, edição completa de variáveis, PDFs em modos compacto/ilustrado, nome do profissional e validade, e convites temporários por link/WhatsApp. O aluno precisa aceitar sua ficha na própria conta e suas séries anteriores permanecem com ele. Um convite não autoriza acesso irrestrito às fotos e ao diário de outro aluno.

## Migração, sincronização e selo do Netlify

O formato DiaryDocument mantém sua versão de schema e adiciona opcionalmente deletedArchiveIds, sem renumerar os IDs existentes. Na resolução de conflitos local/nuvem, os marcadores de exclusão são unidos e impedem o retorno de cópias antigas. É diferente de apagar sessões: sessões permanecem.

O selo **Powered by Netlify** é inserido pelo provedor em projetos públicos Free recentes e a opção oficial para removê-lo pode estar bloqueada no plano. A hospedagem pode ser substituída por **Cloudflare Workers Static Assets** mediante prévia isolada, configuração do domínio e DNS, HTTPS e OAuth, homologação de disponibilidade, cache PWA e rollback. Não manipular a página com CSS para esconder o selo; não trocar DNS diretamente sem validar a alternativa. O código original pode continuar gratuito e aberto em qualquer hospedagem compatível.

## QA

- Tipagem, 6.804 combinações de questionário, testes de duração, volume de iniciantes e cardio com marcação real do tempo.
- Matriz de arquivos antigos/revisões, exclusão de apenas uma cópia, tombstones entre dispositivos, histórico de séries e fotos preservado.
- Navegação real em viewport de 390 px, abrir cópias, nova ficha guiada, comparação com histórico e persistência com usuário Google falso e REST interceptado.
- Testes de browser offline, PWA, PDF, OCR, mídia e operações do personal de V14 não devem regredir.
- Publicação só depois de CI verde; testar a versão pública em navegador sem credenciais reais e conservar rollback.

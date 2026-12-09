# Meu Treino V14 — 09/12/2026

## Identidade e continuidade
Marca: Meu Treino, domínio canônico https://meutreino.cv, domínio anterior https://treinoficha.netlify.app preservado. Nome atualizado em telas, PWA, PDF, termos, política de privacidade, compartilhamento e metadados públicos. Manter IDs e chaves legadas de IndexedDB, localStorage e banco para não perder histórico.
DOMÍNIOS SÃO ORIGENS DIFERENTES: dados locais não sincronizados no domínio antigo não migram automaticamente. Usuários devem confirmar backup/sincronização antes de abandonar o endereço anterior. Google OAuth exige allowlist de redirect correspondente ao novo domínio.
No primeiro login, esperar recuperação de snapshot na nuvem antes de apresentar conteúdo. Não exibir ou gravar o plano de amostra como diário real do novo usuário.

## Geração guiada
Questionário dinâmico: até dois objetivos, três áreas prioritárias, equipamentos disponíveis, ambiente, experiência, 1 a 7 dias, 15 a 240 minutos, cardio opcional, triagem adulta e restrições. Todas as questões não essenciais podem ser puladas. Criação manual e por modelos preservadas.
Planejador oferece sugestões iniciais com divisões corpo inteiro, superior/inferior e PPL, variações por dias, foco, equipamentos; aquecimento, descanso e transição entram no tempo calculado. Não inventar cargas; não usar falha como padrão; reservar recuperação conforme tolerância. Ficha segue editável por aluno ou personal.
Inspiração no treinamento real de cinco dias: aquecimento + séries principais + acessórios + condicionamento. Essa programação pessoal não deve ser prescrita a usuários de outros perfis. Homologação clínica/biomecânica e prescrição individual dependem de profissional de educação física habilitado.

## Backend
Contrato único de avaliação em supabase/functions/_shared/assessmentProfile.ts; campos novos sem invalidar anteriores, consentimento mantido. Migração aditiva de nome guided_assessment_v14, versão 20261209173019, aplicada e verificada no Supabase ativo sem exclusão de usuários.
As funções training-assessment, training-offer e training-share foram atualizadas no Supabase para reconhecer explicitamente meutreino.cv, www.meutreino.cv e endereço antigo. Origens estranhas retornam HTTP 403. Capabilities anônimas são tokens de 256 bits, RLS isola responsáveis, respostas de avaliação não ficam expostas a terceiros.
Exclusão de conta em produção continua desabilitada até restauro de backup cifrado e ensaio com conta de teste. A função de exclusão não foi liberada por esta atualização.

## Cloudflare e mídias
R2 permanece privado, sem distribuição pública nem novos uploads de arquivos grandes; regras de limpeza conservadoras mantidas. Nunca prometer custo zero sem limite rígido de faturamento de toda a conta.
Os 1.323 GIFs indexados não representam pares fotográficos licenciados e revisados para todos os exercícios. Permissão para usar o código do projeto não constitui licença dos autores de imagens e vídeos. Não misturar capturas, pessoas ou equipamentos entre posições.

## QA obrigatório
Rodar lint, testes automatizados, build, validação PWA e bundle, testes Playwright com contas fictícias e offline; verificar TLS/domínios e links compartilhados em produção. Preservar backups, tokens privados e histórico. Esta versão não inventa homologação profissional nem permissões de distribuição ausentes.

# Arquitetura

## Stack e fronteiras
React + TypeScript + Vite, CSS Tailwind, hospedagem estática no Netlify, autenticação Google via Supabase Auth, Postgres/Supabase Storage. Sem servidor de aplicação adicional. PDFs são interpretados no cliente; OCR em português com Tesseract.js e distribuição de compatibilidade do PDF.js, carregado sob demanda. Nenhum serviço externo de OCR.

## Organização
- src/App.tsx e src/components: interface, treino, ciclo de sessão via reducer (`trackingReducer`) e central pessoal `Eu` (`DiaryModal`).
- src/data: catálogo curado (`resolveCatalogIdentity` separado de `resolveCatalogVisual`), fonte de fotos e extensões controladas.
- src/utils: ciclo transacional de sessão (`sessionLifecycle.ts`), busca ranqueada (`catalogSearch.ts`), parser, evolução, backups, validação e OCR.
- src/cloud, src/hooks, src/auth: acesso ao diário, cache por conta, revisões, login e sincronização.
- src/trainer: autoria independente do plano, oferta, aceitação e compartilhamento.
- src/pwa: instalação e atualização de shell. scripts: build, QA e operações.

## Persistência e isolamento
A tabela treino_diary vincula o documento JSONB ao ID autenticado e usa RLS. Cada gravação usa revisão otimista; o estado sincronizado só é apresentado depois de confirmação. O cache local separa contas, mantém journal e IndexedDB transacional. Conflitos preservam sessões, medidas, planos arquivados e progresso recuperável. A aceitação de convite usa a base local e remota mais atual e arquiva a ficha anterior. O usuário deve confirmar conflitos, não limpar armazenamento antes da sincronização e exportar cópia quando necessário.

As fotos pessoais ficam em Storage privado; os links de acesso são temporários e não entram no cache do shell. Backup individual JSON inclui referências, enquanto .tfbackup pode incorporar fotos, com senha e cifragem autenticada. Backup administrativo de SQL e Storage é procedimento separado.

## Performance e mídia
Índice de cargas por histórico evita reordenar todo o diário a cada card. Parser e backup pesado usam módulos separados. OCR só baixa worker/modelo português quando solicitado; limita páginas e pixels, aceita cancelamento. Fotos de exercícios são de fonte externa versionada com procedência documentada. GIFs sem direito de uso confirmado não são renderizados; campos legados são preservados para compatibilidade. Sem correspondência exata, apresente aviso e instruções.

## Evolução futura
O JSONB continua adequado ao estágio atual, mas leitura/gravação integral cresce com o histórico. Medir tamanho, latência e custo antes de uma migração incremental para sessões normalizadas; preservar exportação e compatibilidade. Não prometer disponibilidade ilimitada ou perda zero. Consulte [operação](OPERACAO.md) e [backup](OPERACAO_BACKUP.md).

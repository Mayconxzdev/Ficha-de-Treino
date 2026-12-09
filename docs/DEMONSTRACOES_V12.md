# Demonstrações V12 — reprodução e offline

Base: main@9492544 (V11). Esta revisão preserva a prioridade ExerciseGymGifsDB v1.1.0, seguida de vídeos CC0 com identidade exata, ilustrações licenciadas e movimento 3D compatível. Não confundir uma imagem ilustrativa ou um quadro de vídeo com fotografia independente.

## Implementado
- Resolver central: reutiliza pares fotográficos revisados de identidade GIF e equipamento idênticos quando o registro curado não possui fotos; distingue quadros locais dos vídeos.
- Reprodução: animação principal automática, WebP nativo quando otimizado, pausa com poster local, MP4 nativo sem aguardar download integral, recuperação de falhas na reconexão e respeito à preferência de movimento reduzido.
- Offline: preparação inclui animações, posters, fotos, quadros, vídeos e sequências SVG exatas quando aplicáveis. Cache restrito a mídia pública conhecida, com limites e validação de conteúdo. MP4 em cache responde a intervalos HTTP 206 e intervalos inválidos 416, sem armazenar respostas parciais.
- Interface mantém a escolha de demonstração e distingue indisponibilidade de fotos, quadro de vídeo e posição ilustrada.

## Evidências locais
- TypeScript, 207 testes automatizados, build, verificação PWA e orçamento de bundle.
- E2E em Edge com dados fictícios: ficha, histórico, importação OCR, PDF, HIIT, personal e regressões de mídia.
- E2E offline dedicado: recarga real offline, fotografia externa preparada, WebP animado e MP4 local; reprodução e seek offline até 1,5 s; retorno de foto não preparada ao reconectar.
- Novo teste no workflow qa-browser.

## Limites de conteúdo
- 1.323 identidades GIF principais validadas automaticamente; 228 têm pares fotográficos, 1.095 ainda não têm pares reais correspondentes no acervo principal. Frames e ilustrações não contam como fotos.
- Rosca Scott barra H e mobilidade com bastão não possuem os dois tipos de mídia exata e com autorização documentada incorporados. Não substituir barra H por halter, nem mobilidade por movimento diferente.
- Pendurada passiva é uma posição estática: não simular repetições.
- Revisão biomecânica individual por profissional habilitado e revisão editorial humana integral não foram realizadas.
- O cache depende de preparação prévia, armazenamento disponível e política de descarte do navegador. Não garante conteúdo nunca baixado nem links externos offline.
- Testes locais não representam todos os dispositivos, interações ou a publicação em produção.

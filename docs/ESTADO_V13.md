# V13 — criação guiada, avaliação e distribuição de mídia

## Implementado
- Criação guiada e modelos iniciais (ficha editável, sem cargas inventadas), editor manual preservado.
- Triagem conservadora: somente adultos sem restrições relatadas recebem uma sugestão; revisão profissional explícita.
- Avaliação por link de uso único, prazo de sete dias, consentimento e revogação; nenhuma resposta sensível exposta ao visitante.
- Banco Supabase: migração 20261209161104 aplicada; função training-assessment ativa. RLS e permissões por coluna verificadas. Teste isolado de duas contas, acesso anônimo, atualização única e exclusão em cascata.
- Feedback opcional de progressão, sem aumento automático de carga.
- R2 privado Standard: staging e multipart incompleto com ciclo de vida de 24 horas; teste sintético de gravação, leitura e remoção. Publicador local bloqueia captura misturada, mídia sem autorização/revisão e orçamento excedido; dry-run padrão.

## Limites e critérios de liberação
- Não existe garantia de custo zero da conta inteira via alertas R2. Não há entrega pública R2 habilitada. O ledger do publicador exige configuração persistente e credencial restrita; não reiniciar o ledger a cada execução.
- Catálogo anterior: 1.323 IDs GIF, 228 pares fotográficos e 1.095 lacunas. Diretórios distintos são rejeitados; identidade da pessoa em cada álbum, direitos de todas as imagens e biomecânica ainda exigem validação. Nenhuma mídia não autorizada foi transferida ao R2. Produção de novas capturas ainda não concluída.
- A sugestão de treino usa regras conservadoras, não representa avaliação clínica nem prescrição validada por profissional. Casos especiais dependem de avaliação humana.
- Backend de avaliação aplicado e validado por metadados e teste SQL isolado. Homologação real com duas contas de ponta a ponta não realizada nesta rodada.
- Auditoria encontrou funções de exclusão de conta presentes no código, mas não encontradas no projeto Supabase ativo; não considerar esse recurso homologado. Há avisos preexistentes de segurança do Supabase (RPC legado, configuração de senhas e descoberta de schema autenticado); RLS da avaliação validada separadamente.
- Não apagar dados de outros recursos, nem modificar regras de segurança antigas sem migração testada.

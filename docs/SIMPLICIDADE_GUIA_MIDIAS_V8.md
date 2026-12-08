# TreinoFicha V8 — ficha rápida, guia contextual e demonstrações verificadas

## Objetivo

Preservar a experiência do aluno na academia: encontrar o exercício rapidamente,
ver demonstração, preencher uma série por vez e salvar sem distrações. Não mudar
IDs de exercícios, registros antigos, tabelas do Supabase nem regras de convite.

## Tela sem controles repetidos

- O botão de tema fica junto de **Ficha**, no topo, independentemente da divisão.
- **Criar Treino F/G...** permanece ao lado da última aba, em desktop e celular.
- Removido o botão duplicado de criação da linha inferior.
- **Editar divisão**, **Reiniciar marcações** e **Excluir divisão** ficam em **Mais**.
  As funções continuam disponíveis sem lotar a tela principal.
- Acesso ao **Guia**, compartilhamento, edição de exercícios e **Finalizar** continua.

## Guia realmente contextual

O guia não é texto escrito exclusivamente para uma pessoa: ele é gerado com
séries, repetições, fase, descanso, métodos, observações, prescrição e metadados
da ficha importada ou criada. A janela **Guia** começa pelos termos reconhecidos
nos exercícios da divisão aberta; o glossário completo está disponível depois.

**Separação de autoridade:** as orientações do personal continuam destacadas,
e uma explicação derivada de uma sequência numérica não pode inventar aumento
de peso. Por exemplo, 12–10–8 **não prova** que a carga precisa subir. O sistema
só afirma *pirâmide crescente* quando isso foi prescrito ou selecionado.
O mesmo vale para dropset, GVT, rest-pause, EMOM e aquecimentos: percentuais e
micropausas universais não substituem as instruções do profissional.

Em exercícios sem template confirmado, não são inventados passos de execução;
os passos importados da própria ficha são apresentados como orientação fornecida,
não como foto/GIF validado de catálogo. Alterações manuais de equipamento ou
nome desligam mídias e instruções da variação antiga.

## Foto a foto, como uma reprodução

- A sequência agora aceita de **1 até 12** fotografias verificadas da mesma
  variação, em vez de fixar posição inicial e posição final.
- Todos os frames são exibidos na ordem da fonte. O primeiro é "posição inicial",
  o último "posição final" e os intermediários são "etapa N" (sem inferir biomecânica).
- Existe reprodução automática em laço, modo lento, pausa, navegação por etapa,
  contador e progresso. Fotos estáticas não precisam de reprodução.
- Se uma imagem falhar, não exibir aquela imagem nem substituir por um exercício
  parecido. A fonte de cada mídia deve ter licença e correspondência conferidas.
- Os GIFs já vinculados ao catálogo continuam na opção **Execução contínua**.
  Não foi importada outra biblioteca de GIFs com direitos incertos.

## Corrigido: exercícios sem carga não são todos cronometrados

O registro diferencia repetições de mobilidade sem peso (por exemplo 3×15),
sustentação em segundos e séries com carga. Isso corrige o exemplo de mobilidade
com bastão sem transformar 15 repetições em 15 segundos.

## Cobertura / limites de homologação

A verificação automática cobre métodos selecionados no editor, séries por tempo,
segurança de troca de exercício, ordem de N fotos e não regressão de testes
anteriores. O build deve passar com `npm ci`, `npm run lint`, `npm run test`,
`npm run build` e `npm run verify:pwa`.

O build não substitui testes visuais em Android/iPhone nem revisão por educador
físico para cada movimento. PDFs escaneados, novas máquinas e fontes externas
podem continuar exigindo revisão manual. O projeto não deve declarar a execução
universal como 100% conferida sem uma auditoria humana e de licenciamento.
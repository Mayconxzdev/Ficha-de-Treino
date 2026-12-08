# Meu Treino instalado no celular — PWA

## O que realmente foi implementado

- Manifest válido com tema, descrição, ícones 192/512 px, ícones **maskable** e Apple touch icon de 180 px; inicialização standalone e tela adaptada à área segura do telefone.
- Controle **Instalar app** visível na tela de login, na ficha e na ficha compartilhada. Navegadores Chromium que oferecem `beforeinstallprompt` podem abrir o prompt; outros apresentam instruções apropriadas.
- Service worker versionado a cada build com pré-cache de `/`, `manifest.webmanifest`, ícones e **todos** os JS/CSS gerados no diretório `dist/assets`. Atualização sob demanda, evitando recarregar uma série durante o treino.
- Sem internet, usa os dados locais privados por usuário que já existiam. O Supabase é a fonte de sincronização quando conectado; não fazemos cache de respostas de API, fotos pessoais, login ou conteúdo compartilhado no service worker.
- Cronômetro por deadline (`Date.now`), para que o descanso não aumente artificialmente quando a tela do celular é bloqueada ou o app fica em segundo plano. O som só pode tocar quando o app voltar à execução, conforme restrições do sistema.

## Android (Chrome / Samsung Internet)

1. No navegador, visite https://treinoficha.netlify.app e faça login Google.
2. Toque **Instalar** no aplicativo; se o navegador oferecer o prompt, confirme. Caso contrário, abra ⋮ > Instalar app / Adicionar à tela inicial.
3. Abra pelo novo ícone e confira que a tela não tem a barra de endereços. Registre uma série e valide a sincronização em Evolução.

## iPhone / iPad (Safari e navegadores compatíveis)

1. Abra o site no navegador e entre na sua conta Google com internet.
2. Toque **Instalar app** para ver as instruções. No navegador, use **Compartilhar → Adicionar à Tela de Início**; confirme.
3. Abra o novo ícone. **Importante:** o armazenamento do modo instalado pode ser separado do navegador, exigindo novo login. Ao conectar, o Supabase restaura sua ficha. O iOS não oferece a API `beforeinstallprompt` do Chrome.

## Sem internet e segurança

- Teste apenas depois de instalar e abrir a ficha pelo menos uma vez com internet. Ative modo avião, abra o ícone, marque uma série; reconecte e confirme a atualização em Evolução.
- Se aparecer *conflito*, escolha conscientemente entre mesclar e usar versões. **Não apague os dados do site/app enquanto estiver offline**; dados locais não sincronizados são perdidos quando o armazenamento do navegador é limpo.
- A sessão Google inicial, importação de mídia remota, convites e fotos privadas exigem internet. Não prometemos que demonstrações externas funcionarão offline.
- O cache da aplicação guarda somente o código público, jamais as informações da conta. O backup JSON segue recomendado para registros importantes.

## Checklist de homologação real (a realizar em cada dispositivo)

- [ ] Android Chrome: prompt, instalação, abertura standalone, login Google.
- [ ] Android Samsung Internet: menu de instalação.
- [ ] iPhone Safari: Adicionar à Tela de Início, possível novo login, ficheiro de fotos.
- [ ] Ficha offline depois do primeiro acesso, marcações locais e sincronização ao reconectar.
- [ ] Três séries em pirâmide, tela bloqueada durante cronômetro e registro posterior.
- [ ] Atualização de versão (novo deploy) sem perda do histórico.
- [ ] Site compartilhado em link anônimo e convite do personal, online.

## Netlify

O repositório publica via `npm run build` / `dist`. O script de build gera `dist/sw.js`. O arquivo tem `Cache-Control: no-cache, no-store, must-revalidate` no `netlify.toml`; os bundles com nomes hash recebem cache `immutable`. Não criar outra instância de service worker.
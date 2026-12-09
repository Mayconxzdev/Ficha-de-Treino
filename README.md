<p align="center"><img src="public/icon-192.png" width="80" alt="TreinoFicha"></p>

# TreinoFicha

**Sua ficha, suas cargas, sua evolução.**

Organize treinos de musculação, registre séries e acompanhe seu progresso sem planilhas, anúncios ou assinatura. O personal também pode criar fichas e enviá-las aos alunos.

[**Abrir TreinoFicha**](https://treinoficha.netlify.app/) · [Como usar](docs/USO.md) · [Contribuir](CONTRIBUTING.md)

## Para quem treina

- Crie uma ficha manualmente, importe um PDF com texto, reimporte PDFs gerados pelo TreinoFicha ou reconheça um PDF escaneado no próprio aparelho.
- Consulte demonstrações em dois modos (**Animação** anatômica contínua em SVG via `workout-guide` / Everkinetic CC BY-SA 4.0 e **Passo a passo** por fotografias em domínio público via `free-exercise-db`), com busca ampliada de mais de 800 exercícios traduzidos para português brasileiro (`exercicios-bd-ptbr`, CC0-1.0) e política estrita que bloqueia demonstrações incorretas.
- Registre rapidamente séries, carga, repetições, tempo, descanso e observações direto na ficha: cada série marcada salva automaticamente a sessão no histórico (sem botão Finalizar), preservando cargas anteriores para a próxima execução e suportando HIIT, Tabata e protocolos intervalados.
- Acesse a área pessoal **Eu** (`Minha evolução`, `Medidas e fotos`, `Minha ficha`, `Backup e sincronização`, `Instalar aplicativo`, `Preferências` e `Sair da conta`) para acompanhar seu progresso ou baixar sua ficha completa ou por divisão em PDF A4 limpo (identidade monocromática preto e branco, uma divisão por página).
- Entre com Google, sincronize entre aparelhos e continue registrando localmente quando estiver sem internet.
- Instale pelo navegador como aplicativo (PWA) a partir de **Eu → Instalar aplicativo**; exporte seus dados em JSON ou backup protegido por senha.

## Para o personal

Crie fichas separadas por aluno, personalize exercícios, duplique treinos/fichas como modelos, edite séries e pausas rapidamente, baixe PDFs profissionais (compactos ou ilustrados) e envie convites por link ou WhatsApp. O aluno aceita a ficha na própria conta e mantém seu diário. O compartilhamento de dados de evolução é separado, explícito e revogável.

## Instalação no celular

Abra o site no Chrome/Samsung Internet (Android) ou Safari (iOS) e acesse **Eu → Instalar aplicativo** (ou use **Adicionar à tela de início** no menu do navegador). Faça o primeiro login conectado. Mídias remotas e o primeiro carregamento do OCR podem exigir conexão.

## Desenvolvimento

Requer Node.js 22+ (CI e Netlify usam 22), npm e um ambiente Supabase de teste. Não use credenciais administrativas no frontend.

```sh
git clone https://github.com/Mayconxzdev/Ficha-de-Treino.git
cd Ficha-de-Treino
npm ci
# Copie .env.example para .env.local e configure o projeto de teste.
npm run dev
```

Acesse http://localhost:3000. A aplicação em desenvolvimento não assume a instância pública por padrão.

```sh
npm run lint
npm test
npm run build
npm run verify:pwa
npm run verify:bundle
```

## Documentação

| Guia | Conteúdo |
| --- | --- |
| [Uso](docs/USO.md) | Aluno, personal, importação e offline |
| [Arquitetura](docs/ARQUITETURA.md) | Componentes, dados, sincronização e mídia |
| [Implantação](docs/IMPLANTACAO.md) | Ambientes, OAuth, Supabase e Netlify |
| [Testes](docs/TESTES.md) | Validação automatizada e homologação real |
| [Operação](docs/OPERACAO.md) | Custos, monitoramento, publicação e rollback |
| [Backup administrativo](docs/OPERACAO_BACKUP.md) | Cópia cifrada e ensaio de recuperação |
| [Exclusão de conta](docs/EXCLUSAO_CONTA.md) | Ativação coordenada e legado |
| [Catálogo](docs/CATALOGO_E_SUSTENTABILIDADE.md) | Procedência, curadoria e licenças |
| [Estado do projeto](docs/ESTADO_DO_PROJETO.md) | Progresso das missões, testes e pendências |
| [AGENTS.md](AGENTS.md) | Orientações para agentes de desenvolvimento |

## Estado do serviço

O código é desenvolvido com testes automatizados e implantação estática. A versão pública permanece em beta controlado até a homologação com aparelhos/contas reais e a recuperação de um backup administrativo de produção. A exclusão autônoma de conta está desativada até a implantação coordenada do servidor. A operação gratuita depende das cotas e condições dos provedores; não há promessa de armazenamento ilimitado, disponibilidade permanente ou perda zero.

## Licença e segurança

Código original sob [MIT](LICENSE). As dependências, fotografias e modelos OCR têm licenças próprias: consulte [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O aplicativo organiza registros e não substitui acompanhamento profissional. Para relatar uma vulnerabilidade, leia [SECURITY.md](SECURITY.md). Não inclua dados de alunos em issues.

Hospedado no [Netlify](https://www.netlify.com/) com autenticação e persistência no Supabase.

### Prescrição dinâmica

Consulte [o modelo de técnicas, métricas, alvos e cronômetros](docs/PRESCRICAO_DINAMICA.md), incluindo exemplos e limites explícitos.

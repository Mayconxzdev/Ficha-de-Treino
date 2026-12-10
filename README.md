<p align="center"><img src="public/icon-192.png" width="80" alt="Meu Treino"></p>

# Meu Treino

**Sua ficha, suas cargas, sua evolução.**

Organize treinos de musculação, registre séries e acompanhe seu progresso sem planilhas, anúncios ou assinatura. O personal também pode criar fichas e enviá-las aos alunos.

[**Abrir Meu Treino**](https://meutreino.cv/) · [Como usar](docs/USO.md) · [Contribuir](CONTRIBUTING.md)

## Para quem treina

- Crie uma ficha manualmente, importe um PDF com texto, reimporte PDFs gerados pelo Meu Treino ou reconheça um PDF escaneado no próprio aparelho.
- Consulte demonstrações contínuas do **ExerciseGymGifsDB v1.1.0** (1.323 exercícios identificados) e compare posições ilustradas locais em WebP de **cada movimento exato** quando não existe um par fotográfico revisado. Exercícios estáticos ou GIFs sem duas poses nítidas mostram uma imagem única, sem inventar etapas. Fotografias verdadeiras da base `free-exercise-db` continuam diferenciadas dos quadros extraídos de animações; mídias carregam sob demanda e as posições locais do treino preparado podem ser consultadas offline. Consulte [o inventário visual V18](docs/CATALOGO_VISUAL_V18.md) e os avisos de direitos de mídia antes de publicar.
- Registre rapidamente séries, carga, repetições, tempo, descanso e observações direto na ficha: cada série marcada salva automaticamente a sessão no histórico (sem botão Finalizar), preservando cargas anteriores para a próxima execução e suportando HIIT, Tabata e protocolos intervalados.
- Acesse a área pessoal **Eu** (`Minha evolução`, `Medidas e fotos`, `Minha ficha`, `Backup e sincronização`, `Instalar aplicativo`, `Preferências` e `Sair da conta`) para acompanhar seu progresso ou baixar sua ficha completa ou por divisão em PDF A4 limpo (identidade monocromática preto e branco, uma divisão por página).
- Em **Eu → Minha ficha**, crie um próximo ciclo guiado, por modelo ou manualmente; consulte fichas anteriores, compare exercícios e cargas registradas, reutilize uma cópia, ou exclua somente a ficha arquivada sem apagar as séries realizadas.
- Compare fotos corporais privadas de duas datas em **Eu → Medidas e fotos**, sem estimativas automáticas de gordura ou massa muscular.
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
| [Cobertura visual V18](docs/CATALOGO_VISUAL_V18.md) | Imagens locais, exceções, geração reproduzível, auditoria e qualidade visual |
| [Auditoria completa de demonstrações V18.1](docs/QA_INTEGRAL_DEMONSTRACOES_V18_1.md) | 2.227 entradas auditadas no navegador; 1.596 fotos e 906 imagens anatômicas locais; casos especiais e limites |
| [Lançamento V18](docs/LANCAMENTO_V18.md) | Publicação confirmada, verificações pós-deploy, rollback e riscos operacionais conhecidos |
| [Estado do projeto](docs/ESTADO_DO_PROJETO.md) | Progresso das missões, testes e pendências |
| [Ciclos e evolução](docs/CICLOS_E_EVOLUCAO.md) | Troca de ficha, arquivos anteriores, cargas, fotos, personalização e limites |
| [AGENTS.md](AGENTS.md) | Orientações para agentes de desenvolvimento |

## Estado do serviço

O código é desenvolvido com testes automatizados e implantação estática. A versão pública permanece em beta controlado até a homologação com aparelhos/contas reais e a recuperação de um backup administrativo de produção. A exclusão autônoma de conta está desativada até a implantação coordenada do servidor. A operação gratuita depende das cotas e condições dos provedores; não há promessa de armazenamento ilimitado, disponibilidade permanente ou perda zero.

## Licença e segurança

Código original sob [MIT](LICENSE). As dependências, fotografias e modelos OCR têm licenças próprias: consulte [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O aplicativo organiza registros e não substitui acompanhamento profissional. Para relatar uma vulnerabilidade, leia [SECURITY.md](SECURITY.md). Não inclua dados de alunos em issues.

Hospedado no [Netlify](https://www.netlify.com/) com autenticação e persistência no Supabase.

### Prescrição dinâmica

Consulte [o modelo de técnicas, métricas, alvos e cronômetros](docs/PRESCRICAO_DINAMICA.md), incluindo exemplos e limites explícitos.

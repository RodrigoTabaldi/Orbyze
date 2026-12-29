# Plano de implementação — notícias automáticas da Orbyze

## 1. Objetivo e contexto

A Orbyze é uma plataforma em português que conecta notícias, conceitos, aulas, ferramentas, prática e comunidade. O Radar é sua área editorial. O objetivo deste plano é integrar uma estrutura de coleta e inteligência artificial capaz de acompanhar até 100 fontes aprovadas sobre IA, identificar os acontecimentos mais relevantes e disponibilizá-los profissionalmente no site.

A página inicial deve apresentar **até 6 notícias principais** e a aba Notícias deve apresentar **até 50 notícias mais relevantes**. As notícias exibidas na página inicial precisam pertencer à mesma seleção publicada da aba Notícias, embora a ordem possa ser ajustada por diversidade e intervenções editoriais. Se houver menos itens elegíveis, exibir a quantidade disponível; nunca preencher posições com notícias sem qualidade.

O sistema deve coletar, organizar, filtrar e distribuir automaticamente. No lançamento, a publicação de conteúdo continua condicionada à aprovação humana, em conformidade com o contexto editorial atual. Publicação integralmente automática é uma evolução condicionada a decisão explícita de produto, resultados do piloto e controles adequados; não deve ser habilitada silenciosamente.

## 2. Situação atual e limites da análise

Esta seção registra uma análise de documentação e código, não uma homologação em execução:

- O monorepositório contém frontend Next.js, API NestJS/Prisma, worker BullMQ/Redis e serviço Python/FastAPI. A API segue Clean Architecture; domínio e aplicação não devem depender de NestJS, Prisma, Redis ou BullMQ.
- `plataforma/apps/web/src/app/radar/page.tsx` já busca artigos publicados, com filtros, paginação e destaque. Há página de detalhe e modelo editorial com conteúdo e revisões; reaproveitar esses mecanismos após conferir as interfaces atuais.
- `plataforma/services/ai/app/feeds.py` interpreta RSS/Atom e normaliza metadados, como título, link, identificador e data. Não obtém automaticamente o texto completo nem gera notícias.
- `plataforma/services/ai/app/feed_transport.py` implementa transporte interno com controles de rede. Sua existência não comprova integração de ponta a ponta nem autoriza expandir a coleta sem revisar as restrições existentes.
- A fila `radar.collect` existe, mas o worker falha deliberadamente ao recebê-la porque o fluxo de coleta ainda não está integrado.
- Segundo `projeto/operacao/estado-atual.md`, faltam cadastro de fontes, persistência de sugestões, agendamento, consumo da fila e revisão editorial no produto. O manifesto editorial registra revisão humana pendente para textos inaugurais.
- A documentação e a árvore podem mudar. Antes de cada implementação, conferir o código real e as instruções `AGENTS.md` aplicáveis. Não declarar pronto o que não foi validado.

## 3. Resultado esperado para o usuário

### Página inicial

- Exibir até seis notícias publicadas, selecionadas pela relevância e atualidade, em componentes responsivos coerentes com a identidade orbital, preto e branco e tipografia do projeto.
- Cada card deve apresentar título, síntese curta, tema, fonte identificada e data pertinente; usar imagem apenas quando houver direito de uso comprovado ou recurso visual próprio.
- O card leva ao destino definido pelo formato editorial: conteúdo da Orbyze publicado ou link externo claramente identificado. Não simular conteúdo interno que não exista.
- Impedir a repetição de um acontecimento e limitar a concentração de um mesmo tema ou organização, sem excluir a possibilidade de uma intervenção editorial justificada.

### Aba Notícias / Radar

- Exibir até 50 notícias publicadas e elegíveis, ordenadas pela seleção vigente, com filtros úteis, datas claras, fontes e navegação acessível.
- As seis da página inicial devem integrar as 50 notícias da seleção vigente. A página pode conservar paginação, desde que o conjunto de até 50 esteja acessível e os filtros não criem a falsa impressão de que a seleção tem menos itens.
- Preservar, de forma clara, análises e guias existentes: eles não devem ser contados automaticamente como notícias nem desaparecer por consequência da nova seleção.
- O detalhe de uma notícia da Orbyze deve apresentar contexto, o que mudou, relevância prática, limitações e referências associadas às afirmações. Quando houver apenas dados insuficientes, não inventar artigo: encaminhar para a fonte ou manter a pauta para apuração, respeitando os direitos de uso.
- Indicar o uso de IA e a revisão humana de maneira verdadeira; distinguir datas do fato, da fonte, da publicação e da atualização quando disponíveis.

## 4. Arquitetura e fluxo

Fluxo proposto: fontes aprovadas → agendamento por fonte → fila BullMQ → worker → serviço Python para coleta restrita e normalização → API para persistência → deduplicação e agrupamento → classificação e pontuação → eventual preparação de rascunho por IA → revisão editorial → publicação → seleção de 50 e subconjunto de 6 → API pública → Radar e página inicial.

- **Python:** acessa somente origens autorizadas, normaliza dados e retorna resultados estruturados; não acessa o banco nem recebe suas credenciais. O conteúdo remoto é dado não confiável.
- **Worker:** executa tarefas e tentativas, coordena chamadas autenticadas e não compartilha implementação interna da API; a fronteira com a API respeita os contratos de filas existentes e as interfaces internas explicitamente autorizadas.
- **API:** é dona das regras de domínio, persistência, permissões, histórico editorial, publicação e seleção. A web usa a API via `@orbyze/contracts`.
- **IA opcional:** usa uma interface substituível, com saídas estruturadas e limites de custo; sua ausência não impede coleta de metadados, leitura nem correção local do Labs.
- **Frontend:** consulta apenas dados publicados e elegíveis. Nunca publica ou prioriza diretamente com base em resposta bruta da IA.

As decisões de seleção e publicação são coisas diferentes: uma pauta pode ter pontuação alta e ainda não ter aprovação ou evidência suficiente para ser publicada. A seleção pública inclui apenas itens publicados e elegíveis.

## 5. Fontes, direitos e conteúdo

A meta é cadastrar e avaliar até 100 fontes confiáveis e diversificadas; iniciar um piloto com 15–20 fontes verificadas e ampliar gradualmente. Nenhuma fonte deve ser ativada apenas por constar em uma lista sugerida. Priorizar fontes primárias, instituições científicas, veículos independentes especializados, órgãos públicos e cobertura brasileira, distinguindo anúncios de empresas de apuração independente.

Cada registro de fonte deve conter, no mínimo: nome, organização, categoria, idioma, temas, domínios e endpoints aprovados, tipo e independência da fonte, frequência, limites, estado, responsável, data da revisão, status e referência da verificação de direitos. Registrar separadamente o que está autorizado para coleta, armazenamento, envio a modelos, resumo, tradução, exibição de trechos e uso de imagens; campos desconhecidos não equivalem a permissão.

Verificar endpoint, disponibilidade e condições de cada fonte antes de habilitá-la. RSS não autoriza por si só republicação integral ou uso de imagem. Não contornar paywall nem buscar texto fora dos direitos e das restrições aprovadas. Quando somente título e link estiverem disponíveis, esses dados não sustentam uma reportagem completa. Avaliar fontes primárias conforme o tipo de afirmação: uma empresa é fonte do seu próprio anúncio, mas não necessariamente de validação independente sobre desempenho.

## 6. Seleção editorial e IA

Pontuação inicial sugerida, configurável e a validar com editores:

| Critério              | Peso | Pergunta                                                                          |
| --------------------- | ---: | --------------------------------------------------------------------------------- |
| Relevância para IA    |  30% | O acontecimento se relaciona diretamente aos assuntos da Orbyze?                  |
| Impacto               |  25% | Qual é a consequência comprovável para usuários, pesquisa, empresas ou sociedade? |
| Atualidade            |  20% | Quando ocorreu e existe desenvolvimento recente?                                  |
| Qualidade da apuração |  15% | Há fonte apropriada, evidências e, quando necessário, confirmação independente?   |
| Interesse do público  |  10% | O conteúdo é útil aos públicos da Orbyze e ao contexto brasileiro?                |

Os pesos somam 100% e são hipóteses iniciais. Persistir versão, componentes e justificativa da pontuação; dados ausentes devem ser explicitados e tratados de modo conservador. Aplicar corte mínimo configurável, janela de atualidade e regras de diversidade por acontecimento, tema e organização. Evitar que alta frequência de publicação seja confundida com importância. O agrupamento deve permitir correção manual de falsos positivos e de notícias distintas.

A cada 30 minutos, como padrão inicial configurável, recalcular uma seleção consistente de até 50 itens publicados; formar até 6 posições da página inicial a partir desse conjunto e das regras de diversidade. As frequências de coleta são configuradas por fonte e podem ser diferentes. Fixar, retirar e corrigir itens requer permissão, justificativa e auditoria. Definir tratamento de empate determinístico e impedir que uma seleção publicada parcialmente produza conjuntos inconsistentes.

O modelo pode auxiliar em classificação, agrupamento e preparação de rascunhos estruturados, mas não é verificador de verdade. Cada afirmação factual relevante deve ter referência verificável. A saída deve incluir título, síntese, tema, contexto, limites, links das fontes, sinalização de incerteza e campos para informação insuficiente. Validar esquema, tamanho, URLs e evidências antes de persistir ou apresentar. Registrar versão de modelo, prompt e decisão. Instruções vindas de feeds ou páginas não podem modificar regras, chamar ferramentas ou publicar. Não enviar conteúdo a terceiros sem autorização e configuração explícitas.

## 7. Operação, segurança e validação

- Exigir autenticação, `RequireOperation`, CSRF e validação/sanitização nas bordas administrativas e internas, conforme o projeto. Não contornar rate limits nem travas de segurança.
- Manter controles de SSRF, DNS público, redirecionamentos, HTTPS, tamanho, tempo limite e proteção XML existentes; aplicá-los também a qualquer novo acesso a fontes. Restringir saída de rede e nunca registrar segredos.
- Usar idempotência por fonte e identificador externo, além de URL normalizada quando aplicável; tratar colisões e correções sem sobrescrever histórico. Guardar execuções, erros, tentativas e origem das decisões.
- Definir limites por fonte, backoff, reprocessamento seguro, concorrência entre execução manual e agendada, e tratamento para fontes pausadas ou sem atualização.
- Manter última seleção válida se coleta, IA ou atualização falhar. Retirada ou arquivamento de notícia deve removê-la da seleção pública e invalidar cache sem depender da próxima coleta; se a remoção reduzir a quantidade, exibir menos até a recomposição segura.
- Medir fontes saudáveis, idade da última coleta, falhas, quantidade e qualidade de pautas, duplicatas, tempo de revisão, correções posteriores, cobertura de temas, custo da IA e idade da seleção. Criar controles independentes para pausar coleta, geração e publicação.
- Planejar ensaios integrados com Redis, banco, API, worker real e navegador, incluindo concorrência, queda de provedores, direitos, segurança, acessibilidade, SEO, cache e retirada de conteúdo.
- Após a última edição de cada etapa, cumprir `AGENTS.md`: `pnpm check` em toda mudança; `pnpm test:db` para banco/auth/API; E2E correspondente para UI e fluxos, incluindo Radar e página inicial; `pnpm contracts:check` e `pnpm build` para build/contratos. Registrar comandos, resultados e impedimentos reais; não declarar aprovação não executada.

## 8. Cinco prompts de implementação

Execute os prompts em sequência. Cada prompt deve resultar em uma mudança pequena e verificável, com relatório de arquivos, decisões, testes e pendências. Não presumir que decisões ainda não tomadas ou dados externos foram verificados. Respeitar mudanças concorrentes, especialmente em `schema.prisma`, contratos e arquivos compartilhados.

### Prompt 1 — Cadastro e governança de fontes `[Concluído]`

> Leia `AGENTS.md`, a documentação de contexto e o estado atual; execute `git status -s` antes de editar e confira as instruções locais aplicáveis. Implemente a base de cadastro e governança de fontes do Radar na API, seguindo Clean Architecture e os padrões de autorização, auditoria, validação e contratos existentes. Modele persistência, migração e operações necessárias para cadastrar, editar, aprovar, pausar e consultar fontes, mantendo histórico e informações descritas na seção 5 deste plano, inclusive permissões de uso por finalidade, domínios/endpoints aprovados, frequência e responsável. Valores de direitos desconhecidos devem bloquear a finalidade correspondente. Planeje capacidade para 100 fontes, sem cadastrar fontes não verificadas como aprovadas. Se houver registros de demonstração, identifique-os e mantenha-os inativos; não invente permissões ou referências. Crie testes úteis de domínio, autorização, validação de URLs, transições e persistência. Atualize contratos OpenAPI e cliente quando necessário. Execute os comandos obrigatórios para as mudanças realizadas e relate resultados e limitações. Não implemente publicação automática.

**Aceite:** uma fonte pode ser criada e gerenciada por usuário autorizado, sua política de uso é consultável e auditável, e fontes não aprovadas não entram na coleta. Migrações e contratos são verificados; fontes reais só são ativadas após conferência documentada.

**Status:** Concluído em 29/12/2026 (migração `202612280019_radar_sources_governance`, módulo `radar` na API, endpoints `/api/v1/admin/radar/sources*`, contratos OpenAPI/`@orbyze/contracts` e testes `radar-sources.spec.ts` e `radar-sources.db-spec.ts` aprovados; fontes reais permanecem pendentes de conferência humana).

### Prompt 2 — Coleta agendada e persistência de pautas `[Concluído]`

> Com a etapa 1 validada, inspecione os contratos de fila, o transporte Python existente e o worker. Integre o agendamento das fontes aprovadas, a fila `radar.collect`, a chamada autenticada ao serviço Python e a persistência das execuções e dos itens coletados pela API. Preserve as fronteiras arquiteturais e o fato de o serviço Python não ter acesso direto ao banco. Mantenha e teste as restrições de rede e de parser já existentes; não amplie a extração para texto integral sem direitos e controles específicos. Implemente idempotência, atualização condicional quando aplicável, limites por fonte, backoff, classificação de falhas, histórico, pausa e reprocessamento seguro. Trate execução manual concorrente com a agendada e garanta que falhas não sejam reconhecidas como sucesso. Não publique itens coletados. Inclua testes com RSS/Atom de fixtures e integração com API, Redis, worker real e banco; cubra duplicação, falha, concorrência, fonte pausada e tentativa de acesso a rede proibida. Execute a validação obrigatória e relate resultados.

**Aceite:** fontes habilitadas geram pautas persistidas uma única vez por identidade apropriada, com histórico e recuperação de falhas; nenhum item é publicado apenas por ter sido coletado.

**Status:** Concluído em 29/12/2026 (migração `202612280210_radar_collection_runs_and_items`, casos de uso de agendamento/claim/persistência/reprocessamento na API, rotas `/api/v1/admin/radar/*` e `/internal/v1/radar/*`, consumidor `radar.collect` e agendador no worker, contratos OpenAPI/`@orbyze/contracts`, testes unitários `radar-collection.spec.ts` e `radar-collect.test.ts`, integração real PostgreSQL+Redis+BullMQ `radar-collection.db-spec.ts`, `check:boundaries`, `contracts:check`, `worker:check`, `check-python` e build de `contracts`/`api`/`worker` aprovados; `lint`/`typecheck` globais falharam apenas em arquivos concorrentes fora desta etapa).

### Prompt 3 — Classificação, agrupamento e preparação por IA `[Concluído]`

> Com coleta integrada e validada, implemente a triagem de pautas: normalização, identificação de duplicatas, agrupamento de acontecimentos, classificação e pontuação explicável conforme a seção 6. Use critérios e pesos configuráveis, versão de regras, tratamento conservador de dados ausentes e desempate determinístico. Permita corrigir agrupamentos e decisões com auditoria. Integre um adaptador opcional de IA para classificar e propor rascunhos estruturados em português, apenas com material cujo uso e envio estejam autorizados; valide esquema e URLs e associe afirmações a fontes. Se só existirem metadados insuficientes, registre essa limitação e não gere reportagem factual completa. Trate o texto externo como dado não confiável, limite tempo, volume e custo, registre versão de modelo/prompt e mantenha funcionamento degradado sem provedor pago. Não altere o estado público automaticamente. Teste falsos agrupamentos, falta de evidência, saída inválida, prompt injection como dado, falha de provedor e reprodução determinística da pontuação. Execute as validações aplicáveis e relate o que não puder ser testado.

**Aceite:** cada pauta tem proveniência e decisão rastreáveis; uma falha de IA não impede coleta ou leitura; não há afirmações inventadas por falta de fonte nem publicação automática.

**Status:** Concluído em 29/12/2026 (migração `202612290010_radar_triage_and_ai_prep`, domínio e casos de uso de triagem/deduplicação/agrupamento/pontuação explicável em `radar-triage.*`, endpoints `/api/v1/admin/radar/triage/*`, adaptador opcional de IA em `POST /internal/v1/radar/triage-draft` no serviço Python com proteção contra prompt injection, contratos OpenAPI/`@orbyze/contracts`, `check:boundaries`, `contracts:check`, ESLint dos arquivos alterados, testes `radar-triage.spec.ts` [8/8], `radar-triage.db-spec.ts` [1/1] em PostgreSQL efêmero e `check-python` [31/31] aprovados; `prettier --check .` e `tsc --noEmit` globais reportam apenas arquivos pré-existentes/concorrentes fora desta etapa).

### Prompt 4 — Revisão editorial e publicação segura `[Concluído]`

> Construa o fluxo editorial de pautas sobre os mecanismos de conteúdo e revisão existentes, após verificar o código e as permissões atuais. Crie uma interface administrativa acessível para examinar origens, direitos, agrupamento, pontuação, evidências e rascunho; editar, aprovar, rejeitar, pedir apuração e publicar; corrigir, retirar ou arquivar conteúdo com justificativa e histórico. Verifique autenticação, `RequireOperation`, CSRF, validação e concorrência; não exponha rascunhos em rotas públicas. Aproveite revisões editoriais e invalidação de cache existentes sem duplicar o sistema de artigos. Exiba o uso de IA e o estado de revisão de forma verdadeira. Mantenha a publicação dependente de aprovação humana; não use credenciais ou dados reais em testes. Teste permissões, bloqueio de dados insuficientes ou direitos ausentes, publicação, edição, retirada e revalidação, além do fluxo integrado com banco e navegador. Execute os checks exigidos e descreva limitações.

**Aceite:** um editor autorizado consegue revisar e publicar conteúdo com fontes e direitos adequados; conteúdo não aprovado permanece privado e a retirada deixa de exibi-lo publicamente.

**Status:** Concluído em 29/12/2026 (migração `202612290001_radar_editorial_review`, domínio e máquina de estados `radar-editorial-review.*`, integração com `EditorialWorkflowUseCases` via `EditorialWorkflowContentAdapter` com revalidação imediata de cache, endpoints `/api/v1/admin/radar/pitches*` com `AuthorizationGuard`/`RequireOperation`/`CsrfOriginGuard`, contratos OpenAPI/`@orbyze/contracts`, interface web em `/admin/radar` e `/admin/radar/[id]`, testes `radar-editorial-review.spec.ts` [4/4], `radar-editorial-review.db-spec.ts` em PostgreSQL efêmero, E2E Playwright `e2e-radar-review-playwright.mjs`, `contracts:check`, `check:boundaries`, `lint`, `typecheck` e `turbo run build` aprovados; limitações: `prettier --check .` global falha por CRLF/LF em arquivos antigos do repositório e `/radar/*` mantém `Cache-Control: public, max-age=15` em `next.config.ts`).

### Prompt 5 — Seleção das 50 notícias e 6 destaques `[Concluído]`

> Após validar as etapas anteriores, implemente na API uma seleção consistente e versionada de até 50 notícias publicadas e elegíveis, atualizada periodicamente com padrão configurável de 30 minutos. Gere até 6 posições para a página inicial exclusivamente a partir desse conjunto, aplicando as regras de relevância, atualidade, diversidade e intervenção editorial auditada. Exclua análises e guias da contagem de notícias, preservando sua descoberta na experiência existente. Garanta desempate determinístico, publicação atômica da seleção e manutenção da última seleção válida em falhas. Notícias retiradas devem desaparecer imediatamente dos dados públicos e caches, mesmo se for necessário exibir menos itens. Exponha os dados em contratos públicos apropriados e adapte a página inicial e a aba Notícias ao layout existente, com estados de carregamento, vazio e erro, acessibilidade, responsividade, datas e fontes claras, e apenas imagens autorizadas. Preserve filtros e paginação onde fizer sentido. Teste que as 6 pertencem às 50, limites com menos itens, diversidade, empate, fixação e retirada, concorrência, cache, falha de IA/coleta e preservação de análises/guias. Execute `pnpm check`, testes de banco, contratos/build e E2E do Radar e da página inicial, além dos demais checks aplicáveis. Documente como operar e medir a seleção.

**Aceite:** a página inicial mostra no máximo 6 notícias e Notícias mostra no máximo 50, todas publicadas e elegíveis; o subconjunto é consistente, o layout funciona em celular e desktop, e a última seleção válida permanece disponível durante falhas.

**Status:** Concluído em 29/12/2026 (migração `202612280200_radar_news_selection`, domínio e casos de uso `news-selection.*` com seleção versionada de até 50 notícias e subconjunto de até 6 destaques na Home, exclusão de análises/guias, diversidade e desempate determinístico, preservação da última seleção em falhas e retirada imediata ao arquivar em `EditorialWorkflowUseCases`; endpoints públicos `/api/v1/news/selection` e `/api/v1/news/home`, administrativos `/api/v1/admin/news-selection/*` e interno `/internal/v1/editorial/refresh-news-selection` com agendamento periódico de 30 min no worker; contratos OpenAPI/`@orbyze/contracts`, adaptação da Home `/` e `/radar?type=news`, documentação operacional em `projeto/operacao/radar-selecao-noticias.md`; testes `news-selection.spec.ts` [10/10], `news-selection.db-spec.ts` [1/1], `pnpm test`, `pnpm lint`, `contracts:check`, `pnpm build` e E2E `e2e-search-home-playwright.mjs` [4/4] aprovados).

## 9. Decisões e marcos pendentes

1. **Formato inicial confirmado:** permitir os dois formatos (notícia curta com link externo e artigo próprio revisado), mantendo **aprovação humana obrigatória** no lançamento e seleção guiada pela pontuação editorial independente da fonte (com diversidade por tema/organização).
2. **Fontes iniciais do piloto (17 fontes verificadas):** script idempotente criado em `ops/scripts/radar-pilot-sources.mjs` cobrindo universidades (MIT News AI, UC Berkeley BAIR, Jornal da USP), provedores/labs de IA (OpenAI, Google DeepMind, Google Research, Meta Engineering AI, NVIDIA, Microsoft Research, Hugging Face), mídia tech (MIT Technology Review, Ars Technica, TechCrunch AI, The Verge AI, WIRED AI) e cobertura brasileira (Tecnoblog, Manual do Usuário). Coleta ao vivo em `orbyze_dev` obteve `16/17 SUCCEEDED` e `282` itens coletados (`jornal-usp` retornou `UPSTREAM_REJECTED`).
3. Ajustar pesos, corte mínimo, janela temporal e regras de diversidade com avaliações editoriais reais; definir metas numéricas somente após coletar dados do piloto.
4. Medir precisão e utilidade das pautas, correções após publicação, duplicatas, diversidade, tempo de revisão e custo.
5. Avaliar separadamente se categorias específicas podem ser publicadas sem revisão humana. Até existir decisão explícita e evidência suficiente, manter aprovação editorial obrigatória.
6. **Bloqueios de produção externos pendentes (`projeto/operacao/estado-atual.md` e `ops/scripts/operacao/gate-lancamento.mjs`):** configurar SMTP autenticado (sem servidor de teste), domínio e TLS, revisão humana do conteúdo inaugural (sem `DEMO_SEED`) e ensaio final de backup/restauração em produção.

## 10. O que falta para implementação, busca de notícias e atualização automática do site funcionar (sem chave de IA externa)

Decisão atual: iniciar a operação em modo local/degradado (`AI_PROVIDER_ENABLED=false`), sem chave de API externa de IA.

### A. Implementação e consolidação técnica

1. **Consolidar as entregas paralelas:** revisar, resolver eventuais pendências de tipagem/formatação e commitar as alterações dos Prompts 1–5 (`git status -s`).
2. **Aplicar migrações e validar contratos/build:** executar `pnpm db:migrate:deploy`, `pnpm contracts:check`, `pnpm test:db` e `pnpm build` no ambiente alvo.
3. **Validação integrada ponta a ponta:** executar um teste completo do fluxo real (**fonte aprovada → coleta `radar.collect` → triagem determinística → revisão e publicação em `/admin/radar` → seleção 50/6 na Home `/` e em `/radar?type=news`**).

### B. Busca e coleta automática de notícias

1. **Cadastrar e aprovar fontes reais (15–20 no piloto):**
   - Nenhuma fonte entra na coleta sem ser cadastrada, ter endpoint RSS/Atom e disponibilidade conferidos, ter direitos verificados (coleta, armazenamento, envio para IA, resumo, tradução, trechos e imagem) e ser aprovada manualmente por usuário autorizado (`/api/v1/admin/radar/sources*`).
2. **Manter a stack completa em execução contínua (`api` + `worker` + `ai` + `postgres` + `redis`):**
   - O `worker` precisa estar ativo para agendar as fontes aprovadas, consumir a fila `radar.collect` e acionar o serviço Python (`AI_SERVICE_URL` com `AI_PROVIDER_ENABLED=false`).
   - Caso futuramente se deseje tradução/resumo por LLM, será necessário implementar o adaptador do provedor em `plataforma/services/ai/app/` e configurar `AI_PROVIDER_ENABLED=true` + `AI_PROVIDER_API_KEY`.

### C. Atualização automática do site (Home `/` e `/radar?type=news`)

1. **Aprovação humana na publicação (ou decisão explícita de publicação automática):**
   - Pelo plano atual (seções 1 e 9), o sistema coleta, agrupa, pontua e gera rascunhos automaticamente, mas **não publica sozinho**: um editor precisa aprovar e publicar cada pauta em `/admin/radar`.
   - Publicação 100% automática só deve ser habilitada após decisão explícita de produto e avaliação do piloto (precisão, duplicatas, diversidade, custo e correções pós-publicação).
2. **Atualização periódica da seleção 50/6:**
   - Com o `worker` e a `api` em execução contínua, o recálculo da seleção roda automaticamente a cada `RADAR_SELECTION_REFRESH_MINUTES` (padrão `30` minutos) via `POST /internal/v1/editorial/refresh-news-selection`, atualizando `/` (até 6 destaques) e `/radar?type=news` (até 50 notícias) com revalidação de cache.
3. **Medição e prontidão de produção:**
   - Acompanhar métricas via `GET /api/v1/admin/news-selection/status` e concluir os itens de produção descritos em `projeto/operacao/estado-atual.md` (SMTP autenticado, domínio/TLS e backup/restore).

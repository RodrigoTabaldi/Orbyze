# Orbyze | Diário de execução

**Estado atual** — Etapas 01, 02, 03, 04, 05 e 06 concluídas e validadas. Base completa do monorepo, infraestrutura local/CI, monólito modular NestJS com Clean Architecture, modelo relacional Prisma + `pgvector` + seed determinístico, autenticação Better Auth em `/api/auth` com matriz central de permissões, auditoria, comando seguro de bootstrap administrativo e telas acessíveis em português, além da interface responsiva e catálogo de componentes prontos para a Etapa 07.

Voltar ao [projeto](../PROJETO.md). Marque uma etapa somente após conferir sua entrega e registrar as evidências.

## Regras para as próximas etapas

1. **Leia este diário antes de começar** qualquer nova etapa, junto com `PROJETO.md` e `CONTEXTO.md`.
2. **Altere apenas o necessário** para o escopo da etapa atual e suas dependências diretas, preservando materiais e entregas anteriores.
3. **Valide o resultado com comandos reais** (`pnpm check`, `pnpm build` e os casos de aceite da etapa) antes de marcar a caixa como concluída.
4. **Registre cada execução** abaixo com arquivos alterados, decisões/desvios, comandos efetivamente executados, evidências reais, falhas ou pendências e próximo passo.
5. **Proibições absolutas:**
   - Nunca versionar segredos, credenciais, chaves pagas de API ou arquivos `.env` reais.
   - Nunca executar exclusões destrutivas de dados, histórico ou documentação pré-existente.
   - Nunca inventar, omitir ou mascarar resultados de testes ou validações.

## Etapas

- [x] [01 · Base do repositório](../prompts/01_base_do_repositorio.md)
- [x] [02 · Ambiente local e integração contínua](../prompts/02_ambiente_local_e_integracao_continua.md)
- [x] [03 · Módulos e contrato da API](../prompts/03_modulos_e_contrato_da_api.md)
- [x] [04 · Dados, migrações e conteúdo inicial](../prompts/04_dados_migracoes_e_conteudo_inicial.md)
- [x] [05 · Contas, sessões e permissões](../prompts/05_contas_sessoes_e_permissoes.md)
- [x] [06 · Interface e navegação responsiva](../prompts/06_interface_e_navegacao_responsiva.md)
- [ ] [07 · Painel editorial e publicação](../prompts/07_painel_editorial_e_publicacao.md)
- [ ] [08 · Orbyze Radar e blog](../prompts/08_orbyze_radar_e_blog.md)
- [ ] [09 · Orbyze Atlas interativo](../prompts/09_orbyze_atlas_interativo.md)
- [ ] [10 · Orbyze Academy e trilhas](../prompts/10_orbyze_academy_e_trilhas.md)
- [ ] [11 · Orbyze Labs e correção](../prompts/11_orbyze_labs_e_correcao.md)
- [ ] [12 · Meu espaço e retomada](../prompts/12_meu_espaco_e_retomada.md)
- [ ] [13 · Orbyze Tools e calculadora](../prompts/13_orbyze_tools_e_calculadora.md)
- [ ] [14 · Orbyze Hub e moderação](../prompts/14_orbyze_hub_e_moderacao.md)
- [ ] [15 · Página inicial e busca unificada](../prompts/15_pagina_inicial_e_busca_unificada.md)
- [ ] [16 · Coleta de pautas com Python](../prompts/16_coleta_de_pautas_com_python.md)
- [ ] [17 · Tutor com fontes e modo local](../prompts/17_tutor_com_fontes_e_modo_local.md)
- [ ] [18 · Orbyze Insights e métricas](../prompts/18_orbyze_insights_e_metricas.md)
- [ ] [19 · Validação completa do piloto](../prompts/19_validacao_completa_do_piloto.md)
- [ ] [20 · Publicação e operação do MVP](../prompts/20_publicacao_e_operacao_do_mvp.md)

## Registro por etapa

### Etapa 01 — 2026-12-27

- **Objetivo**
  - Preparar a base executável do monorepo Orbyze em português com pnpm, Turborepo, Next.js (`apps/web`), NestJS (`apps/api`), BullMQ (`apps/worker`), Python FastAPI/Pydantic/uv (`services/ai`), contratos e configurações compartilhadas (`packages/contracts`, `packages/config`), fronteiras verificadas automaticamente, ADR de arquitetura e contratos de execução local sem exigir chaves pagas.

- **Versões efetivamente instaladas e fixadas**
  - Runtimes e gerenciadores: `Node.js 26.15.1` (`.node-version`, `.nvmrc`), `pnpm 12.31.0` (`packageManager`, `pnpm-lock.yaml`), `Python 3.15.3` (`services/ai/.python-version`), `uv 0.14.0` (`services/ai/uv.lock`), `Docker 29.10.2` (presente no ambiente para a Etapa 02).
  - Monorepo e qualidade JS/TS: `turbo 2.11.17`, `typescript 5.9.3` (escolhido `< 6.1.0` para compatibilidade total de `peerDependencies` com `eslint-config-next`, `typescript-eslint` e `ts-jest`), `eslint 9.39.5` (escolhido para zero conflitos de `peerDependencies` com `eslint-config-next 16.5.3`), `prettier 3.10.3`.
  - Aplicações JS/TS: `next 16.5.3`, `react 19.3.1`, `react-dom 19.3.1`, `tailwindcss 4.3.5`, `@nestjs/core 12.7.6`, `@nestjs/common 12.7.6`, `@nestjs/platform-express 12.7.6`, `bullmq 6.9.3`, `ioredis 6.2.0`, `zod 4.6.7`, `jest 30.5.2`, `ts-jest 29.4.16`, `supertest 7.3.2`, `vitest 5.1.2`, `tsx 4.23.16`.
  - Serviço Python (`services/ai`): `fastapi 0.169.0`, `pydantic 2.14.4`, `uvicorn 0.58.0`, `pytest 9.2.0`, `httpx 0.29.0`, `ruff 0.17.8`, `mypy 2.5.0`.

- **Alterações e decisões**
  - Todos os documentos, PDFs, prompts e vetores pré-existentes (`CONTEXTO.md`, `PROJETO.md`, `docs/*.pdf`, `marca/*.svg`, `prompts/*.md`) foram preservados sem alterações. Os SVGs da marca foram copiados para `apps/web/public/brand/` para exibição no Next.js.
  - **Desvio técnico documentado (ESM no NestJS 12):** `@nestjs/common@12.7.6` e `@nestjs/core@12.7.6` são publicados em ESM (`"type": "module"`). Por isso, `apps/api/package.json` adotou `"type": "module"`, `packages/config/tsconfig.node.json` adotou `module/moduleResolution: "Node16"` e o Jest da API executa com `--experimental-vm-modules`.
  - **Desvio técnico documentado (Windows PowerShell):** no Windows com `ExecutionPolicy` padrão, `pnpm.ps1` pode ser bloqueado; o `README.md` orienta o uso de `pnpm.cmd` no PowerShell ou `pnpm` no CMD/Linux, e `scripts/lib/exec.mjs` resolve `npm_execpath`/`pnpm.cmd` sem `shell: true` (evitando DEP0190 e sem depender de Bash).
  - **Política de supply-chain do pnpm 12:** `pnpm-workspace.yaml` declara explicitamente `allowBuilds` (`esbuild: true`, `@parcel/watcher: false`, `msgpackr-extract: false`) e `minimumReleaseAgeExclude` para `bullmq@6.9.3`.
  - **Arquivos criados/alterados:**
    - Raiz: `.editorconfig`, `.gitignore`, `.node-version`, `.nvmrc`, `.prettierignore`, `.prettierrc.json`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `README.md`.
    - Pacotes compartilhados: `packages/config/*` (`tsconfig.base.json`, `tsconfig.node.json`, `tsconfig.nestjs.json`, `tsconfig.nextjs.json`, `eslint.base.mjs`), `packages/contracts/*` (`src/index.ts`, `src/public.ts`, `src/queues.ts`, `test/contracts.test.ts`).
    - Aplicações: `apps/web/*` (página inicial Orbyze em identidade preto/branco orbital sem chamadas de rede em build + `/dev/diagnostico` dinâmico via `API_INTERNAL_URL` + `test/api-client.test.ts`), `apps/api/*` (`src/create-app.ts`, `src/main.ts`, `src/app.module.ts`, `src/health/*`, `test/health.e2e-spec.ts`), `apps/worker/*` (`src/index.ts`, `src/check.ts`, `test/check.test.ts`).
    - Serviço Python: `services/ai/*` (`.python-version`, `pyproject.toml`, `uv.lock`, `app/factory.py`, `app/main.py`, `app/schemas.py`, `tests/test_health.py`).
    - Automação e documentação: `scripts/*` (`lib/exec.mjs`, `setup-local.mjs`, `dev.mjs`, `check-boundaries.mjs`, `test-boundaries.mjs`, `check-python.mjs`, `build-python.mjs`, `run-check.mjs`, `run-build.mjs`), `docs/adr/001-arquitetura.md`, `docs/execucao.md`.

- **Comandos realmente executados**
  - `python -m pip install --upgrade uv` e `npm.cmd install -g pnpm@12.31.0`
  - `pnpm.cmd install` e `pnpm.cmd peers check`
  - `uv lock` e `uv sync --frozen` (em `services/ai`)
  - `pnpm.cmd setup:local`
  - `pnpm.cmd worker:check`
  - `pnpm.cmd check`
  - `pnpm.cmd build`
  - Teste real de `pnpm.cmd dev` verificando `:3000`, `:3001/health/live`, `:8000/health/live`, logs separados em `.logs/{web,api,ai}.log` e encerramento limpo.
  - **T1:** cópia temporária limpa sem `node_modules` nem `.venv`, executando `pnpm.cmd install --frozen-lockfile`, `pnpm.cmd setup:local` e `pnpm.cmd build` com checagem de SHA-256 antes e depois em `pnpm-lock.yaml` e `services/ai/uv.lock`.
  - **T2:** inicialização simultânea de Web (`:3000`), API (`:3001`) e FastAPI (`:8000`), desligamento isolado apenas do FastAPI, verificação de continuidade da página `/` (`200`), `/dev/diagnostico` (`200`) e NestJS `/health/live` (`200`), reinício do FastAPI na porta `:8000` e encerramento completo.
  - **T3:** criação temporária de import proibido `apps/web/src/__t3_temp_forbidden.ts -> ../../api/src/create-app`, falha esperada em `scripts/check-boundaries.mjs` com código `1` e caminho exato do import, remoção do arquivo temporário e revalidação com código `0` (além da cobertura automatizada contínua em `scripts/test-boundaries.mjs`).

- **Evidências e resultados**
  - `pnpm.cmd peers check`: `No peer dependency issues found`.
  - `pnpm.cmd check`: passou integralmente (fronteiras do repo: 28 arquivos limpos; teste isolado de fronteiras OK; Prettier OK; ESLint 5/5 OK; `tsc --noEmit` 5/5 OK; Vitest contracts 4/4, worker 1/1, web 3/3; Jest+Supertest API 1/1; `worker:check` retornou `{"status":"ok","service":"worker","bullmqLoaded":true,"consumesQueues":false,"registeredQueues":["radar.collect","content.index"]}`; Ruff check/format OK; Mypy strict 5 arquivos sem erros; Pytest 1/1 OK).
  - `pnpm.cmd build`: compilou `@orbyze/contracts`, `@orbyze/api`, `@orbyze/worker` e `@orbyze/web` (`/` estática `○`, `/dev/diagnostico` dinâmica `ƒ`, sem chamadas de rede no build) e validou imports Python (`Orbyze AI imports validados com sucesso.`).
  - **T1 (Aprovado):** `pnpm-lock.yaml` SHA-256 idêntico (`5839787742e6081cd13776b6f83196b3741321d3d2adf0dc02b6a9e2fbd42a32`) e `services/ai/uv.lock` SHA-256 idêntico (`2c12cd2b672b2ec521ecf608950f1fd3afa21dbafc075a9d975f26fe5a776527`) após instalação congelada e build completo em diretório temporário.
  - **T2 (Aprovado):** com FastAPI desligado, `GET :3000/` retornou `200` (contendo Orbyze), `GET :3000/dev/diagnostico` retornou `200` (CONECTADO) e `GET :3001/health/live` retornou `200 {"status":"ok","service":"api"}`; ao reiniciar o FastAPI na porta `:8000`, respondeu `200 {"status":"ok","service":"ai"}` sem conflito de porta.
  - **T3 (Aprovado):** violação detectada com `exitCode: 1` indicando `apps/web/src/__t3_temp_forbidden.ts: import proibido "../../api/src/create-app"`; após remoção, `exitCode: 0`.
  - Observação não bloqueante: `starlette.testclient` em Python 3.15 exibiu aviso `StarletteDeprecationWarning` sobre `httpx` vs `httpx2` durante `pytest`, sem impacto nos testes; `ts-jest` emitiu aviso `TS151002` por `isolatedModules: false` no `tsconfig.nestjs.json` (necessário para `emitDecoratorMetadata` no NestJS).

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 01. Todas as verificações do contrato local e dos casos T1, T2 e T3 foram executadas e aprovadas.

- **Próxima ação**
  - Executar `prompts/02_ambiente_local_e_integracao_continua.md`: criar `infra/compose.yaml` (PostgreSQL + pgvector, Redis, capturador local de e-mails), `.env.example` validado com Zod/Pydantic, rotas `/health/ready` e workflow de CI no GitHub Actions.

### Etapa 02 — 2026-12-27

- **Objetivo**
  - Tornar o projeto reproduzível em máquina limpa com Docker Compose (`postgres` + `pgvector`, `redis`, `mailpit`), validação centralizada de configuração por processo (Zod e Pydantic) sem expor valores, contrato completo de `/health/live` e `/health/ready` com comportamento degradado, recuperação e desligamento gracioso do worker, trava de limpeza de testes e workflow de CI no GitHub Actions validado localmente.

- **Alterações e decisões**
  - **Infraestrutura (`infra/compose.yaml` e `infra/postgres/init/01-extensions.sql`):** projeto `orbyze-dev` com rede privada `orbyze_internal`, volumes nomeados `orbyze_pg_data` e `orbyze_redis_data`, portas vinculadas estritamente a `127.0.0.1` (`5432`, `6379`, `1025`, `8025`), imagens `pgvector/pgvector:pg17` (`vector v1.0.0`), `redis:7.4-alpine` (AOF) e `axllent/mailpit:v1.24`, todos com `healthcheck`.
  - **Configuração por processo (`.env.example`, Zod e Pydantic):**
    - `.env.example` contém somente valores fictícios, classificando cada variável como pública/privada e obrigatória/opcional; `AUTH_GOOGLE_ENABLED=false` e `AI_PROVIDER_ENABLED=false` por padrão.
    - `apps/web/src/config/env.ts` (Zod): conhece apenas origem pública e `API_INTERNAL_URL`.
    - `apps/api/src/config/env.ts` (Zod): exige `DATABASE_URL` e `REDIS_URL`, separa `DATABASE_MIGRATION_URL` opcional e cita apenas o nome da variável em falhas.
    - `apps/worker/src/config/env.ts` (Zod): recebe apenas Redis/filas e parâmetros de backoff/shutdown (sem banco).
    - `services/ai/app/config.py` (Pydantic): valida `AI_HOST`, `AI_PORT`, `AI_PROVIDER_ENABLED` e `AI_PROVIDER_API_KEY`; não recebe nem exige credenciais de banco.
  - **API (`/health/live`, `/health/ready`, `/health/read`, `POST /api/v1/jobs`):**
    - `apps/api/src/health/dependencies.service.ts` mantém um único `pg.Pool` e uma conexão `ioredis` compartilhada (nunca abre conexão por acesso), executando sondagens de banco e fila em paralelo com prazo limitado a até `2000 ms`.
    - Retorna `200 {"status":"ok","database":"up","queue":"up"}`, `200 {"status":"degraded","database":"up","queue":"down"}` (preservando leitura em `/health/read` e recusando `POST /api/v1/jobs` com `503 {"code":"QUEUE_UNAVAILABLE","retryable":true}`) e `503 {"status":"unavailable","database":"down"}`.
  - **Worker (`apps/worker/src/index.ts`, `apps/worker/src/run.ts`):** aguarda Redis na inicialização com backoff exponencial (`waitForRedisWithBackoff`) e, em `SIGTERM`/`SIGINT`, pausa novas reservas (`worker.pause(true)`), aguarda jobs em curso até `WORKER_SHUTDOWN_TIMEOUT_MS` e fecha conexões.
  - **Scripts e CI (`.github/workflows/ci.yml`, `scripts/infra.mjs`, `scripts/env-doctor.mjs`, `scripts/db-check-pgvector.mjs`, `scripts/test-cleanup.mjs`, `scripts/test-cleanup-guard.mjs`, `scripts/ci-local.mjs`):**
    - CI roda em `pull_request` e `push` (`main`) com `permissions: { contents: read }`, serviços descartáveis `postgres` e `redis`, banco efêmero `orbyze_test_ci_<run_id>`, namespace `orbyze:test:ci_<run_id>`, cache por `pnpm-lock.yaml` e `services/ai/uv.lock`, validação de `pgvector` e execução dos mesmos scripts da raiz (`setup:local`, `db:check-pgvector`, `env:doctor`, `check`, `build`).
    - `scripts/test-cleanup.mjs` rejeita bancos sem sufixo `_test`, prefixos fora de `orbyze:test:*`, hosts não locais e `NODE_ENV=production`.
  - **Documentação:** criado `docs/ambiente-local.md` e atualizado `README.md` com comandos exatos, portas, variáveis e guia de diagnóstico/recuperação.

- **Comandos realmente executados**
  - `pnpm.cmd install` e `pnpm.cmd peers check` (adicionados `pg 8.23.1`, `@types/pg 8.23.1`, `ioredis 6.2.0`, `zod 4.6.7`, `bullmq 6.9.3` na API)
  - `pnpm.cmd check` e `pnpm.cmd build`
  - `docker compose -f infra/compose.yaml config --quiet`
  - `pnpm.cmd infra:up`, `pnpm.cmd infra:status`, `pnpm.cmd env:doctor -- --require-mailpit`, `pnpm.cmd db:check-pgvector`
  - `pnpm.cmd ci:local` (equivalente local completo do GitHub Actions com banco e prefixo Redis efêmeros)
  - **T1:** execução real de `node apps/api/dist/main.js` sem `DATABASE_URL` (com `ORBYZE_LOAD_ENV_FILE=false` e segredo fictício em `REDIS_URL`) enquanto FastAPI permanecia ativo em `:8000`.
  - **T2:** gravação de marcador em `orbyze_dev` seguida de execução paralela em dois bancos efêmeros (`orbyze_test_t2_a` e `orbyze_test_t2_b`) e limpeza segura via `scripts/test-cleanup.mjs`.
  - **T3 e injeção de falhas reais:** `pnpm.cmd infra:down` + `pnpm.cmd infra:up` (medição de prontidão e conferência de persistência), parada isolada de `redis`, restauração de `redis`, parada isolada de `postgres`, restauração de `postgres`, e `pnpm.cmd infra:down` final.

- **Evidências e resultados**
  - `pnpm.cmd peers check`: `No peer dependency issues found`.
  - `pnpm.cmd check`: 100% aprovado (fronteiras 34 arquivos + teste isolado OK; trava de limpeza `_test` OK; Prettier OK; ESLint 5/5; `tsc --noEmit` 5/5; `@orbyze/contracts` 4/4, `@orbyze/web` 3/3, `@orbyze/worker` 3/3, `@orbyze/api` 8/8 incluindo paralelismo de sondagens em `148 ms`; `worker:check` OK; Ruff/Mypy/Pytest 4/4 OK).
  - `pnpm.cmd build`: 4/4 pacotes compilados + imports Python validados.
  - `pnpm.cmd env:doctor -- --require-mailpit`: `postgres (pgvector v1.0.0) UP`, `redis (PONG) UP`, `mailpit (HTTP 200) UP`, sem imprimir nenhum valor de variável.
  - `pnpm.cmd db:check-pgvector`: `OK — extensão "vector" disponível e ativa (v1.0.0)`.
  - `pnpm.cmd ci:local`: banco efêmero `orbyze_test_ci_1798390961476` criado, validado integralmente (`setup:local`, `db:check-pgvector`, `env:doctor`, `check`, `build`) e removido com segurança.
  - **T1 (Aprovado):** API encerrou com `exitCode: 1` e mensagem citando apenas `DATABASE_URL` (sem vazar `segredo-t1`), enquanto FastAPI continuou respondendo `200 {"status":"ok","service":"ai","providerEnabled":false}`.
  - **T2 (Aprovado):** marcador `marker-dev-1798390968523` permaneceu intacto em `orbyze_dev`; os dois bancos efêmeros em paralelo leram exclusivamente seus próprios registros (`only-in-A` e `only-in-B`).
  - **T3 e falhas isoladas reais (Aprovados):**
    - Tempo até prontidão após `infra:down` + `infra:up` (sem excluir volumes): **`6270 ms`**, com `marker-dev-1798390968523` preservado.
    - Com `redis` parado: `/health/live` -> `200`, `/health/ready` -> `200 {"status":"degraded","database":"up","queue":"down"}`, `/health/read` -> `200` (leitura preservada), `POST /api/v1/jobs` -> `503 {"code":"QUEUE_UNAVAILABLE","retryable":true}`.
    - Após restaurar `redis`: retorno automático ao estado `200 {"status":"ok","database":"up","queue":"up"}` em **`410 ms`** e `POST /api/v1/jobs` -> `202`.
    - Com `postgres` parado: `/health/live` -> `200`, `/health/ready` -> `503 {"status":"unavailable","database":"down"}`, `/health/read` -> `503`.
    - Após restaurar `postgres`: retorno automático ao estado `200 {"status":"ok","database":"up","queue":"up"}` em **`441 ms`**.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 02. Nota operacional: neste ambiente Windows sem sessão persistente do daemon Docker Desktop fora de `docker desktop start`, o desenvolvedor deve garantir o Docker Desktop iniciado antes de rodar `pnpm.cmd infra:up`.

- **Próxima ação**
  - Executar `prompts/03_modulos_e_contrato_da_api.md`: organizar o NestJS em módulos com Clean Architecture, implementar `GET /api/v1/articles` com cursor estável, padronizar erros/logs sanitizados, exportar OpenAPI e gerar o cliente TypeScript em `packages/contracts`.

### Etapa 03 — 2026-12-27

- **Objetivo**
  - Estruturar o NestJS como monólito modular com Clean Architecture em seis módulos (`identity`, `editorial`, `learning`, `catalog`, `community`, `metrics`), entregar `GET /api/v1/articles` com paginação por cursor opaco estável, padronizar erros e logs estruturados sanitizados com `requestId`, exportar OpenAPI sem iniciar banco/Redis, gerar o cliente TypeScript em `packages/contracts` com checagem de divergência no CI e consumi-lo em `/dev/artigos` no Next.js sem duplicar interfaces.

- **Alterações e decisões**
  - **Monólito modular com Clean Architecture (`apps/api/src/modules/`):** criados os 6 módulos (`identity`, `editorial`, `learning`, `catalog`, `community`, `metrics`), cada um separado em `domain/`, `application/`, `infrastructure/` e `presentation/`. Entidades e casos de uso permanecem livres de NestJS e Prisma, regra reforçada automaticamente em `scripts/check-boundaries.mjs`.
  - **Módulo `editorial` e `GET /api/v1/articles`:**
    - `ListPublishedArticles` (`editorial/application`) consome a interface `ArticleReader` substituível via DI (`InMemoryArticleReader` em `editorial/infrastructure`), aplica visibilidade estrita de revisões publicadas, ordenação decrescente pela tupla `(publishedAt DESC, id DESC)`, limite padrão `12` e máximo `50`, busca `limit + 1` itens e gera `nextCursor` opaco versionado (`{ v: 1, topic, publishedAt, id }`) rejeitando cursores inválidos ou com tema alterado (`INVALID_CURSOR`).
    - Projeção explícita garante que entidades de domínio ou campos internos nunca atravessam o limite HTTP; todas as datas são serializadas em UTC ISO-8601 e campos nulos (`summary`, `topic`, `readingMinutes`, `nextCursor`) são documentados explicitamente no OpenAPI.
  - **Erros padronizados e logs estruturados sanitizados (`apps/api/src/common/`):** `RequestContextMiddleware`, `ApiExceptionFilter` e `log-sanitizer.ts` garantem respostas `{ code, message, requestId, details? }`, correlação de `x-request-id` entre resposta e log JSON com duração (`durationMs`), e remoção de cookies, credenciais, textos de usuários e respostas de exercícios.
  - **Contrato OpenAPI e cliente gerado (`packages/contracts`):**
    - Adicionados `@nestjs/swagger@12.2.0` e `openapi-typescript@7.13.0` (`@scarf/scarf` bloqueado em `allowBuilds` no `pnpm-workspace.yaml`).
    - **Comando oficial de regeneração:** `pnpm contracts:generate` (ou `pnpm.cmd contracts:generate` no PowerShell), que executa `apps/api/src/openapi/export-openapi.ts` (sem banco/Redis) -> `packages/contracts/openapi.json` e `openapi-typescript` -> `packages/contracts/src/generated/api-schema.ts`.
    - **Verificação de divergência no CI:** `pnpm contracts:check` (`scripts/check-contracts-drift.mjs`) regenera em diretório temporário usando o mesmo `.prettierrc.json` e falha com código `1` se houver drift. Integrado em `scripts/run-check.mjs` (`pnpm check`, `pnpm ci:local` e `.github/workflows/ci.yml`).
    - Cliente público `createOrbyzePublicClient` em `packages/contracts/src/public.ts` aceita `baseUrl`, `signal` (`AbortSignal`) e `headers` por requisição, tratando respostas de erro sem corpo JSON sem falhar no parse.
  - **Consumo no Next.js (`apps/web`):** criada a rota de desenvolvimento `/dev/artigos` (`apps/web/src/app/dev/artigos/page.tsx`) consumindo `GET /api/v1/articles` exclusivamente via `@orbyze/contracts` sem duplicar interfaces no React.
  - **Guia de módulos sem dependência circular:** documentado em `docs/adr/002-modulos-e-contratos.md` (exportar apenas a porta/caso de uso mínimo, nunca importar `infrastructure`/`presentation` de outro módulo, manter grafo acíclico e usar eventos duráveis para reações cruzadas em vez de `forwardRef`).

- **Comandos realmente executados**
  - `pnpm.cmd install` e `pnpm.cmd peers check`
  - `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`
  - `pnpm.cmd format`, `pnpm.cmd check` e `pnpm.cmd build`
  - **T1 e T2:** executados em testes unitários sem NestJS (`apps/api/test/list-published-articles.spec.ts`) e em testes HTTP com Jest + Supertest + cliente TypeScript real (`apps/api/test/articles.e2e-spec.ts`).
  - **T3:** execução isolada de `scripts/check-contracts-drift.mjs --openapi-override <esquema-mutado>` com novo campo obrigatório `editorialTag` em `PublishedArticleItemDto` (falha esperada com código `1`), regeneração contra o esquema de teste e nova checagem (sucesso `{"ok":true,"mismatches":[]}`), seguida de `scripts/check-contracts-drift.mjs` no repositório real (`exitCode: 0`).
  - **Travessia real Next.js -> API:** inicialização de `apps/api/dist/main.js` (`:3001`) e `next dev` (`:3000`), verificando `GET /api/v1/articles?limit=1&topic=trabalho` (`200`) e `GET /dev/artigos?limit=1&topic=trabalho` (`200`, título exibido, rascunho oculto).

- **Evidências e resultados**
  - `pnpm.cmd peers check`: `No peer dependency issues found`.
  - `pnpm.cmd check`: 100% aprovado (fronteiras Clean Architecture em 79 arquivos OK; `contracts:check` sincronizado; Prettier OK; ESLint 5/5; `tsc --noEmit` 5/5; `@orbyze/api` 3 suites / 18 testes aprovados; `@orbyze/contracts` 6/6 incluindo erro HTTP 502 sem corpo JSON e cancelamento por `AbortSignal`; `@orbyze/worker` 3/3; `@orbyze/web` 3/3; Python Ruff/Mypy/Pytest 4/4).
  - `pnpm.cmd build`: 4/4 pacotes compilados (`/` estática `○`, `/dev/artigos` dinâmica `ƒ`, `/dev/diagnostico` dinâmica `ƒ`) e imports Python validados.
  - **T1 (Aprovado):** `art_...0003` e `art_...0002` (mesma data `2026-01-10T12:00:00.000Z`) e `art_...0001` paginados com `limit=1` na ordem exata `a3 -> a2 -> a1`, sem repetição e com `nextCursor: null` na última página; rascunho `DRAFT` oculto.
  - **T2 (Aprovado):** inserção de `art_...0004` (`2026-01-11T12:00:00.000Z`) após ler a primeira página não repetiu `a3` ao seguir pelo cursor (`a2` retornado) e apareceu em primeiro ao reiniciar sem cursor.
  - **T3 (Aprovado):** `contracts:check` falhou com `exitCode: 1` ao adicionar campo obrigatório sem atualizar o cliente; após regenerar o cliente, passou com `{"ok":true,"mismatches":[]}`.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 03.

- **Próxima ação**
  - Executar `prompts/04_dados_migracoes_e_conteudo_inicial.md`: modelar o esquema relacional em `docs/dados.md` e Prisma, criar migrações incrementais com `pgvector`, substituir o `InMemoryArticleReader` pela leitura real no PostgreSQL e criar a carga de demonstração idempotente.

### Etapa 04 — 2026-12-27

- **Objetivo**
  - Substituir a leitura provisória em memória por PostgreSQL com Prisma (`6.19.3`), modelando toda a jornada da Orbyze em `docs/dados.md` com revisões editoriais imutáveis, preservação do histórico de aprendizagem sem exclusão em cascata, extensão vetorial `pgvector` sem fixar modelo de IA, carga de demonstração transacional repetível e integração real da listagem do Radar (`GET /api/v1/articles`) ao banco.

- **Alterações e decisões**
  - **Modelagem e documentação (`docs/dados.md`):**
    - Diagrama de relacionamentos Mermaid (`erDiagram`), tabela completa de restrições com o teste que cobre cada uma, protocolo Expand-and-Contract de reversão segura da aplicação sem apagar dados, roteiro de ampliação do esquema para as Etapas 05–18 e consulta SQL de verificação de integridade pós-carga.
  - **Prisma e migrações incrementais (`apps/api/prisma/`):**
    - Instalados `prisma@6.19.3` e `@prisma/client@6.19.3` (com `allowBuilds` explícito em `pnpm-workspace.yaml` e zero problemas de `peerDependencies`).
    - `202612270001_init_pgvector_and_identity`: ativa `CREATE EXTENSION IF NOT EXISTS vector`, reserva tabelas compatíveis com Better Auth (`users`, `sessions`, `accounts`, `verifications`), cria `actors` com `CHECK` de origem única (`actors_single_origin_check`) e `visitor_imports` com `UNIQUE(source_actor_id)` e `CHECK(source_actor_id <> target_actor_id)`.
    - `202612270002_core_content_revisions_and_domain`: cria `topics`, `contents`, `content_revisions`, detalhes por tipo (`article_revisions`, `concept_revisions`, `concept_edges`, `guide_revisions`, `lessons`, `exercise_revisions`, `exercise_answer_keys`, `guide_exercises`, `tool_revisions`), `content_embeddings` (`vector` sem dimensão fixa), `attempts`, `favorites`, `user_progress`, `comments` e `reports`.
    - Restrições garantidas no PostgreSQL via SQL versionado: FKs compostas `(id, published_revision_id) -> content_revisions(content_id, id)`, `(id, draft_revision_id) -> content_revisions(content_id, id)` e `(exercise_content_id, exercise_revision_id) -> content_revisions(content_id, id)`; `CHECK(from_id <> to_id)` em `concept_edges`; `CHECK(position > 0)` em `guide_exercises` e `lessons`; índices compostos `DESC` em `(kind, status, published_at DESC, id DESC)` e por tema; política `ON DELETE RESTRICT` em todo o histórico de aprendizagem (zero `ON DELETE CASCADE` em tentativas, progresso, favoritos e revisões).
    - Gabaritos privados isolados em `exercise_answer_keys` e excluídos de `PUBLIC_EXERCISE_REVISION_SELECT`, evitando vazamento mesmo em serializações aninhadas.
  - **Conexão real do Radar ao PostgreSQL e promoção transacional:**
    - `apps/api/src/database/prisma.service.ts` e `database.module.ts` (conexão lazy + `$disconnect()` em shutdown).
    - `apps/api/src/modules/editorial/infrastructure/prisma-article.reader.ts` assumiu como leitor padrão de `EditorialModule` (`GET /api/v1/articles`), mantendo `InMemoryArticleReader` substituível por DI em testes unitários e na exportação OpenAPI sem banco.
    - `apps/api/src/modules/editorial/infrastructure/content-revision.service.ts` implementa `promoteContentRevision` em transação única (`$transaction`).
  - **Manifesto de dados e seed repetível (`apps/api/prisma/seed-manifest.ts` e `seed.ts`):**
    - Chaves legíveis `estudos`, `trabalho` e `desenvolvimento` usadas em todas as referências (3 artigos públicos + 1 rascunho extra, 6 conceitos conectados com 7 arestas, 3 guias com 1 exemplo resolvido + 2 exercícios cada = 6 exercícios, 4 ferramentas).
    - Todos os exemplos identificados como fictícios (`origin = DEMO_SEED`, `isFictional = true`).
    - Bloqueado em produção (`SeedEnvironmentError`), nunca executado na inicialização do servidor, executado em uma única transação e aborta sem alterações (`SeedSlugConflictError`) quando há conflito de slug com artigo real (`origin = EDITORIAL`).
  - **Scripts e CI:**
    - Criados `scripts/db-prisma.mjs` e `apps/api/jest.db.config.cjs`, e adicionados os comandos raiz `pnpm db:generate`, `pnpm db:migrate:deploy`, `pnpm db:seed`, `pnpm db:verify` e `pnpm test:db`.
    - Atualizados `.github/workflows/ci.yml`, `scripts/ci-local.mjs` e `scripts/run-build.mjs` para gerar o Prisma Client, aplicar migrações em banco vazio efêmero e executar `pnpm test:db`.

- **Comandos realmente executados**
  - `pnpm.cmd install` e `pnpm.cmd peers check`
  - `docker desktop start; pnpm.cmd infra:up`
  - `pnpm.cmd db:migrate:deploy` (em `orbyze_dev` e no banco efêmero vazio de `ci:local`)
  - `pnpm.cmd db:seed` (executado duas vezes consecutivas)
  - `pnpm.cmd db:verify`
  - `pnpm.cmd ci:local` (incluindo `setup:local`, `db:check-pgvector`, `db:generate`, `db:migrate:deploy`, `env:doctor`, `check`, `test:db` e `build`)
  - `pnpm.cmd infra:down`

- **Evidências e resultados**
  - `pnpm.cmd peers check`: `No peer dependency issues found`.
  - Migrações em banco vazio: `202612270001_init_pgvector_and_identity` e `202612270002_core_content_revisions_and_domain` aplicadas sem erros.
  - Seed duplo + `pnpm.cmd db:verify`: `demo_published_articles=3`, `demo_draft_articles=1`, `demo_concepts=6`, `demo_guides=3`, `demo_exercises=6`, `demo_tools=4`, `worked_examples=3`, `guide_exercise_links=6`, `concept_edges=7`, e **0** em todas as colunas de anomalias/órfãos (`orphan_published_revisions`, `orphan_draft_revisions`, `self_loop_edges`, `invalid_guide_exercise_positions`, `exercises_missing_answer_key`, `orphan_attempts`).
  - `pnpm.cmd test:db` (`apps/api/test/data-integrity.db-spec.ts` — 5/5 aprovados contra PostgreSQL real):
    - **T1 (Aprovado):** seed duplo idempotente com contagens exatas; usuário de teste via `GET /api/v1/articles` (Supertest + `@orbyze/contracts` sobre `PrismaArticleReader` real) visualiza apenas os 3 artigos publicados, ordenados por `(publishedAt DESC, id DESC)` com cursor e filtro por tema, mantendo o rascunho oculto.
    - **T2 (Aprovado):** tentativa na revisão 1 de `trabalho:1` preservou resposta, explicação e vínculo à revisão 1 após promoção transacional da revisão 2 com novas opções; `ON DELETE RESTRICT` bloqueou remoção de revisão/ator; `PUBLIC_EXERCISE_REVISION_SELECT` não expôs `answerKey`/`correctOptionId`.
    - **T3 (Aprovado):** `UPDATE` forçando conteúdo A -> revisão exclusiva de B foi rejeitado por `contents_published_revision_belongs_fkey` e `contents_draft_revision_belongs_fkey` sem publicação parcial; posição duplicada e `position = 0` em `guide_exercises` foram rejeitadas mantendo exatamente 2 vínculos na trilha.
    - Demais restrições comprovadas em banco real: `Content UNIQUE(kind, slug)`, `ContentRevision UNIQUE(contentId, number)`, `ConceptEdge CHECK(fromId <> toId)` + `UNIQUE`, `Actor CHECK` de origem única, `VisitorImport UNIQUE(sourceActorId)` + `CHECK` preservando histórico original, `Attempt UNIQUE(actorId, idempotencyKey)` + FK composta, `Favorite UNIQUE(userId, guideId)`, `content_embeddings` aceitando vetores `3D` e `5D` sem fixar modelo, bloqueio do seed em `NODE_ENV=production` e aborto sem alterações em conflito de slug com artigo real.
  - `pnpm.cmd ci:local`: `OK — pipeline local concluído com sucesso` (banco efêmero `orbyze_test_ci_1798392420713` limpo com segurança ao final).

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 04.

- **Próxima ação**
  - Executar `prompts/05_contas_sessoes_e_permissoes.md`: integrar Better Auth sobre as tabelas reservadas (`users`, `sessions`, `accounts`, `verifications`), fluxos de conta/sessão/papéis e importação confirmada de progresso visitante via `actors` e `visitor_imports`.

### Etapa 05 — 2026-12-27

- **Objetivo**
  - Integrar Better Auth ao NestJS e ao Prisma com migração incremental, entregar cadastro, entrada, confirmação de e-mail de uso único, recuperação/redefinição de senha com revogação de sessões e saída com revogação, centralizar resolução de sessão e autorização por papel no servidor (negação por padrão, auditoria e proteção transacional ao último administrador), manter leitura e prática disponíveis a visitantes sem apagar identidade visitante e entregar formulários acessíveis em português com comando seguro para criar o primeiro administrador.

- **Alterações e decisões**
  - **Migração incremental Prisma (`202612270003_identity_roles_and_audit_logs`):**
    - Criadas as tabelas `user_roles` (papéis combináveis explícitos `MEMBER`, `EDITOR`, `MODERATOR`, `ADMIN` retroalimentados a partir de `users.role`, mantendo compatibilidade Expand-and-Contract) e `audit_logs` (trilha imutável registrando `actorUserId`, `actorLabel`, `targetUserId`, `action`, `previousRoles`, `newRoles`, `requestId` e `metadataJson`, sem jamais registrar tokens ou senhas).
  - **Integração Better Auth (`better-auth@1.7.32`, `nodemailer@11.4.1`, `express@5.3.0`):**
    - Manipulador oficial montado em `/api/auth` (`apps/api/src/create-app.ts` antes do body-parser JSON do Express) e recursos da Orbyze mantidos em `/api/v1` — sem segunda emissão de tokens.
    - Configurados `emailAndPassword` (`revokeSessionsOnPasswordReset: true`, `resetPasswordTokenExpiresIn`), `emailVerification` (`sendOnSignUp: true`, hook `afterEmailVerification` + `hooks.before` garantindo uso único estrito do link de confirmação na tabela `verifications` e intervalo configurável `AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS`), rate limit por rota (`AUTH_RATE_LIMIT_*`), cookies `HttpOnly`, `SameSite=Lax`, `Secure` em produção (`cookiePrefix: 'orbyze'`), CORS restrito a `AUTH_TRUSTED_ORIGINS` e Google OAuth desativado/oculto por padrão (`AUTH_GOOGLE_ENABLED=false`).
    - Envios em desenvolvimento integrados ao Mailpit via SMTP (`SmtpMailSender` em `127.0.0.1:1025`).
    - Cadastro público remove qualquer `role`/`roles`/`emailVerified` do corpo e atribui apenas `['member']` + `Actor(kind: ACCOUNT)` via `databaseHooks.user.create.after`, preservando qualquer cookie visitante (`orbyze_visitor_id`) intacto até a Etapa 12.
  - **Política central, guards, CSRF e matriz mínima de acesso:**
    - Política pura em `apps/api/src/modules/identity/domain/authorization-policy.ts` (negação por padrão, papéis explícitos combinados, exigência de `emailVerified` para comentar e para funções administrativas/editoriais/moderação).
    - `AuthorizationGuard` e `CsrfOriginGuard` em `apps/api/src/common/auth/` consomem `BetterAuthService` (`AUTH_SESSION_RESOLVER_TOKEN`), que resolve o `userId` pelo Better Auth e sempre lê papéis e `emailVerified` atuais no PostgreSQL (revogação imediata na mesma sessão).
    - Endpoints entregues e exportados no OpenAPI (`packages/contracts/openapi.json` + `@orbyze/contracts`):
      - `GET /api/v1/me` (sessão ativa -> `id`, `displayName`, `roles`, `emailVerified`, `emailMasked`)
      - `PATCH /api/v1/me` (`member` -> altera apenas `displayName`, ignorando `roles`/`role`)
      - `POST /api/v1/admin/articles` (`editor` + e-mail confirmado -> cria rascunho real no PostgreSQL)
      - `GET /api/v1/admin/reports` (`moderator` + e-mail confirmado -> consulta denúncias)
      - `PUT /api/v1/admin/users/{id}/roles` (`admin` + e-mail confirmado -> substitui papéis com `SELECT ... FOR UPDATE` impedindo remoção do último administrador `409 LAST_ADMIN_REQUIRED` e gravando `AuditLog`)
      - `GET /api/v1/auth/config` (público -> informa `googleEnabled` e `verificationResendCooldownSeconds`)
  - **Comando administrativo seguro sem senha padrão:**
    - `pnpm admin:bootstrap -- --email <email> --name "<Nome>"` (`scripts/admin-bootstrap.mjs` -> `apps/api/src/modules/identity/cli/create-first-admin.ts`): lê senha (`>= 10` caracteres) apenas via prompt oculto, `--password-stdin` ou `ORBYZE_BOOTSTRAP_ADMIN_PASSWORD`, usa hash nativo do Better Auth, marca `emailVerified=true`, atribui `['member', 'admin']`, bloqueia sobrescrita acidental quando já existe admin e grava `AuditLog` (`BOOTSTRAP_FIRST_ADMIN`).
  - **Telas acessíveis em português e isolamento de sessão no Next.js (`apps/web`):**
    - Proxy per-request sem estado global em `apps/web/src/lib/proxy-to-api.ts` (`/api/auth/[...all]` e `/api/v1/[...path]`) e leitor SSR per-request `apps/web/src/lib/server-session.ts` encaminhando apenas `cookie` e `x-request-id` da requisição atual.
    - Telas entregues na identidade visual preto/branco orbital da Orbyze: `/entrar`, `/cadastro` (destino mascarado + reenvio com cooldown + leitura livre durante espera), `/conta/verificar-email` (uso único + tela de link inválido/já utilizado), `/recuperar-senha` (mensagem idêntica para conhecidos e desconhecidos), `/redefinir-senha` e `/conta` (edição de `displayName`, preservação de rascunho local permitido em `sessionStorage` se a sessão expirar e botão de saída).
  - **Provedores efetivamente validados:**
    - `emailAndPassword` (cadastro, verificação de e-mail via Mailpit, login, recuperação/redefinição de senha e logout): **validado** em Jest+Supertest contra PostgreSQL real e em Playwright Chromium contra Web+API+PostgreSQL+Mailpit reais.
    - `google` OAuth: **não ativado / oculto por padrão** (`AUTH_GOOGLE_ENABLED=false`), validado quanto à ocultação na API (`googleEnabled: false`) e na interface `/entrar` (nenhum botão Google exibido).
  - **Exemplo de registro de auditoria (dados fictícios, sem tokens):**
    ```json
    {
      "id": "aud_01f9a2c4b8e14d3f90b2a1c4d5e6f708",
      "actorUserId": "usr_admin_demo_01",
      "actorLabel": "user",
      "targetUserId": "usr_editor_demo_02",
      "action": "USER_ROLES_REPLACED",
      "previousRoles": ["member"],
      "newRoles": ["member", "editor"],
      "requestId": "req-7c2b9e41-2d10-4b88-90aa-1f2e3d4c5b6a",
      "createdAt": "2026-12-27T17:45:00.000Z"
    }
    ```

- **Comandos realmente executados**
  - `pnpm.cmd --filter @orbyze/api add better-auth@1.7.32 nodemailer@11.4.1 express@5.3.0` e `-D @types/nodemailer@8.0.2 @types/express@5.0.6`
  - `pnpm.cmd add -D -w playwright@1.66.1` e `pnpm.cmd exec playwright install chromium`
  - `pnpm.cmd peers check`
  - `pnpm.cmd db:generate`, `pnpm.cmd db:migrate:deploy`, `pnpm.cmd db:seed`, `pnpm.cmd db:verify`
  - `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`
  - `pnpm.cmd --filter @orbyze/api run test` (inclui `test/authorization-policy.spec.ts`)
  - `node scripts/test-db-ephemeral.mjs` (executa `test/auth-and-permissions.db-spec.ts` e `test/data-integrity.db-spec.ts` em banco efêmero `_test`)
  - `pnpm.cmd build`
  - `pnpm.cmd test:e2e:auth` (`scripts/e2e-auth-playwright.mjs` com Chromium real contra Next.js + NestJS + PostgreSQL efêmero + Mailpit real)
  - `pnpm.cmd ci:local`

- **Evidências e resultados**
  - `pnpm.cmd peers check`: `No peer dependency issues found`.
  - `pnpm.cmd contracts:check`: `OK — contrato OpenAPI e cliente TypeScript estão sincronizados.` (exportação sem banco/Redis).
  - Testes unitários de política e guards (`apps/api/test/authorization-policy.spec.ts` + suíte API): **4/4 suítes, 27/27 testes aprovados** (negação por padrão, matriz de papéis combinados, `EMAIL_NOT_VERIFIED`, `AuthorizationGuard`, `CsrfOriginGuard`, `sanitizeReturnUrl` contra open redirects, `maskEmail` e `validateDisplayName`).
  - Testes de integração em PostgreSQL real + Better Auth (`test/auth-and-permissions.db-spec.ts` + `test/data-integrity.db-spec.ts`): **2/2 suítes, 10/10 testes aprovados**, comprovando:
    - Cadastro público bloqueando autoelevação (`roles: ['member']`, `emailVerified: false`), cookie `HttpOnly` + `SameSite=Lax`, preservação do cookie visitante, confirmação de uso único (`200` na 1ª abertura, `400 TOKEN_ALREADY_USED` na 2ª sem criar conta nova), cooldown de reenvio (`429`) e logout com sessão revogada (`401`).
    - Recuperação de senha retornando resposta idêntica para e-mails conhecidos e desconhecidos, rejeição de token expirado (`400`), uso único do token de redefinição e revogação imediata de todas as sessões anteriores (`401`).
    - Rate limit bloqueando após o limite configurado (`429`) e `CsrfOriginGuard` rejeitando escrita com `Origin: https://malicioso.example` (`403`).
    - Matriz completa (`401` sem sessão, `403` papel ausente ou `EMAIL_NOT_VERIFIED`, `400` entrada inválida, `200`/`201` autorizado), revogação imediata de `editor` na **mesma sessão ativa** (**T3**), bloqueio de autoelevação via `PATCH /api/v1/me`, proteção transacional contra remoção do último administrador (`409 LAST_ADMIN_REQUIRED`), auditoria sem tokens e `bootstrapFirstAdmin` sem senha padrão.
  - Playwright E2E real com Mailpit (`pnpm.cmd test:e2e:auth`): **aprovado (`exitCode: 0`)** — `{"T1_mailpit_single_use_verification":"passed","T1_visitor_cookie_preserved":"passed","T1_google_hidden_when_disabled":"passed","T2_two_playwright_contexts_isolation":"passed","T3_browser_privilege_escalation_blocked":"passed"}`.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 05. O provedor Google OAuth permanece desativado e oculto por padrão até que credenciais reais sejam autorizadas e configuradas.

- **Próxima ação**
  - Seguir para `prompts/07_painel_editorial_e_publicacao.md` (com as Etapas 01–06 já concluídas e validadas).

### Etapa 06 — 2026-12-27

- **Objetivo**
  - Implementar a estrutura de navegação responsiva, a identidade visual editorial em português (tokens Tailwind + componentes acessíveis shadcn/ui + marca tipográfica e símbolo orbital SVG), renderização SSR de conteúdo público com TanStack Query isolado por árvore e catálogo local de estados (`/dev/componentes`) — executada em paralelo à Etapa 05 sem colisão de arquivos.

- **Alterações e decisões**
  - **Tokens visuais e acessibilidade (`apps/web/src/app/globals.css`, `docs/componentes.md`):**
    - Paleta orbital em alto contraste (`#000000`, `#242424`, `#595959`, `#F2F2F2`, `#FFFFFF`, `#D9D9D9`), tipografia `Liberation Sans` + `Source Code Pro`, medida editorial `.orbyze-prose` limitada a `~70ch`, escala de espaçamento `4/8/12/16/24/32/48 px`, grade de 12 colunas `>= 1024 px`, largura útil máxima `1200 px`, margem mínima `16 px` no celular, foco visível nos temas claro e escuro e respeito integral a `prefers-reduced-motion: reduce`.
  - **Primitivos shadcn/ui (`apps/web/src/components/ui/`):** `Button`, `Input`, `Card`, `Badge`, `ProgressBar`, `Alert`, `Dialog` (`@radix-ui/react-dialog` modal/drawer com aprisionamento de foco, fechamento via `Escape` e restauração automática de foco) e `Skeleton`.
  - **Componentes Orbyze (`apps/web/src/components/orbyze/`):** `BrandMark`/`OrbitalSymbol`/`OrbitalAccentLines`, `AreaIcon` (grade 24 px, traço 1,7 px), `AppShell`, `SectionNav` (`SectionNavDesktop` com agrupamento "Explorar" antes de quebrar linha + `SectionNavMobileDrawer` agrupado por Descoberta/Aprendizagem/Participação sem barra fixa inferior), `ArticleCard` (link nativo único sem botões aninhados), `ProgressSummary`, `AsyncState` (`loading` com conexão lenta, `empty`, `error` recuperável, `sessionExpired`, `success`), `SearchTrigger` (diálogo com retorno de foco), `QueryProvider` (`QueryClient` isolado por instância, sem cache compartilhado entre contas) e `RecoverySimulator` (simulador T3 com TanStack Query).
  - **Páginas App Router (`apps/web/src/app/`):**
    - `layout.tsx` (com `QueryProvider`), `page.tsx` (SSR conectando `getServerCurrentProfile()` da Etapa 05 e `fetchPublishedArticles()` via `@orbyze/contracts`, filtros por parâmetros de URL `?topic=` e `?q=`), `not-found.tsx`, `error.tsx`, `loading.tsx`.
    - Rota exclusiva de desenvolvimento `/dev/componentes` (`notFound()` em produção) reunindo todos os estados exigidos (título de 120 caracteres, lista vazia, erro de rede, sessão vencida, conexão lenta, progresso `0 de 2`, `1 de 2` e `2 de 2`, temas claro/escuro e simulador T3).
  - **Rotas ainda ocultas no ambiente público (visíveis apenas em `/dev/componentes`):**
    - `/radar` → **Etapa 08**
    - `/atlas` → **Etapa 09**
    - `/academy` → **Etapa 10**
    - `/labs` → **Etapa 11**
    - `/meu-espaco` → **Etapa 12**
    - `/tools` → **Etapa 13**
    - `/hub` → **Etapa 14**
    - `/insights` → **Etapa 18**
    - Destino público ativo na Etapa 06: `/` (**Início**), além das rotas de conta da Etapa 05 (`/entrar`, `/conta`).

- **Comandos realmente executados**
  - `pnpm.cmd --filter @orbyze/web add @tanstack/react-query clsx tailwind-merge class-variance-authority @radix-ui/react-dialog @radix-ui/react-slot`
  - `pnpm.cmd --filter @orbyze/web add -D @testing-library/react @testing-library/dom @testing-library/user-event jsdom @playwright/test`
  - `pnpm.cmd --filter @orbyze/web exec playwright install chromium`
  - `node scripts/check-boundaries.mjs`
  - `pnpm.cmd --filter @orbyze/web lint`, `typecheck`, `test`, `build` e `test:e2e`

- **Evidências e resultados**
  - `scripts/check-boundaries.mjs`: `OK — 159 arquivo(s) verificado(s), nenhuma importação proibida.`
  - `@orbyze/web lint` e `typecheck`: aprovados sem erros.
  - `@orbyze/web test` (Vitest + Testing Library): **3 arquivos, 14/14 testes aprovados** (incluindo `ui-components.test.tsx`: filtro de rotas públicas, agrupamento "Explorar" + `Escape`, menu mobile agrupado + restauração de foco, `ArticleCard` sem botões aninhados, `ProgressSummary` 0/2, 1/2, 2/2, `SearchTrigger` + restauração de foco, `AsyncState` e simulador T3).
  - `@orbyze/web build`: compilação Next.js 16.5.3 concluída com sucesso sem chamadas de rede no build.
  - `@orbyze/web test:e2e` (Playwright Chromium — **4/4 aprovados** em `12,9 s`):
    - **T1 (Aprovado):** em `360 px` com título de 120 caracteres, `scrollWidth <= clientWidth`, botão do menu `>= 44×44 px`, capturas salvas em `docs/capturas/etapa-06/t1-360px-antes-menu.png` e `t1-360px-depois-menu.png`.
    - **T2 (Aprovado):** `Tab` → "Pular para o conteúdo principal" → foco em `#conteudo-principal`, abertura do menu pelo teclado, navegação com `Tab`, fechamento por `Escape` restaurando o foco no botão de abertura e identificação do novo `<h1>` após navegar para `/`.
    - **T3 (Aprovado):** resposta lenta → erro de rede → clique em "Tentar novamente" → alerta de erro desaparece e exatamente 2 artigos únicos são exibidos (zero duplicatas).
    - **Responsividade e zoom 200% (Aprovado):** ausência de rolagem horizontal em `360 px`, `768 px`, `1440 px` e com `html { font-size: 200% }`; capturas salvas em `docs/capturas/etapa-06/home-360px.png`, `home-768px.png` e `home-1440px.png`.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 06. Observação: como a Etapa 05 está em andamento em paralelo por outro agente, a caixa da Etapa 05 permaneceu intacta para o agente responsável registrá-la.

- **Próxima ação**
  - Após a conclusão da Etapa 05, avançar para `prompts/07_painel_editorial_e_publicacao.md`.

---

### Modelo para próximas etapas

Copie o bloco abaixo para registrar cada execução:

```markdown
### Etapa NN — AAAA-MM-DD

- Objetivo
- Alterações e decisões
- Comandos realmente executados
- Evidências e resultados
- Bloqueios ou verificações pendentes
- Próxima ação
```

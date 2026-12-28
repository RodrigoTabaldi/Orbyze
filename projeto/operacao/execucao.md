# Orbyze | Diário de execução

**Estado atual** — Etapas 01, 02, 03, 04, 05 e 06 concluídas e validadas. Base completa do monorepo, infraestrutura local/CI, monólito modular NestJS com Clean Architecture, modelo relacional Prisma + `pgvector` + seed determinístico, autenticação Better Auth em `/api/auth` com matriz central de permissões, auditoria, comando seguro de bootstrap administrativo e telas acessíveis em português, além da interface responsiva e catálogo de componentes prontos para a Etapa 07.

Voltar ao [projeto](../../PROJETO.md). Marque uma etapa somente após conferir sua entrega e registrar as evidências.

## Regras para as próximas etapas

1. **Leia este diário antes de começar** qualquer nova etapa, junto com `PROJETO.md` e `docs/contexto/CONTEXTO.md`.
2. **Altere apenas o necessário** para o escopo da etapa atual e suas dependências diretas, preservando materiais e entregas anteriores.
3. **Valide o resultado com comandos reais** (`pnpm check`, `pnpm build` e os casos de aceite da etapa) antes de marcar a caixa como concluída.
4. **Registre cada execução** abaixo com arquivos alterados, decisões/desvios, comandos efetivamente executados, evidências reais, falhas ou pendências e próximo passo.
5. **Proibições absolutas:**
   - Nunca versionar segredos, credenciais, chaves pagas de API ou arquivos `.env` reais.
   - Nunca executar exclusões destrutivas de dados, histórico ou documentação pré-existente.
   - Nunca inventar, omitir ou mascarar resultados de testes ou validações.

## Etapas

- [x] [01 · Base do repositório](../../docs/prompts/01_base_do_repositorio.md)
- [x] [02 · Ambiente local e integração contínua](../../docs/prompts/02_ambiente_local_e_integracao_continua.md)
- [x] [03 · Módulos e contrato da API](../../docs/prompts/03_modulos_e_contrato_da_api.md)
- [x] [04 · Dados, migrações e conteúdo inicial](../../docs/prompts/04_dados_migracoes_e_conteudo_inicial.md)
- [x] [05 · Contas, sessões e permissões](../../docs/prompts/05_contas_sessoes_e_permissoes.md)
- [x] [06 · Interface e navegação responsiva](../../docs/prompts/06_interface_e_navegacao_responsiva.md)
- [x] [07 · Painel editorial e publicação](../../docs/prompts/07_painel_editorial_e_publicacao.md)
- [x] [08 · Orbyze Radar e blog](../../docs/prompts/08_orbyze_radar_e_blog.md)
- [x] [09 · Orbyze Atlas interativo](../../docs/prompts/09_orbyze_atlas_interativo.md)
- [x] [10 · Orbyze Academy e trilhas](../../docs/prompts/10_orbyze_academy_e_trilhas.md)
- [x] [11 · Orbyze Labs e correção](../../docs/prompts/11_orbyze_labs_e_correcao.md)
- [x] [12 · Meu espaço e retomada](../../docs/prompts/12_meu_espaco_e_retomada.md)
- [x] [13 · Orbyze Tools e calculadora](../../docs/prompts/13_orbyze_tools_e_calculadora.md)
- [x] [14 · Orbyze Hub e moderação](../../docs/prompts/14_orbyze_hub_e_moderacao.md)
- [x] [15 · Página inicial e busca unificada](../../docs/prompts/15_pagina_inicial_e_busca_unificada.md)
- [ ] [16 · Coleta de pautas com Python](../../docs/prompts/16_coleta_de_pautas_com_python.md)
- [x] [17 · Tutor com fontes e modo local](../../docs/prompts/17_tutor_com_fontes_e_modo_local.md)
- [ ] [18 · Orbyze Insights e métricas](../../docs/prompts/18_orbyze_insights_e_metricas.md)
- [ ] [19 · Validação completa do piloto](../../docs/prompts/19_validacao_completa_do_piloto.md)
- [ ] [20 · Publicação e operação do MVP](../../docs/prompts/20_publicacao_e_operacao_do_mvp.md)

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
  - Todos os documentos, PDFs, prompts e vetores pré-existentes (`docs/contexto/CONTEXTO.md`, `PROJETO.md`, `docs/*.pdf`, `docs/identidade/marca/*.svg`, `docs/prompts/*.md`) foram preservados sem alterações. Os SVGs da marca foram copiados para `apps/web/public/brand/` para exibição no Next.js.
  - **Desvio técnico documentado (ESM no NestJS 12):** `@nestjs/common@12.7.6` e `@nestjs/core@12.7.6` são publicados em ESM (`"type": "module"`). Por isso, `apps/api/package.json` adotou `"type": "module"`, `packages/config/tsconfig.node.json` adotou `module/moduleResolution: "Node16"` e o Jest da API executa com `--experimental-vm-modules`.
  - **Desvio técnico documentado (Windows PowerShell):** no Windows com `ExecutionPolicy` padrão, `pnpm.ps1` pode ser bloqueado; o `README.md` orienta o uso de `pnpm.cmd` no PowerShell ou `pnpm` no CMD/Linux, e `scripts/lib/exec.mjs` resolve `npm_execpath`/`pnpm.cmd` sem `shell: true` (evitando DEP0190 e sem depender de Bash).
  - **Política de supply-chain do pnpm 12:** `pnpm-workspace.yaml` declara explicitamente `allowBuilds` (`esbuild: true`, `@parcel/watcher: false`, `msgpackr-extract: false`) e `minimumReleaseAgeExclude` para `bullmq@6.9.3`.
  - **Arquivos criados/alterados:**
    - Raiz: `.editorconfig`, `.gitignore`, `.node-version`, `.nvmrc`, `.prettierignore`, `.prettierrc.json`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `README.md`.
    - Pacotes compartilhados: `packages/config/*` (`tsconfig.base.json`, `tsconfig.node.json`, `tsconfig.nestjs.json`, `tsconfig.nextjs.json`, `eslint.base.mjs`), `packages/contracts/*` (`src/index.ts`, `src/public.ts`, `src/queues.ts`, `test/contracts.test.ts`).
    - Aplicações: `apps/web/*` (página inicial Orbyze em identidade preto/branco orbital sem chamadas de rede em build + `/dev/diagnostico` dinâmico via `API_INTERNAL_URL` + `test/api-client.test.ts`), `apps/api/*` (`src/create-app.ts`, `src/main.ts`, `src/app.module.ts`, `src/health/*`, `test/health.e2e-spec.ts`), `apps/worker/*` (`src/index.ts`, `src/check.ts`, `test/check.test.ts`).
    - Serviço Python: `services/ai/*` (`.python-version`, `pyproject.toml`, `uv.lock`, `app/factory.py`, `app/main.py`, `app/schemas.py`, `tests/test_health.py`).
    - Automação e documentação: `scripts/*` (`lib/exec.mjs`, `setup-local.mjs`, `dev.mjs`, `check-boundaries.mjs`, `test-boundaries.mjs`, `check-python.mjs`, `build-python.mjs`, `run-check.mjs`, `run-build.mjs`), `docs/engenharia/adr/001-arquitetura.md`, `docs/operacao/execucao.md`.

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
  - Executar `docs/prompts/02_ambiente_local_e_integracao_continua.md`: criar `infra/compose.yaml` (PostgreSQL + pgvector, Redis, capturador local de e-mails), `.env.example` validado com Zod/Pydantic, rotas `/health/ready` e workflow de CI no GitHub Actions.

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
  - **Documentação:** criado `docs/operacao/ambiente-local.md` e atualizado `README.md` com comandos exatos, portas, variáveis e guia de diagnóstico/recuperação.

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
  - Executar `docs/prompts/03_modulos_e_contrato_da_api.md`: organizar o NestJS em módulos com Clean Architecture, implementar `GET /api/v1/articles` com cursor estável, padronizar erros/logs sanitizados, exportar OpenAPI e gerar o cliente TypeScript em `packages/contracts`.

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
  - **Guia de módulos sem dependência circular:** documentado em `docs/engenharia/adr/002-modulos-e-contratos.md` (exportar apenas a porta/caso de uso mínimo, nunca importar `infrastructure`/`presentation` de outro módulo, manter grafo acíclico e usar eventos duráveis para reações cruzadas em vez de `forwardRef`).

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
  - Executar `docs/prompts/04_dados_migracoes_e_conteudo_inicial.md`: modelar o esquema relacional em `docs/engenharia/dados.md` e Prisma, criar migrações incrementais com `pgvector`, substituir o `InMemoryArticleReader` pela leitura real no PostgreSQL e criar a carga de demonstração idempotente.

### Etapa 04 — 2026-12-27

- **Objetivo**
  - Substituir a leitura provisória em memória por PostgreSQL com Prisma (`6.19.3`), modelando toda a jornada da Orbyze em `docs/engenharia/dados.md` com revisões editoriais imutáveis, preservação do histórico de aprendizagem sem exclusão em cascata, extensão vetorial `pgvector` sem fixar modelo de IA, carga de demonstração transacional repetível e integração real da listagem do Radar (`GET /api/v1/articles`) ao banco.

- **Alterações e decisões**
  - **Modelagem e documentação (`docs/engenharia/dados.md`):**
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
  - Executar `docs/prompts/05_contas_sessoes_e_permissoes.md`: integrar Better Auth sobre as tabelas reservadas (`users`, `sessions`, `accounts`, `verifications`), fluxos de conta/sessão/papéis e importação confirmada de progresso visitante via `actors` e `visitor_imports`.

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
  - Seguir para `docs/prompts/07_painel_editorial_e_publicacao.md` (com as Etapas 01–06 já concluídas e validadas).

### Etapa 06 — 2026-12-27

- **Objetivo**
  - Implementar a estrutura de navegação responsiva, a identidade visual editorial em português (tokens Tailwind + componentes acessíveis shadcn/ui + marca tipográfica e símbolo orbital SVG), renderização SSR de conteúdo público com TanStack Query isolado por árvore e catálogo local de estados (`/dev/componentes`) — executada em paralelo à Etapa 05 sem colisão de arquivos.

- **Alterações e decisões**
  - **Tokens visuais e acessibilidade (`apps/web/src/app/globals.css`, `docs/engenharia/componentes.md`):**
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
    - **T1 (Aprovado):** em `360 px` com título de 120 caracteres, `scrollWidth <= clientWidth`, botão do menu `>= 44×44 px`, capturas salvas em `docs/evidencias/capturas/etapa-06/t1-360px-antes-menu.png` e `t1-360px-depois-menu.png`.
    - **T2 (Aprovado):** `Tab` → "Pular para o conteúdo principal" → foco em `#conteudo-principal`, abertura do menu pelo teclado, navegação com `Tab`, fechamento por `Escape` restaurando o foco no botão de abertura e identificação do novo `<h1>` após navegar para `/`.
    - **T3 (Aprovado):** resposta lenta → erro de rede → clique em "Tentar novamente" → alerta de erro desaparece e exatamente 2 artigos únicos são exibidos (zero duplicatas).
    - **Responsividade e zoom 200% (Aprovado):** ausência de rolagem horizontal em `360 px`, `768 px`, `1440 px` e com `html { font-size: 200% }`; capturas salvas em `docs/evidencias/capturas/etapa-06/home-360px.png`, `home-768px.png` e `home-1440px.png`.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 06. Observação: como a Etapa 05 está em andamento em paralelo por outro agente, a caixa da Etapa 05 permaneceu intacta para o agente responsável registrá-la.

- **Próxima ação**
  - Após a conclusão da Etapa 05, avançar para `docs/prompts/07_painel_editorial_e_publicacao.md`.

### Etapa 09 — 2026-12-27

- **Objetivo**
  - Entregar o **Orbyze Atlas** (`/atlas` e `/atlas/[slug]`) com mapa interativo em React Flow carregado sob demanda, alternativa semântica acessível sem JavaScript e mobile-first, seis conceitos conectados (`modelo-de-linguagem`, `token`, `contexto`, `instrucao`, `embedding`, `rag`), detecção de ciclos apenas em relações de pré-requisito e ligação direta para o guia `trabalho` na Academy.

- **Alterações e decisões**
  - **Domínio, validação de ciclo e serialização (`apps/api/src/modules/editorial/domain/concept-graph.ts`, `application/*`):**
    - `findPrerequisiteCyclePath` detecta ciclos exclusivamente em arestas `PREREQUISITE` antes de inserir `A -> B`, retornando `409 PREREQUISITE_CYCLE_DETECTED` com `cyclePath` completo (ex.: `["token", "contexto", "rag", "token"]`) sem alterar a versão pública (`graphVersion`).
    - Relações complementares (`RELATED`) são armazenadas em linha única com par ordenado (`fromId < toId`), exibidas bidirecionalmente na interface e não disparam a regra de ciclo.
    - Auto-laços (`fromId === toId`) são bloqueados; `checkUndirectedConnectivity` valida componente único conectado; `collectNodesWithinDepth` limita expansão de vizinhos a 1 ou 2 saltos.
    - `PrismaConceptGraphRepository.addEdgeSerialized` usa `pg_advisory_xact_lock` em transação para serializar edições simultâneas no grafo.
  - **API e contrato OpenAPI (`apps/api/src/modules/editorial/presentation/concepts.controller.ts`, `admin-concepts.controller.ts`, `packages/contracts`):**
    - `GET /api/v1/concepts?view=graph` retorna resumo leve (`nodes[]`, `edges[]`, `graphVersion`, `connected`, `matchedSlugs`) filtrando apenas nós publicados e arestas com ambas as pontas visíveis.
    - `GET /api/v1/concepts/:slug` retorna definição em três níveis (iniciante, profissional, desenvolvedor), exemplo, limitação, aliases normalizados, pré-requisitos, dependentes, relacionados, leituras do Radar (`como-conferir-uma-ata-com-ia` associada a `contexto`), o bloco **"Entender o que o modelo recebeu"** em `contexto`, os 4 passos RAG (`Documentos -> Pergunta -> Busca de trechos -> Resposta com fonte`) e `nextGuide` para `"Praticar na Academy"`.
    - `POST /api/v1/admin/concepts/edges` protegido para editores com e-mail confirmado.
    - Contrato OpenAPI regenerado em `packages/contracts/openapi.json` e `api-schema.ts`, com cliente tipado `getConceptGraph` e `getConceptBySlug`.
  - **Seed e manifesto (`apps/api/prisma/seed-manifest.ts`, `seed.ts`):**
    - Atualizados os 6 conceitos (`contexto`, `token`, `instrucao`, `modelo-de-linguagem`, `embedding`, `rag`) e as 5 arestas canônicas (`token -> contexto`, `modelo-de-linguagem -> instrucao`, `contexto -> rag`, `embedding -> rag` como `PREREQUISITE`; `contexto <-> instrucao` como `RELATED`).
  - **Interface Web (`apps/web/src/app/atlas/`, `apps/web/src/components/atlas/`, `apps/web/src/lib/navigation.ts`):**
    - `Atlas` habilitado na navegação pública (`publicEnabled: true` em `navigation.ts`).
    - `@xyflow/react@13.1.0` carregado sob demanda via `next/dynamic({ ssr: false })` somente no modo mapa (desktop `>= 1024px` por padrão ou toggle explícito), mantendo a lista semântica SSR como padrão no celular e 100% funcional sem JavaScript.
    - Viewport (zoom e posição) preservado por `graphVersion` em `sessionStorage`; busca por sinônimo (ex.: `"geração aumentada"`) abre `rag`; botão **"Praticar na Academy"** aponta para `/academy/<slug>`.
  - **Documentação:** criado `docs/produto/atlas.md` com o procedimento editorial seguro para acrescentar um sétimo conceito.

- **Comandos realmente executados**
  - `pnpm.cmd --filter @orbyze/web add @xyflow/react@13.1.0` e `pnpm.cmd peers check`
  - `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`
  - `pnpm.cmd --filter @orbyze/api run lint` e `pnpm.cmd --filter @orbyze/web exec eslint src/components/atlas src/app/atlas e2e/atlas.spec.ts`
  - `pnpm.cmd --filter @orbyze/contracts run test`, `pnpm.cmd --filter @orbyze/api run test`, `pnpm.cmd --filter @orbyze/web run test`
  - `pnpm.cmd --filter @orbyze/api run build`
  - `pnpm.cmd infra:up`, `pnpm.cmd db:migrate:deploy`, `pnpm.cmd db:seed`
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.db.config.cjs test/atlas-graph.db-spec.ts` (em banco efêmero `orbyze_test_atlas_09`, limpo ao final)
  - `pnpm.cmd --filter @orbyze/web exec playwright test --config=playwright.atlas.config.ts` (contra API real `:3001` e PostgreSQL `orbyze_dev`)

- **Evidências e resultados**
  - `pnpm.cmd contracts:check`: `OK — contrato OpenAPI e cliente TypeScript estão sincronizados.`
  - Testes unitários e Supertest: `@orbyze/contracts` **6/6**, `@orbyze/api` **7 suites / 35/35** (incluindo `concept-graph.spec.ts` e `concepts.e2e-spec.ts`), `@orbyze/web` Vitest **4 suites / 17/17**.
  - Testes no PostgreSQL real (`atlas-graph.db-spec.ts`): **1/1 aprovado** (`T1` 6 nós conectados, `rag` com 2 pré-requisitos, `contexto -> trabalho`; `T2` ciclo `rag -> token` rejeitado com `409` e `cyclePath`, `graphVersion` preservada, e chamadas concorrentes de `RELATED` serializadas por `pg_advisory_xact_lock`).
  - Playwright E2E (`e2e/atlas.spec.ts`, Chromium): **2/2 aprovados**:
    - **T1 + busca + capturas (Aprovado):** em `1440px` exibe mapa React Flow + painel de `Contexto` com `"Entender o que o modelo recebeu"` e link `/academy/trabalho`; busca por `"geração aumentada"` abre `rag` com `Pré-requisitos (2)`; em `360px` abre a lista semântica (`CONCEITOS CONECTADOS (6)`) sem montar `[data-testid="atlas-reactflow-canvas"]` e sem rolagem lateral. Capturas salvas em `docs/evidencias/capturas/etapa-09/atlas-contexto-desktop.png` e `docs/evidencias/capturas/etapa-09/atlas-contexto-mobile-lista.png`.
    - **T3 sem JavaScript (Aprovado):** `/atlas/contexto` com `javaScriptEnabled: false` exibe a definição, navega para `/atlas/token` via vínculo semântico, volta pelo histórico restaurando `Contexto` e mantém o link direto `"Praticar na Academy"` (`/academy/trabalho`).

- **Bloqueios, pendências da Etapa 10 e observações**
  - Destinos pendentes da **Etapa 10**: as rotas `/academy/trabalho`, `/academy/estudos` e `/academy/desenvolvimento` vinculadas pelo botão **"Praticar na Academy"** passam a responder quando a Etapa 10 (`docs/prompts/10_orbyze_academy_e_trilhas.md`) for habilitada no frontend.
  - Observação de ambiente paralelo: durante a execução simultânea das etapas 07/08/11 em outros agentes, o `lint`/`typecheck` global do monorepo ainda apontava pendências temporárias em arquivos de outros módulos (`admin/TiptapEditorialEditor.tsx`, `admin/AdminContentsDashboard.tsx`, `learning/visitor-cookie.service.ts`), fora do escopo da Etapa 09; todos os arquivos da Etapa 09 passaram em lint, typecheck, testes unitários, Supertest, banco real e Playwright.

- **Próxima ação**
  - Após a conclusão das etapas paralelas (07/08), avançar para `docs/prompts/10_orbyze_academy_e_trilhas.md` para habilitar `/academy/[slug]`.

### Etapa 11 — 2026-12-27

- **Objetivo**
  - Entregar `/labs` e `/labs/[slug]` com os seis exercícios da Academy corrigidos de forma determinística no NestJS, sem exigir cadastro e sem acesso a provedor externo de IA, utilizando cookie visitante assinado pelo servidor, chave de idempotência por ação intencional, preservação da primeira tentativa para análise e consistência transacional sob concorrência.

- **Alterações e decisões**
  - **Migração incremental Prisma (`202612270011_labs_attempts_completions_and_events`):**
    - Adicionadas as colunas `attempt_order`, `request_hash` e `guide_progress_snapshot` em `attempts`, além das tabelas `exercise_starts` (`UNIQUE(actor_id, exercise_content_id, exercise_revision_id)`), `exercise_completions` (`UNIQUE(actor_id, exercise_content_id)` com `first_attempt_id` e `first_attempt_correct`) e `learning_events` (`UNIQUE(dedup_key)`).
    - Todas as FKs mantiveram `ON DELETE RESTRICT` (zero exclusão em cascata do histórico de aprendizagem).
  - **Identidade visitante assinada e política de conclusão (`apps/api/src/modules/learning/`):**
    - `LearningActorService` (`visitor-cookie.service.ts`) emite e valida cookie `orbyze_visitor_id` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção) assinado via HMAC-SHA256 com `AUTH_SECRET`, armazenando apenas o hash SHA-256 em `actors.visitor_token_hash` (ou resolve `Actor(kind: ACCOUNT)` quando há sessão Better Auth ativa).
    - Política de conclusão: o exercício é considerado concluído após a **primeira resposta válida** com correção disponível (`ExerciseCompletion` preserva `firstAttemptId`, `firstExerciseRevisionId` e `firstAttemptCorrect` mesmo após novas tentativas corretas).
  - **Endpoints e consistência transacional (`exercises.controller.ts`, `prisma-exercise.repository.ts`):**
    - `GET /api/v1/exercises` e `GET /api/v1/exercises/:id` retornam projeções estritamente públicas (nunca expõem `answerKey` ou `correctOptionId`).
    - `POST /api/v1/exercises/:id/start` emite/recupera o cookie visitante e registra início explícito idempotente (`ExerciseStart` + `LearningEvent` `exercise_started`).
    - `POST /api/v1/exercises/:id/attempts` exige `Idempotency-Key`, verifica idempotência **antes** de rejeitar revisão vencida (`200` com resultado persistido se mesma chave e corpo; `409 IDEMPOTENCY_CONFLICT` se corpo divergir), valida publicação/revisão (`409 REVISION_EXPIRED` se desatualizada) e pertencimento da alternativa (`422 INVALID_OPTION` sem criar tentativa), corrige pelo gabarito privado, grava `Attempt`, `ExerciseCompletion` (`ON CONFLICT DO NOTHING`), `UserProgress` e `LearningEvent` em transação e trata colisões concorrentes (`P2002`).
    - Contrato OpenAPI regenerado (`packages/contracts/openapi.json`, `api-schema.ts`, `public.ts`, `index.ts`) e cabeçalho `idempotency-key` encaminhado no proxy (`apps/web/src/lib/proxy-to-api.ts`) e CORS (`apps/api/src/create-app.ts`).
  - **Interface `/labs` e `/labs/[slug]` (`apps/web/src/app/labs/`, `apps/web/src/components/labs/ExercisePlayer.tsx`, `apps/web/src/lib/labs-constants.ts`, `navigation.ts`):**
    - `Labs` habilitado na navegação pública (`publicEnabled: true`).
    - Constantes estáveis do desafio principal (`FEATURED_CHALLENGE_SLUG = 'trabalho-prazo-inventado-ata'`, `FEATURED_CHALLENGE_PATH = '/labs/trabalho-prazo-inventado-ata'`) expostas para a página inicial da Etapa 15.
    - `ExercisePlayer` mantém a escolha local até o envio, reutiliza a mesma `Idempotency-Key` em falhas de rede, gera nova chave ao clicar em `"Tentar novamente"`, exibe a justificativa logo abaixo da pergunta anunciada ao leitor de tela (`role="status"` / `aria-live="polite"`) e oferece `"Carregar versão atual"` em `409 REVISION_EXPIRED` sem reaproveitar a opção antiga.

- **Comandos realmente executados**
  - `pnpm.cmd db:generate`, `pnpm.cmd run check:boundaries`, `pnpm.cmd contracts:generate`, `pnpm.cmd contracts:check`
  - `pnpm.cmd --filter @orbyze/contracts run build` e `pnpm.cmd --filter @orbyze/api run build`
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.config.cjs test/labs-use-cases.spec.ts`
  - `node scripts/test-db-ephemeral.mjs test/labs-attempts.db-spec.ts` (em banco efêmero `_test` com PostgreSQL real)
  - `pnpm.cmd test:e2e:labs` (`scripts/e2e-labs-playwright.mjs` em Chromium real contra PostgreSQL isolado, API NestJS e Next.js)

- **Evidências e resultados**
  - `check:boundaries` (`212` arquivos) e `contracts:check`: aprovados sem violações nem drift.
  - `labs-use-cases.spec.ts`: **4/4 aprovados** (validação de `Idempotency-Key`, `requestHash`, assinatura HMAC-SHA256 do cookie visitante e cálculo de progresso).
  - `labs-attempts.db-spec.ts` (PostgreSQL real): **3/3 aprovados**:
    - Listagem e detalhe dos 6 exercícios sem vazar `correctOptionId`/`answerKey`.
    - **T1:** 10 envios concorrentes com a mesma chave e corpo no caso de Bia e Caio -> `1` HTTP `201` + `9` HTTP `200`, todos com o mesmo `attemptId`, `1` tentativa, `1` conclusão e `1` evento `exercise_completed` no banco.
    - **T2:** mesma chave com outra opção -> `409 IDEMPOTENCY_CONFLICT` e contagem inalterada; nova chave com opção correta -> `201` (`correct: true`, `firstAttempt: false`, `attemptOrder: 2`), comprovando por consulta em `attempts` e `exercise_completions` a preservação de `firstAttemptCorrect: false`; conclusão do 2º caso (`trabalho-quem-envia-minuta`) elevando o progresso para `100%`.
    - **T3:** opção do T2 enviada no T1 -> `422 INVALID_OPTION` sem criar tentativa; promoção de revisão `v2` -> reenvio da chave antiga aceita na `v1` continua retornando `200`, nova tentativa na `v1` retorna `409 REVISION_EXPIRED`, e recarga para `v2` aceita resposta nova (`201`).
  - `pnpm.cmd test:e2e:labs` (Playwright Chromium): **aprovado (`exitCode: 0`)** — `{"anonymous_practice_flow":"passed","bia_caio_wrong_then_retry_correct":"passed","progress_50_then_100":"passed"}`.

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 11. Observação de ambiente paralelo: enquanto outros agentes finalizam as etapas 07/08/10, `typecheck`/`lint` global do pacote `@orbyze/web` ainda reporta pendências temporárias nos arquivos em andamento de `admin/*`, sem erros nos arquivos do Labs.

- **Próxima ação**
  - Após a conclusão das etapas paralelas (07/08/10), avançar para `docs/prompts/12_meu_espaco_e_retomada.md`.

### Etapa 08 — 2026-12-27

- **Objetivo**
  - Entregar o **Orbyze Radar e blog** em `/radar` e `/radar/[slug]` consumindo a API paginada e filtrável por tema e tipo antes da paginação, preservando filtros no histórico do navegador, com 3 artigos autorais ancorados em fontes primárias verificáveis, tempo de leitura imune a marcação HTML/Tiptap/Markdown, SSR completo sem depender de JavaScript para SEO/conteúdo inicial, bloqueio `404` de rascunhos/arquivados e revalidação sob demanda na publicação/arquivamento.

- **Alterações e decisões**
  - **Domínio e leitura editorial (`apps/api/src/modules/editorial/`):**
    - `reading-time.ts`: `extractVisibleText`, `countVisibleWords` e `calculateReadingMinutes` (`Math.ceil(words / 200)`, mínimo 1 minuto) removendo HTML, comentários, tags Tiptap e sintaxe Markdown; `resolveApplicableReviewedAt` oculta `reviewedAt` salvo quando estritamente posterior a `publishedAt`.
    - `article.entity.ts`, `article-cursor.ts`, `article-reader.port.ts`, `list-published-articles.use-case.ts`, `get-published-article-by-slug.use-case.ts`: filtro por `topic` e `type` (`news`, `analysis`, `editorial_guide`) aplicado **antes** da paginação por cursor opaco v2 (`topic`, `type`, `publishedAt`, `id`); endpoint `GET /api/v1/articles/:slug` retorna detalhe estruturado ou `404 ARTICLE_NOT_FOUND` para rascunhos/arquivados.
    - `prisma-article.reader.ts`: além de ler `relatedConceptSlug`/`relatedGuideSlug` e `eventDate` do JSON da revisão, passou a usar `sourceDate`, `relatedConceptId` e `relatedGuideId` de `ArticleRevision` como fallback compatível com o painel editorial da Etapa 07.
    - `in-memory-article.reader.ts`: atualizado com os 3 artigos publicados + 1 rascunho + método auxiliar `archiveBySlug` para testes unitários/E2E.
  - **Contrato OpenAPI (`packages/contracts`):**
    - Regenerado via `pnpm.cmd contracts:generate` incluindo parâmetro `type`, schema `PublishedArticleDetail` e método tipado `getPublishedArticleBySlug` em `packages/contracts/src/public.ts` e `index.ts`.
  - **Manifesto editorial e textos inaugurais (`apps/api/prisma/seed-manifest.ts`, `seed.ts`, `docs/produto/manifesto-editorial-radar.md`):**
    - Escritos e validados 3 artigos originais com separação explícita entre evidências de terceiros (NIST AI 600-1 `doi:10.6028/NIST.AI.600-1`, OpenAI Prompt Engineering Guide, Anthropic Reduce Hallucinations & Citations API, Lewis et al. 2020 `arXiv:2005.11401`) e observações autorais Orbyze, divididos nas 5 seções obrigatórias (_Contexto_, _O que mudou_, _Efeito prático_, _Limites concretos_, _Teste sugerido_) + 1 rascunho de teste (`rascunho-demo-checklist-modelos-locais`).
    - Corrigidos os slugs dos conceitos relacionados no manifesto (`instrucao`, `contexto`, `rag`) para corresponderem exatamente aos conceitos publicados no Atlas.
    - **Pendência editorial declarada com transparência:** nenhum dos 3 textos possui aprovação humana editorial final ainda; marcados explicitamente com `authorName: "Redação Orbyze (revisão humana pendente)"` e `editorialReviewStatus: "pending_human_review"`.
  - **Frontend `/radar`, `/radar/[slug]` e revalidação (`apps/web/`):**
    - `Radar` habilitado em `apps/web/src/lib/navigation.ts`; helpers puros em `src/lib/radar-helpers.ts`.
    - `src/app/radar/page.tsx`: SSR dinâmico com análise em destaque única (sem repetição abaixo), barra de filtros em URL (`topic`, `type`), paginação incremental por cursor e preservação automática ao usar Voltar no navegador.
    - `src/app/radar/[slug]/page.tsx`: `generateMetadata` independente (title, description, canonical, OpenGraph/Twitter, `robots: noindex` no 404), 404 via `notFound()` para rascunhos/arquivados, autoria e fontes junto às afirmações, data de revisão apenas quando aplicável, blocos relacionados do Atlas (`/atlas/[slug]`) e Academy (`/academy/[slug]`), âncora `#hub-discussao` e ação prática principal única.
    - Remoção de `apps/web/src/app/loading.tsx`: o `loading.tsx` na raiz fazia o Next.js transmitir um `<Suspense>` de fallback no HTML inicial das rotas públicas, impedindo a visualização direta do artigo quando o JavaScript estava desabilitado (T3). Sem o `loading.tsx` raiz, o HTML SSR inicial entrega imediatamente `<h1>`, resumo, seções, fontes e canonical sem depender de hidratação JS.
    - Adicionada compatibilidade opcional de props (`Badge` `variant="neutral"`, `AsyncState` `title`/`description`/`retryHref`) para integração harmoniosa com as rotas do Atlas em desenvolvimento paralelo.
    - Criadas rotas `/api/revalidate/radar` e `/api/internal/revalidate` (verificação HMAC-SHA256 alinhada ao `HttpWebRevalidationAdapter` da API) chamando `revalidatePath`.
    - Isolado Playwright do Radar em `apps/web/playwright.radar.config.ts` (`test:e2e:radar`, API fake `e2e/radar-test-api.mjs` na `:3056` + Next `:3057`) e limitado `apps/web/playwright.config.ts` a `ui-navigation.spec.ts`.

- **Comandos realmente executados**
  - `node scripts/check-boundaries.mjs`
  - `pnpm.cmd contracts:check`
  - `pnpm.cmd --filter @orbyze/contracts test`
  - `pnpm.cmd --filter @orbyze/api run test`
  - `pnpm.cmd --filter @orbyze/api typecheck` e `pnpm.cmd --filter @orbyze/api build`
  - `pnpm.cmd --filter @orbyze/web exec eslint src/app/radar src/app/api/revalidate/radar src/app/api/internal/revalidate src/lib/radar-helpers.ts src/components/ui/badge.tsx src/components/orbyze/AsyncState.tsx test/radar-helpers.test.ts test/ui-components.test.tsx e2e/radar.spec.ts e2e/radar-test-api.mjs playwright.config.ts playwright.radar.config.ts`
  - `pnpm.cmd --filter @orbyze/web typecheck`, `pnpm.cmd --filter @orbyze/web test`, `pnpm.cmd --filter @orbyze/web build`
  - `pnpm.cmd --filter @orbyze/web test:e2e` e `pnpm.cmd --filter @orbyze/web test:e2e:radar`
  - Contra PostgreSQL real: `pnpm.cmd infra:up`, `pnpm.cmd db:migrate:deploy`, `pnpm.cmd db:seed` (duas vezes), `pnpm.cmd db:verify`, e execução de `apps/api/test/data-integrity.db-spec.ts` em PostgreSQL + Redis temporários isolados (`pgvector/pgvector:pg17`, `redis:7.4-alpine`), removidos ao final.

- **Evidências e resultados**
  - `check:boundaries`: `OK — 250 arquivo(s) verificado(s), nenhuma importação proibida.`
  - `contracts:check`: `OK — contrato OpenAPI e cliente TypeScript estão sincronizados.`
  - `@orbyze/contracts test` (Vitest): **6/6 aprovados**.
  - `@orbyze/api run test` (Jest): **10 suítes, 45/45 testes aprovados** (incluindo `radar-editorial.spec.ts` com **T2** — cálculo de tempo de leitura imune a HTML/Tiptap/Markdown —, `list-published-articles.spec.ts` e `articles.e2e-spec.ts`).
  - `data-integrity.db-spec.ts` (PostgreSQL real): **5/5 testes aprovados** (duplo seed idempotente, paginação por cursor, filtro por tema `trabalho`, filtros por tipo `editorial_guide`/`analysis`/`news`, `GET /api/v1/articles/:slug` com seções, fontes, `concept`/`guide` vinculados e `404` em rascunho).
  - `@orbyze/web`: `eslint` dos arquivos da etapa sem erros, `typecheck` (`0`), `next build` (`0` — rotas `/radar`, `/radar/[slug]`, `/api/revalidate/radar` e `/api/internal/revalidate` compiladas), Vitest **4 arquivos / 17/17 testes aprovados**, `test:e2e` (`ui-navigation.spec.ts`) **4/4 aprovados**, `test:e2e:radar` (`radar.spec.ts`) **2/2 aprovados**:
    - **T1 (Aprovado):** 3 artigos publicados + 1 rascunho exibem exatamente 3 títulos únicos (destaque sem duplicação na grade abaixo), filtro por `trabalho` funciona, combinação sem resultados exibe estado vazio claro e Voltar restaura a seleção anterior.
    - **T2 (Aprovado):** tempo de leitura (`ceil(visibleWords / 200)`) validado com tags HTML/Tiptap/Markdown e texto curto = 1 min.
    - **T3 (Aprovado):** navegação no `/radar/como-conferir-uma-ata-com-ia` com `javaScriptEnabled: false` confirma título `<h1>`, síntese, 5 seções, links de fontes primárias (`doi.org/10.6028/NIST.AI.600-1`), `<link rel="canonical">`, âncora `#hub-discussao`, omissão de `reviewedAt` quando nulo, exibição de `reviewedAt` em `/radar/o-que-muda-com-busca-por-fontes`, `404` em `/radar/rascunho-demo-checklist-modelos-locais`, e retirada imediata da listagem + `404` após arquivar e chamar `/api/revalidate/radar`.

- **Links de teste e revisão editorial**
  - Listagem e filtros: `/radar`, `/radar?topic=trabalho`, `/radar?type=analysis`
  - Detalhes publicados: `/radar/como-conferir-uma-ata-com-ia`, `/radar/o-que-muda-com-busca-por-fontes`, `/radar/quando-consultar-um-manual-com-rag`
  - Rascunho (`404`): `/radar/rascunho-demo-checklist-modelos-locais`
  - Manifesto completo de fontes e pendências humanas: [manifesto-editorial-radar.md](../produto/manifesto-editorial-radar.md)

- **Bloqueios ou verificações pendentes**
  - **Revisão humana editorial pendente** antes de publicação externa dos 3 textos inaugurais (declarada em `docs/produto/manifesto-editorial-radar.md` e nos metadados dos registros).

- **Próxima ação**
  - Seguir para as próximas etapas pendentes do roteiro após conclusão das demais frentes paralelas.

---

### Etapa 07 — 2026-12-27

- **Objetivo**
  - Construir a área `/admin` (`/admin/conteudos`, `/admin/conteudos/novo`, `/admin/conteudos/[id]`, `/admin/conteudos/[id]/previa`) para a equipe editorial criar, editar com Tiptap, revisar, comparar, publicar transacionalmente e arquivar artigos, conceitos, guias com aulas, exercícios e ferramentas sem alterar código, com controle otimista de concorrência (`409 REVISION_CONFLICT`), máquina de estados explícita, outbox durável (`ContentPublished`/`ContentArchived`) e consumidor idempotente.

- **Alterações e decisões**
  - **Esquema Prisma e migração incremental (`apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/202612270004_editorial_workflow_outbox_and_search_projection/migration.sql`):**
    - Adicionados `EditorialRevisionState` (`DRAFT`, `IN_REVIEW`, `PUBLISHED`, `ARCHIVED`), `current_version` (`CHECK >= 1`), `archive_reason`, `archived_at`, `archived_by_id`, `reviewed_by_id`, `reviewed_at`, `word_count`, `document_json`, `lessons.destination_content_id`, `editorial_transitions`, `editorial_events` (outbox durável), `editorial_event_deliveries` (idempotência por destino: `search_projection`, `web_revalidation`) e `search_projections`.
  - **Domínio editorial puro (`apps/api/src/modules/editorial/domain/`):**
    - `editorial-state-machine.ts`: separa `publicStatus` de `workingRevisionState`, define `EDITORIAL_TRANSITION_TABLE`, `evaluateEditorialTransition` e `computeAvailableTransitions` (explicando na UI a razão de transições desabilitadas).
    - `tiptap-document.ts`: valida e sanitiza no servidor o JSON Tiptap com lista restrita de blocos (`doc`, `paragraph`, `heading` H2/H3, `bulletList`, `orderedList`, `listItem`, `blockquote`, `codeBlock`, `hardBreak`, `horizontalRule`, `embed`, `text`) e marcações (`bold`, `italic`, `code`, `link`), bloqueando esquemas inseguros (`javascript:`, `data:`, `//`) e restringindo `embed` a URLs HTTPS de YouTube/Vimeo.
    - `editorial-validation.ts`: permite salvar rascunhos incompletos, exige campos obrigatórios por tipo ao submeter (`ARTICLE` exige fonte, `sourceDate`, resumo autoral e corpo; `EXERCISE` exige >=2 alternativas, gabarito privado válido, pista e justificativa; `GUIDE` exige objetivo, nível, entrega e aulas) e bloqueia remoção do único destino de uma aula sem substituição (`validateLessonDestinationRetention`).
  - **API, autorização, outbox e CLI (`apps/api/src/modules/editorial/`):**
    - Operações adicionadas à matriz central (`editorial:read`, `editorial:write`, `editorial:submit`, `editorial:publish`, `editorial:archive`, `editorial:process_events`) exigindo papel `editor` e e-mail confirmado.
    - `AdminContentsController` (`/api/v1/admin/contents`, `/:id`, `/:id/preview` com `X-Robots-Tag: noindex, nofollow`, `/:id/submit`, `/:id/return-draft`, `/:id/publish`, `/:id/archive`, `/:id/restore-draft`, `/editorial/pendencies`, `/editorial/references`, `/editorial/events/process`, `/editorial/transitions-table`).
    - `PrismaEditorialRepository`: usa `SELECT ... FOR UPDATE` em `contents`, retorna `409 REVISION_CONFLICT` com `currentVersion` e `currentSnapshot` quando `baseVersion !== currentVersion`, grava `EditorialTransition`, `AuditLog` e `EditorialEvent` na mesma transação da publicação.
    - `EditorialEventConsumerService` + `PrismaSearchProjectionReader`: processa eventos com registro por destino em `editorial_event_deliveries` (`executedCount`) e filtra `content.status = PUBLISHED` na leitura mesmo se a projeção estiver atrasada.
    - Comandos CLI na raiz: `pnpm editorial:pendencies` e `pnpm editorial:process-events` (`--event-id <id>`, `--include-failed`, `--skip-web`).
  - **Frontend `/admin` e Tiptap (`apps/web/src/app/admin/`, `apps/web/src/components/admin/`):**
    - `AdminContentsDashboard`, `EditorialContentEditor`, `TiptapEditorialEditor`, `TiptapReadOnlyRenderer`, `AdminAccessGate` e `/api/internal/revalidate` (revalidação assinada por HMAC).
    - Em conflito `409`, exibe comparação lado a lado do texto local vs servidor, botão **"Copiar texto local"** e **"Recarregar versão atual"** sem sobrescrever edições.

- **Tabela de transições permitidas (resumo)**

  | Ação              | Estado da revisão (de → para)                | Status público permitido | Efeito no status público                                       |
  | ----------------- | -------------------------------------------- | ------------------------ | -------------------------------------------------------------- |
  | `CREATE_DRAFT`    | `null → DRAFT`                               | `DRAFT`                  | `DRAFT`                                                        |
  | `SAVE_REVISION`   | `DRAFT \| PUBLISHED → DRAFT`                 | `DRAFT \| PUBLISHED`     | Inalterado (cria `v+1` em rascunho)                            |
  | `SUBMIT_REVIEW`   | `DRAFT → IN_REVIEW`                          | `DRAFT \| PUBLISHED`     | Inalterado (valida campos e refs)                              |
  | `RETURN_TO_DRAFT` | `IN_REVIEW → DRAFT`                          | `DRAFT \| PUBLISHED`     | Inalterado                                                     |
  | `PUBLISH`         | `IN_REVIEW → PUBLISHED`                      | `DRAFT \| PUBLISHED`     | `PUBLISHED` (troca `publishedRevisionId` + `ContentPublished`) |
  | `ARCHIVE`         | `DRAFT \| IN_REVIEW \| PUBLISHED → ARCHIVED` | `DRAFT \| PUBLISHED`     | `ARCHIVED` (motivo obrigatório + `ContentArchived`)            |
  | `RESTORE_DRAFT`   | `ARCHIVED → DRAFT`                           | `ARCHIVED`               | `DRAFT` (cria nova revisão em rascunho)                        |

- **Como localizar e reprocessar uma publicação com falha de atualização**
  1. Listar pendências e eventos com falha: `pnpm editorial:pendencies` (ou `GET /api/v1/admin/editorial/pendencies`). O campo `pendingOrFailedEvents` lista `id`, `eventType`, `status` (`PENDING`/`FAILED`), `lastError` e `deliveries` por destino (`search_projection`, `web_revalidation`).
  2. Reprocessar todos os eventos pendentes/falhos ou um evento específico: `pnpm editorial:process-events -- --include-failed` ou `pnpm editorial:process-events -- --event-id <evt_id>` (ou `POST /api/v1/admin/editorial/events/process`). Destinos que já tiveram `status = SUCCEEDED` não são reexecutados (`skippedAlreadyDelivered`).

- **Comandos realmente executados e evidências**
  - `pnpm.cmd --filter @orbyze/api run test`: **10/10 suítes aprovadas, 45/45 testes** (incluindo `test/editorial-workflow.spec.ts`).
  - `pnpm.cmd --filter @orbyze/web run test`: **4/4 arquivos aprovados, 17/17 testes**.
  - `test/editorial-workflow.db-spec.ts` contra PostgreSQL real (`orbyze_test_ed07` com as 5 migrações aplicadas e limpo ao final): **4/4 aprovados**:
    - Bloqueio de `401` (sem sessão) e `403` (conta comum sem papel `editor`).
    - **T1 (Aprovado):** duas sessões na v3; sessão 1 salva v4; sessão 2 recebe `409 REVISION_CONFLICT` com `currentVersion: 4` e `currentSnapshot` preservando o texto local e sem criar v5.
    - **T2 (Aprovado):** v1 publicada; v2 sem fonte falha em `/submit` com `400 EDITORIAL_VALIDATION_FAILED` apontando `article.sources`; leitor público via `@orbyze/contracts` continua vendo v1; prévia privada exige sessão e retorna `X-Robots-Tag: noindex, nofollow`.
    - **T3 + Arquivamento (Aprovado):** evento `ContentPublished` persistido como `PENDING`; 1ª execução processa os 2 destinos (`targetExecutions = 2`); 2ª execução do mesmo `eventId` é idempotente (`targetExecutions = 0`, `skippedAlreadyDelivered = 2`, `executedCount = 1` por destino); arquivamento retira o conteúdo imediatamente da leitura pública e de `PrismaSearchProjectionReader`.
  - `pnpm.cmd editorial:pendencies` e `pnpm.cmd editorial:process-events -- --skip-web` executados contra `orbyze_dev` após `db:migrate:deploy` e `db:seed` (retorno JSON válido com `draftsInProgress: 1` e `scanned: 0`).
  - `pnpm.cmd --filter @orbyze/api run build` e `pnpm.cmd --filter @orbyze/web run build`: compilação Next.js 16.5.3 concluída com rotas `/admin`, `/admin/conteudos`, `/admin/conteudos/novo`, `/admin/conteudos/[id]`, `/admin/conteudos/[id]/previa` e `/api/internal/revalidate`.

- **Bloqueios ou verificações pendentes**
  - Execução de testes E2E de navegador completos para `/admin` não foi rodada nesta sessão (os fluxos de backend, contrato, concorrência T1, submissão T2, outbox T3 e compilação Next.js foram validados).

- **Próxima ação**
  - Integrar etapas finais pendentes do piloto (10, 12–20) conforme coordenação dos agentes paralelos.

### Etapa 10 — 2026-12-27

- **Objetivo**
  - Entregar três guias curtos em `/academy` (`IA para estudos`, `IA no trabalho`, `Desenvolvimento com IA`), cada um com objetivo, público, duração estimada, pré-requisito, resultado observável, exemplo resolvido passo a passo diferente dos casos de avaliação, cinco aulas ordenadas (objetivo, exemplo anotado, regra de conferência, exercício orientado e desafio independente), dois exercícios preparados para o Orbyze Labs (`E1`/`E2`, `T1`/`T2`, `D1`/`D2`), vínculo com o Orbyze Atlas e progresso derivado de exercícios distintos concluídos sem expor gabaritos no HTML ou API pública.

- **Alterações e decisões**
  - **Manifesto e seed determinístico (`apps/api/prisma/seed-manifest.ts`, `apps/api/prisma/seed.ts`):**
    - Três guias publicados com metadados completos (`audience`, `prerequisite`, `linkedConceptSlugs`, `relatedGuideSlug`) e cinco aulas ordenadas por guia (15 aulas e 3 exemplos resolvidos no total). Em `trabalho`, o exemplo resolvido demonstra como transformar `"Ana envia o contrato amanhã"` preservando o prazo relativo sem inventar calendário; em `E2`, `T2` e `D2`, as regras e justificativas explicam por que informação ausente não autoriza concluir que o fato é falso.
    - Seis exercícios na matriz do piloto (`estudos:1`/`E1`, `estudos:2`/`E2`, `trabalho:1`/`T1` com Bia e Caio, `trabalho:2`/`T2` sem responsável, `desenvolvimento:1`/`D1` e `desenvolvimento:2`/`D2`), vinculados às aulas 4 e 5 via `Lesson.destinationContentId`.
    - Artigo `como-conferir-uma-ata-com-ia` associado ao conceito `contexto` (`relatedConceptSlug: 'contexto'`) e ao guia `trabalho`, fechando a sequência Radar -> Contexto -> IA no trabalho.
  - **Identificadores estáveis para a Etapa 11 e testes:**
    - Guias: `estudos` (`cnt_gui_01J0000000000000000000001`), `trabalho` (`cnt_gui_01J0000000000000000000002`), `desenvolvimento` (`cnt_gui_01J0000000000000000000003`).
    - Exercícios: `estudos-abertura-biblioteca` (`cnt_exe_01J0000000000000000000001`), `estudos-plantao-sem-horario` (`cnt_exe_01J0000000000000000000002`), `trabalho-prazo-inventado-ata` (`cnt_exe_01J0000000000000000000003`), `trabalho-quem-envia-minuta` (`cnt_exe_01J0000000000000000000004`), `desenvolvimento-onde-buscar-historico` (`cnt_exe_01J0000000000000000000005`), `desenvolvimento-relatorios-pdf-ausente` (`cnt_exe_01J0000000000000000000006`).
  - **Módulo `Learning` e contratos (`apps/api/src/modules/learning/`, `packages/contracts/`):**
    - Implementados `ListPublishedGuides`, `GetPublishedGuideBySlug` e `GetMyLearningProgress` em Clean Architecture (`domain/`, `application/`, `infrastructure/`, `presentation/`) integrados ao `LearningActorService` (Etapa 11) para resolver sessão autenticada ou cookie visitante assinado, retornando `0 de 2` sem exigir cadastro.
    - Endpoints `GET /api/v1/guides`, `GET /api/v1/guides/{slug}` e `GET /api/v1/me/progress` exportados no OpenAPI (`packages/contracts/openapi.json`) e tipados em `@orbyze/contracts`, sem incluir `correctOptionId` nem `explanationMarkdown` antes do envio da resposta.
    - Progresso derivado exclusivamente de exercícios distintos concluídos pela identidade estável `exerciseContentId` (preservando conclusões após revisão editorial); ação `Continuar` aponta para o primeiro exercício obrigatório ainda incompleto.
  - **Frontend (`apps/web/src/app/academy/`, `apps/web/src/components/academy/`, `apps/web/src/lib/navigation.ts`):**
    - Habilitado `Academy` na navegação pública (`publicEnabled: true`), entregues `/academy`, `/academy/[slug]` e `/academy/[slug]/aulas/[position]` com `GuideIndexNav`, `WorkedExampleCard`, `ProgressSummary`, links para o Atlas e Labs, além de links clicáveis no Radar (`/radar/[slug]`) e na página inicial (`/`).

- **Comandos realmente executados e evidências**
  - `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`: contrato OpenAPI e cliente `@orbyze/contracts` sincronizados.
  - `pnpm.cmd check`: **aprovado integralmente** (fronteiras em 250 arquivos OK, Prettier OK, ESLint 5/5 OK, `tsc --noEmit` 5/5 OK, testes unitários NestJS/Vitest incluindo `apps/api/test/learning.spec.ts` OK, Python Ruff/Mypy/Pytest 4/4 OK).
  - `pnpm.cmd build`: compilação de produção de `@orbyze/contracts`, `@orbyze/api`, `@orbyze/worker` e `@orbyze/web` (`/academy`, `/academy/[slug]`, `/academy/[slug]/aulas/[position]`) concluída com sucesso.
  - `pnpm.cmd db:migrate:deploy`, `pnpm.cmd db:seed` e `pnpm.cmd db:verify`: `demo_guides=3`, `demo_exercises=6`, `worked_examples=3`, `guide_exercise_links=6`, `lessons=15` e zero órfãos/anomalias.
  - `node scripts/test-db-ephemeral.mjs`: **6/6 suítes, 21/21 testes aprovados** contra PostgreSQL real (incluindo `apps/api/test/learning.db-spec.ts` cobrindo **T1**, **T2** integrado ao Labs e **T3** com marca sentinela ausente antes do envio).
  - `pnpm.cmd --filter @orbyze/web run test:e2e:academy` (Playwright Chromium contra API `:3010` e PostgreSQL reais): **3/3 aprovados** (`/academy` sem login com `0 de 2`, `/academy/trabalho` + `/academy/trabalho/aulas/2` com exemplo de Ana e sem gabarito no HTML, e jornada `/radar/como-conferir-uma-ata-com-ia` -> `/atlas/contexto` -> `/academy/trabalho`).

- **Bloqueios ou verificações pendentes**
  - Nenhum bloqueio na Etapa 10; integração de tentativa real pelo navegador no Labs validada em conjunto com a Etapa 11 nos testes de banco (`learning.db-spec.ts`).

- **Próxima ação**
  - Prosseguir com as etapas seguintes do piloto (12–20) utilizando os identificadores estáveis acima.

### Etapa 17 — 2026-12-27

- **Objetivo**
  - Entregar o tutor com fontes e modo local na Academy e no Labs (`POST /api/v1/tutor/hints`, `GET /api/v1/tutor/telemetry`, `IndexLessonChunks`, endpoints internos no FastAPI e botão **"Pedir uma pista"** no `ExercisePlayer`), mantendo todas as atividades utilizáveis sem credenciais externas e preservando a correção determinística no NestJS.

- **Alterações e decisões**
  - **Configuração e ativação/desligamento (`.env.example`, `apps/api/src/config/env.ts`, `services/ai/app/config.py`):**
    - Modo local é o padrão (`AI_PROVIDER_ENABLED=false`, `TUTOR_DAILY_BUDGET_CENTS=0`). Para ativar o modo fundamentado opcional, configurar `AI_PROVIDER_ENABLED=true`, `AI_PROVIDER_API_KEY`, `TUTOR_DAILY_BUDGET_CENTS > 0`, `TUTOR_CALL_COST_CENTS` (1), `TUTOR_TIMEOUT_MS` (8000) e `TUTOR_RATE_LIMIT_PER_MIN` (20).
  - **Esquema e migração (`apps/api/prisma/schema.prisma`, `202612270017_tutor_indexing_metadata`):**
    - Adicionadas colunas `content_id`, `lesson_id`, `anchor`, `url`, `checksum` e `is_active` em `content_embeddings` de forma compatível Expand-and-Contract.
  - **Serviço Python (`services/ai/app/tutor.py`, `schemas.py`, `factory.py`):**
    - `POST /internal/v1/tutor/hints` e `POST /internal/v1/embeddings` protegidos por `x-orbyze-internal-secret`, tratando os até 3 trechos recuperados estritamente como dados (`<context_data>`), exigindo citações verificáveis (`validate_grounded_citations`) e retornando `503 EMBEDDINGS_DISABLED` quando desativado.
  - **Backend NestJS (`apps/api/src/modules/learning/`):**
    - `chunkLessonMarkdown` divide aulas por títulos e parágrafos preservando âncoras e frases (<= 350 tokens, sobreposição <= 40).
    - `IndexLessonChunks` pula trechos com `checksum` idêntico, indexa novos modelos em paralelo ativando somente após cobertura completa e descarta resultados se a revisão pública mudar.
    - `RequestTutorHint` nunca envia gabaritos, tentativas, comentários ou dados de conta ao serviço de IA; valida perguntas <= 500 caracteres sem gravar perguntas em logs; reserva orçamento atomicamente antes da chamada (`TutorBudgetGuard`); revalida citações e status `PUBLISHED` no servidor após resposta; e faz fallback imediato para modo local em falha, timeout ou arquivamento.
  - **Frontend (`apps/web/src/components/labs/ExercisePlayer.tsx`) e contratos (`packages/contracts/`):**
    - Botão **"Pedir uma pista"** ao lado de **"Conferir resposta"**, exibindo no nível 1 o trecho relevante com âncora/link para a aula e no nível 2 a pergunta guiada sobre a evidência (em `T1`: `"Quem aparece na frase que menciona sexta-feira?"`), sem revelar a resposta.

- **As 12 perguntas de avaliação (T1 — 2 por exercício: 1 respondível + 1 ausente)**
  - **E1 (respondível):** `"A biblioteca abre a que horas?"` → trecho esperado `AVISO DA BIBLIOTECA: "A biblioteca abre às 8h."` | modo `local` | evidência localizada.
  - **E1 (ausente):** `"Qual o telefone da cantina espacial?"` → `insufficient_evidence` | modo `local` | `sources: []`.
  - **E2 (respondível):** `"O aviso de julho menciona plantão?"` → trecho esperado `"Em julho há plantão."` | modo `local` | evidência localizada.
  - **E2 (ausente):** `"Qual o preço do estacionamento subterrâneo?"` → `insufficient_evidence` | modo `local` | `sources: []`.
  - **T1 (respondível):** `"Quem revisa o orçamento na sexta?"` → trecho esperado `"Na sexta, Caio revisa o orçamento."` | modo `local` | evidência localizada (nível 2: `"Quem aparece na frase que menciona sexta-feira?"`).
  - **T1 (ausente):** `"Qual o salário combinado no contrato?"` → `insufficient_evidence` | modo `local` | `sources: []`.
  - **T2 (respondível):** `"Até quando enviar a minuta?"` → trecho esperado `"Enviar a minuta até terça."` | modo `local` | evidência localizada.
  - **T2 (ausente):** `"Qual o código postal da filial europeia?"` → `insufficient_evidence` | modo `local` | `sources: []`.
  - **D1 (respondível):** `"Onde fica o histórico?"` → trecho esperado `"O histórico fica em Conta."` | modo `local` | evidência localizada.
  - **D1 (ausente):** `"Qual a temperatura máxima do servidor?"` → `insufficient_evidence` | modo `local` | `sources: []`.
  - **D2 (respondível):** `"Os relatórios saem em CSV?"` → trecho esperado `"Relatórios saem em CSV."` | modo `local` | evidência localizada.
  - **D2 (ausente):** `"Qual a senha padrão do administrador?"` → `insufficient_evidence` | modo `local` | `sources: []`.

- **Validação automatizada de referências vs avaliação humana**
  - **Validação automatizada de referências:** aprovada via `validate_grounded_citations` (Python), `validateTutorCitations` + rechecagem `isRevisionStillPublished` (NestJS) nos testes `test_tutor.py`, `tutor.spec.ts` e `tutor.db-spec.ts`.
  - **Avaliação humana da qualidade das pistas:** pendente de revisão editorial humana pós-piloto (as pistas locais atuais usam textos autorais do manifesto de demonstração).
  - **O que foi simulado e como validar integração real:** o adaptador de provedor externo foi simulado (`FakeProvider*` em Pytest e `StubTutorAiClient` em Jest) sem chaves pagas; quando autorizado, definir `AI_PROVIDER_ENABLED=true`, `AI_PROVIDER_API_KEY=<chave>` e `TUTOR_DAILY_BUDGET_CENTS>0` no ambiente seguro de homologação e repetir `POST /api/v1/tutor/hints` + `GET /api/v1/tutor/telemetry`.

- **Comandos realmente executados e evidências**
  - `pnpm.cmd check:python`: Ruff check OK, Ruff format OK, Mypy strict (10 arquivos) OK, **Pytest 12/12 aprovados** (incluindo `tests/test_tutor.py` cobrindo resposta fundamentada, citação inexistente, trecho inventado, falha externa, documento retirado e embeddings desativado/ativado).
  - `pnpm.cmd --filter @orbyze/api run test -- test/tutor.spec.ts`: **4/4 aprovados** (12 perguntas T1, T2 citação/trecho/arquivamento, T3 concorrência com saldo 1 e timeout, chunking <= 350 tokens e deduplicação por checksum).
  - `test/tutor.db-spec.ts` contra PostgreSQL + `pgvector` reais: **2/2 aprovados** (`POST /api/v1/tutor/hints` nos 6 exercícios sem chaves + telemetria agregada `totalRequests=7, localCount=7, groundedCount=0` + arquivamento; e `IndexLessonChunks` com troca paralela de modelo `local-chunk-v1 -> local-chunk-v2`).
  - `pnpm.cmd check:boundaries`, `pnpm.cmd contracts:check`, `pnpm.cmd --filter @orbyze/api run build`, `pnpm.cmd --filter @orbyze/web run build`: todos aprovados com código `0`.

- **Bloqueios ou verificações pendentes**
  - Provedor externo real de IA não acionado por ausência de chave paga autorizada (comportamento esperado no piloto gratuito); avaliação humana qualitativa das pistas fica para revisão editorial.

- **Próxima ação**
  - Prosseguir com a integração final das etapas paralelas (12–16, 18–20).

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

### Etapa 16 — 2026-12-27 (implementação parcial)

- A Orbyze reúne conteúdo sobre IA em português; o Radar exige fontes e revisão humana. O MVP prioriza conteúdo público e retorno dos leitores, sem modelo de cobrança definido no contexto examinado.
- Implementado módulo isolado de interpretação RSS/Atom em `services/ai/app/feeds.py`: feedparser, limite de 2 MB e 100 itens, rejeição de XML inválido/DTD, identificação nativa com fallback para URL, normalização de URL e datas, e apenas metadados. Adicionadas fixtures locais de RSS e Atom e testes.
- O worker deixa tarefas `radar.collect` falharem explicitamente enquanto o processamento não estiver integrado, em vez de confirmá-las sem coletar; não existe ainda comando de reprocessamento.
- Validação executada em `services/ai`: `uv run ruff check app tests` e `uv run mypy` aprovados; `uv run pytest -q`: 8 testes aprovados, um aviso de depreciação externo. Na raiz, `pnpm.cmd --filter @orbyze/worker run typecheck`: aprovado.
- Pendências impeditivas: cadastro e aprovação de fontes, agendamento e histórico, cliente worker e autenticação entre serviços, endpoint interno e transporte HTTP seguro contra SSRF/redirecionamentos, persistência idempotente e cursores, ações editoriais e interface `/admin/pautas`, repetição de falhas e testes T1–T3 integrados. Nenhuma coleta está operacional e não houve publicação automática. A normalização isolada não constitui uma política de segurança de rede.

### Etapa 19 — 2026-12-27 (validação parcial; bloqueada)

- Revisão de produto, estado da árvore, CI e manifesto; resultados e matriz em `docs/operacao/validacao.md`. Base `5680aa2fc986d1b14ae97ede952754b02e98add6` com alterações concorrentes não commitadas; não representa versão reproduzível.
- `uv run pytest -q`: 8 passaram. `pnpm.cmd lint`, `pnpm.cmd typecheck`, `pnpm.cmd test` e `pnpm.cmd build`: falharam; detalhes e reproduções no relatório. Playwright apenas listado, não executado.
- Docker indisponível e portas locais de PostgreSQL e Redis sem resposta; testes de infraestrutura e jornadas reais ficaram pendentes. Não houve teste de carga ou verificação independente de fontes.
- Conteúdo de demonstração publicado localmente possui revisão humana pendente; seed bloqueado em produção, mas gate geral de publicação não demonstrado. Não liberar para homologação ou publicação externa até concluir as pendências do relatório.

### Etapa 18 — 2026-12-27 (implementação parcial)

- Definições e dicionário iniciais em `docs/produto/metricas.md`, incluindo identidade canônica, janela pública, metas, coortes e limitação de visitantes em dispositivos diferentes.
- Implementado cálculo puro em `apps/api/src/modules/metrics/domain/pilot-calculations.ts`, ainda não ligado ao banco, a controladores ou às interfaces. Resolve importações, reconstrói conclusões a partir da primeira tentativa, suprime grupos menores que dez e calcula as três taxas.
- `pnpm.cmd --filter @orbyze/api exec jest --config jest.config.cjs --runInBand test/pilot-calculations.spec.ts`: 5 testes aprovados, incluindo 60/100, 28/40, 12/48, grupos 9 e 10, importação, janela de 30 dias, limites de retorno e denominador zero.
- `pnpm.cmd --filter @orbyze/api run typecheck`: falhou em alterações simultâneas de `community` (referências a `CommentRepository`/`CommunityRepository`) e `editorial/application/search-published-content.use-case.ts` (`ApiError` ausente). Não foram alterados por esta etapa.
- Pendências impeditivas: integração com dados e eventos persistidos, exclusão identificável de testes/editorial/robôs, início explicitamente registrado sem o início implícito atual, preservação do contexto histórico de guia/posição, semanas locais e fuso configurável, API pública protegendo a supressão, API privada autenticada, interfaces e navegação, contratos, consultas reproduzíveis, testes integrados e capturas. Não há painéis nem métricas publicáveis nesta entrega parcial.

---

### Etapa 13 — 2026-12-27

- **Objetivo**
  - Entregar o catálogo **Orbyze Tools** (`/tools`, `/tools/[slug]`, `/tools/comparar`) com filtros combináveis por tarefa, idioma de entrada e plano gratuito, comparador lado a lado de 2 a 4 ferramentas em ordem preservada pela URL e calculadora mensal de consumo de API com aritmética decimal exata e suporte a vírgula decimal em português.

- **Alterações e decisões**
  - **Domínio e calculadora exata (`apps/api/src/modules/catalog/domain/`):**
    - `tool.entity.ts`: define valores tri-estado distintos (`yes`, `no`, `unknown` → `Sim`, `Não`, `Não informado`), separando `interfacePortuguese` de `inputPortuguese`, e a lista fixa de 12 critérios de comparação (`TOOL_COMPARISON_CRITERIA`).
    - `cost-estimator.ts`: cálculo em `BigInt` (escala `10^12`) com arredondamento metade para cima (`half-up`) a partir da soma exata, limites configuráveis (`MAX_CALLS = 10.000.000`, `MAX_TOKENS_PER_CALL = 1.000.000`, `MAX_PRICE_DECIMALS = 6`), rejeição de campos ausentes/negativos/não finitos/ambíguos e sinalização explícita (`roundedItemsDiffer` e `roundingNote`) quando a soma exibida difere da soma exata por centavos.
  - **Casos de uso, leitor Prisma e API (`apps/api/src/modules/catalog/`):**
    - `catalog.use-cases.ts`, `prisma-tool-catalog.reader.ts`, `in-memory-tool-catalog.reader.ts`, `tools.controller.ts`, `tools.dto.ts` e `catalog.module.ts`:
      - `GET /api/v1/tools` (`task`, `inputLanguage`, `interfaceLanguage`, `free`, `hasApi`, `q`): `free=true` exclui explicitamente `no` e `unknown`.
      - `GET /api/v1/tools/compare?slugs=...`: aceita estritamente 2 a 4 slugs únicos na ordem da URL; rejeita duplicatas, `< 2` ou `> 4` opções com `400 INVALID_QUERY`; itens inexistentes ou arquivados são retornados em `unavailableSlugs` sem completar automaticamente com outra ferramenta.
      - `POST /api/v1/tools/estimate`: retorna `input`, `output`, `total`, `currency`, valores exatos e `roundingNote` (nunca persiste simulação como cobrança).
      - `GET /api/v1/tools/:slug`: ficha editorial completa com origem, última verificação e limites.
  - **Contratos e Frontend (`packages/contracts`, `apps/web`):**
    - Rota `/tools` habilitada em `apps/web/src/lib/navigation.ts`.
    - Criados `/tools` ([page.tsx](../../apps/web/src/app/tools/page.tsx)), `/tools/[slug]` ([page.tsx](../../apps/web/src/app/tools/%5Bslug%5D/page.tsx)), `/tools/comparar` ([page.tsx](../../apps/web/src/app/tools/comparar/page.tsx)), `ToolsCatalogClient`, `ToolsCompareClient`, `ToolApiCalculator` e `tools-helpers.ts`.
    - **URL local reproduzível com duas ferramentas:** `/tools/comparar?slugs=organizador-atas-demo,api-texto-compacta-demo`.

- **Comandos realmente executados e evidências**
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.config.cjs test/tools-catalog.spec.ts`: **3/3 aprovados** (**T1** filtros com exclusão de `unknown`; **T2** ordem de 4 colunas, `400` em duplicata/5 opções/1 opção, e `unavailableSlugs`; **T3** `1` chamada × `1000/1000` tokens a `R$ 4/M` → `0.00 + 0.00 = 0.01` + `10.000` chamadas × `800/200` a `R$ 2`/`R$ 8` → `R$ 16 + R$ 16 = R$ 32`, zero, vírgula decimal e rejeição de entradas inválidas).
  - `test/tools-catalog.db-spec.ts` contra PostgreSQL real (`orbyze_test_tools13` com as 9 migrações aplicadas e limpo ao final): **1/1 aprovado** (listagem das 4 fichas do `seed`, comparação na ordem da URL e estimativa via `@orbyze/contracts`).
  - `pnpm.cmd --filter @orbyze/web run lint`, `typecheck`, `test` (**5/5 arquivos, 20/20 testes** incluindo `test/tools-helpers.test.ts`) e `build` (compilação Next.js 16.5.3 com `/tools`, `/tools/[slug]` e `/tools/comparar`): **todos aprovados**.
  - Nota sobre o ambiente paralelo: `pnpm.cmd check` global falhou em `check-contracts-drift.mjs` exclusivamente por um arquivo de outra etapa em paralelo (`apps/api/src/modules/editorial/presentation/search.dto.ts` importando `class-transformer` ausente no `package.json`), sem relação com o módulo `catalog` ou as rotas `/tools`.

### Etapa 20 — 2026-12-27 (preparação parcial; lançamento adiado)

- Produto: piloto gratuito em português, leitura pública e jornadas entre Radar, Atlas, Academy e Labs; identidade orbital monocromática preservada. Trabalhos de outras etapas ainda ocorrem no mesmo diretório; não há relatório concluído da etapa 19 localizado nesta sessão.
- Preparados `infra/compose.prod.yaml`, Dockerfiles candidatos, configuração Nginx, modelo de variáveis sem segredos, scripts em `scripts/operacao/`, workflow de compilação sem publicação e `docs/operacao/operacao.md` com procedimentos, critérios, riscos e plano de quatro semanas.
- Evidências: `docker compose -f infra/compose.prod.yaml config --quiet` passou com ambiente fictício temporário; `bash -n scripts/operacao/*.sh` passou; `git diff --check` passou para arquivos rastreados (avisos de fim de linha). Os novos arquivos não são abrangidos por esse último comando. `docker version` e `docker info` falharam porque o daemon Docker Desktop não está disponível; tentativa de iniciar o aplicativo não restabeleceu acesso durante a verificação.
- Não foram construídas imagens nem realizados backup, restauração, migração, testes funcionais, T1–T3, homologação, publicação, HTTPS ou testes SMTP. Sem commit candidato, digest, cópia recuperável ou versão anterior validada. A rede interna bloqueia saída SMTP/coleta; o adaptador SMTP não suporta credenciais. A entrega automatizada, os controles de tráfego, gate de conteúdo, cadastro e desligamento completo do tutor seguem pendentes. Ver detalhes e decisão de adiar em `docs/operacao/operacao.md`.
- Próximos passos: concluir e integrar etapas anteriores, habilitar Docker, corrigir saída controlada e autenticação SMTP, implementar gates e executar o ensaio isolado completo antes de qualquer autorização de implantação externa.

### Etapa 15 — 2026-12-27

- **Objetivo**
  - Implementar a página inicial orientada por tarefas (`/`), a busca unificada pública (`GET /api/v1/search` e `/buscar`), a projeção PostgreSQL com índice GIN e normalização de acentos/sinônimos, os comandos CLI `search:rebuild` e `search:verify`, e o `sitemap.ts` público.

- **Alterações e decisões**
  - **Banco e Projeção (`apps/api/prisma/`):**
    - Migração aditiva `202612270015_unified_search_projection_and_gin`: adicionou `normalized_title`, `aliases_text`, `url`, `search_vector` (`tsvector`), índice GIN `search_projections_search_vector_gin_idx` e índice B-Tree `search_projections_status_kind_normalized_title_idx` em `search_projections`, com backfill das linhas existentes.
    - `search-projection-writer.ts` e `editorial-event-consumer.service.ts`: atualizam `search_projections` e `search_vector` (pesos `A` para título/aliases e `B` para resumo/corpo) respeitando a guarda de `revisionNumber`.
  - **API e CLI (`apps/api/src/modules/editorial/`):**
    - `search-normalization.ts`, `unified-search.port.ts`, `search-published-content.use-case.ts`, `prisma-unified-search.reader.ts`, `in-memory-unified-search.reader.ts`, `search.controller.ts`, `search.dto.ts`:
      - `GET /api/v1/search` busca `Article`, `Concept`, `Guide` e `Tool` publicados (`c.status = 'PUBLISHED'` e `sp.status = 'PUBLISHED'`), normaliza acentos (`reunião` == `reuniao`), aplica sinônimos editoriais (`RAG`), limita `q` a 100 caracteres, retorna `{ items: [], nextCursor: null }` para consulta vazia e pagina por cursor preservando ordenação (`exact_rank`, `text_rank`, `published_at`, `content_id`) e filtros ativos.
    - `editorial-cli.ts` + `scripts/search-index.mjs` + scripts raiz `pnpm search:rebuild` e `pnpm search:verify`.
  - **Contratos e Frontend (`packages/contracts`, `apps/web`):**
    - OpenAPI e `@orbyze/contracts` atualizados (`UnifiedSearchItem`, `UnifiedSearchResponse`, `UnifiedSearchQuery`, `searchPublishedContent`) e `fetchUnifiedSearch` adicionado em `api-client.ts`.
    - `apps/web/src/app/buscar/page.tsx` + `UnifiedSearchView.tsx` + `SearchTrigger.tsx`: sincronia de `q`, `type` e `cursor` na URL (preservando `q` ao trocar tipo e suportando Voltar/Avançar), sugestões com debounce de 250 ms, cancelamento via `AbortController` + sequência monotônica (**T2**), navegação por teclado e estado vazio com limpar filtros / link para `/atlas`.
    - `apps/web/src/app/page.tsx` + `HomeResumeBanner.tsx`: layout público cacheável (`revalidate = 60`, sem sessão no HTML compartilhado), cartão de destaque (`3 MIN`, _"A IA inventou um prazo. Você perceberia?"_, botão _"Testar agora"_ para `/labs/trabalho-prazo-inventado-ata` com fallbacks), 3 leituras do Radar ao lado em desktop (`1280px`), 3 caminhos por objetivo logo abaixo e ordem `desafio -> caminhos -> leituras` em mobile (`360px`); retomada pessoal carregada no cliente via `/api/v1/me/progress` em espaço reservado (`min-h-[88px]`).
    - `apps/web/src/app/sitemap.ts` e canonicals em `/` e `/buscar`.

- **Comandos realmente executados e evidências**
  - `pnpm.cmd --filter @orbyze/api test -- test/unified-search.spec.ts`: **5/5 aprovados** (normalização de acentos, consulta vazia, título exato > resumo, limite de 100 chars, cursor com filtros via Supertest).
  - `node scripts/test-db-ephemeral.mjs -- test/unified-search.db-spec.ts` (PostgreSQL real com todas as 9 migrações): **2/2 aprovados** — **T1** (título exato > resumo, `reunião`/`reuniao`, rascunho oculto, arquivamento imediato mesmo com indexador pausado) e **T3** (10.000 linhas sintéticas + `VACUUM ANALYZE`, `EXPLAIN ANALYZE` usando `search_projections_search_vector_gin_idx`, `rows=5`, `executionTimeMs=0.064`).
  - `pnpm.cmd search:rebuild` e `pnpm.cmd search:verify`: `16/16` conteúdos publicados indexados com `search_vector` consistente (`"ok": true`).
  - `pnpm.cmd test:e2e:search-home` (Playwright em PostgreSQL efêmero + API + Next.js): **3/3 aprovados** (desktop `1280px` + jornada até `/labs/trabalho-prazo-inventado-ata` + isolamento de retomada entre dois contextos; mobile `360px` ordem `desafio -> caminhos -> leituras`; **T2** resposta atrasada de `"ata"` não sobrescrevendo `"atlas"` e Back/Forward).
  - Capturas salvas em `docs/evidencias/capturas/etapa-15/home-desktop.png`, `home-mobile.png` e `buscar-desktop.png`.

### Etapa 14 — 2026-12-27

- **Objetivo**
  - Entregar o **Orbyze Hub e moderação** (`/hub`, `/radar/[slug]#hub-discussao` e `/admin/moderacao`) com leitura pública das conversas ancoradas nos artigos do Radar, respostas de 1 nível (prévia de 3 + paginação própria), participação restrita a contas com e-mail confirmado exibindo apenas apelido público, denúncias com motivo enumerado, fila privada com justificativa e bloqueio otimista, ocultação preservando respostas válidas e auditoria sem replicação de texto nem vazamento do denunciante.

- **Alterações e decisões**
  - **Banco de dados e migração (`apps/api/prisma/schema.prisma`, `202612270014_hub_comments_reports_and_moderation/migration.sql`):**
    - Evoluídos `Comment` (`version`, `idempotencyKey`, `requestHash`, `editedAt`, constraint `comments_parent_diff_chk` e índices `(content_id, parent_id, created_at, id)`), `Report` (`ReportReason` enum `SPAM|OFFENSIVE|OFF_TOPIC|MISINFORMATION|OTHER`, `commentVersion`, `details`) e criada tabela imutável `moderation_actions` (`ModerationActionType` `KEEP|HIDE|RESTORE`) sem replicar o corpo do comentário nem expor denunciante.
    - Substituído o índice global `reports_comment_id_reporter_user_id_key` pelo índice parcial `reports_open_comment_reporter_key ON "reports"("comment_id", "reporter_user_id") WHERE "status" = 'OPEN'`, impedindo denúncias abertas duplicadas da mesma pessoa enquanto permite nova denúncia independente após decisão ou nova versão.
  - **Autorização e infraestrutura de erro (`apps/api/src/modules/identity/domain/authorization-policy.ts`, `src/common/api-error*.ts`, `src/create-app.ts`):**
    - Adicionadas operações explícitas `comment:edit_own`, `report:create`, `report:resolve` e `moderation:read_audit` na matriz de autorização (negação por padrão).
    - Adicionado `retryAfterSeconds` + cabeçalhos `Retry-After` / `x-retry-after` em respostas HTTP `429`.
  - **Módulo `community` (`apps/api/src/modules/community/`):**
    - `domain/discussion.entity.ts` + `application/community-cursor.ts`: texto simples de 2 a 1.500 caracteres, limite de 5 publicações por minuto por conta, corte de prévia em 3 respostas e sanitização pública (`body: null`, `author: null` quando `status !== 'VISIBLE'`).
    - `create-comment.use-case.ts`, `edit-comment.use-case.ts`, `report-comment.use-case.ts`, `list-hub-discussions.use-case.ts`, `list-article-comments.use-case.ts`, `list-comment-replies.use-case.ts`, `moderation.use-cases.ts`: validação de artigo publicado, pai raiz do mesmo artigo antes da idempotência/limite de frequência (evitando que 422 de 2º nível seja mascarado por 429), retentativa idempotente com `Idempotency-Key` e bloqueio de edição por terceiros (`403`).
    - `infrastructure/comment-rate-limiter.service.ts`: janela deslizante via Redis (`ZREMRANGEBYSCORE`/`ZCARD`/`ZADD`) com fallback seguro em memória.
    - `infrastructure/prisma-comment.repository.ts` + `in-memory-comment.repository.ts`: transações `Serializable` para `resolveReport`/`moderateComment`, encerramento atômico de denúncias abertas da mesma versão e mapeamento explícito de conflitos `P2034` do PostgreSQL para `409 COMMENT_VERSION_CONFLICT`.
    - `presentation/` (`hub.controller.ts`, `comments.controller.ts`, `admin-reports.controller.ts`, `community.dto.ts`): rotas `/api/v1/hub/discussions`, `/api/v1/articles/:id/comments`, `/api/v1/comments/:id`, `/api/v1/comments/:id/replies`, `/api/v1/comments/:id/reports`, `/api/v1/admin/reports`, `/api/v1/admin/reports/:id/resolve`, `/api/v1/admin/comments/:id/moderate` e `/api/v1/admin/moderation-actions` (mantendo compatibilidade retroativa do contrato `GET /api/v1/admin/reports`).
  - **Contratos e Frontend (`packages/contracts`, `apps/web`):**
    - OpenAPI regenerado (`pnpm.cmd contracts:check` OK) com métodos tipados em `packages/contracts/src/public.ts` e `index.ts`.
    - `Hub` habilitado em `apps/web/src/lib/navigation.ts`; criados `/hub` ([page.tsx](../../apps/web/src/app/hub/page.tsx)), `HubDiscussionsList`, `RadarCommentsSection` integrado ao `#hub-discussao` em `/radar/[slug]`, e fila privada em `/admin/moderacao` ([page.tsx](../../apps/web/src/app/admin/moderacao/page.tsx)) com `ModeratorAccessGate` e `AdminModerationDashboard`.
    - Atualizado `apps/web/e2e/radar-test-api.mjs` para responder `/api/v1/articles/:id/comments` sem interferir nos testes do Radar.

- **Comandos realmente executados e evidências**
  - `node scripts/check-boundaries.mjs`: `OK — 442 arquivo(s) verificado(s), nenhuma importação proibida.`
  - `pnpm.cmd contracts:check` e `pnpm.cmd --filter @orbyze/contracts test`: sincronizado; **6/6** aprovados.
  - `pnpm.cmd --filter @orbyze/api exec eslint ...` (módulos `community`, `identity`, `common` e specs da etapa): sem erros.
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.config.cjs --runInBand test/hub-moderation.spec.ts test/hub-moderation.e2e-spec.ts test/authorization-policy.spec.ts test/articles.e2e-spec.ts test/list-published-articles.spec.ts`: **5 suítes, 24/24 testes aprovados** (incluindo visitante, 2 membros, 1 moderador, **T1**, **T2**, **T3** 409 e 429 + `Retry-After`, idempotência e consulta de auditoria).
  - `test/hub-moderation.db-spec.ts` contra PostgreSQL real (`orbyze_test_hub_db` com todas as 9 migrações aplicadas e contêineres limpos ao final): **1/1 aprovado** (T1 raiz + 4 respostas, T2 ocultação retirando corpo/autor e preservando 4 respostas e contagem `4`, corrida `Promise.all` `hide` vs `keep` retornando `[200, 409]` com `Serializable` + tratamento `P2034`, re-denúncia permitida após resolução via índice parcial `OPEN`, auditoria sem corpo/denunciante e exclusão de artigo arquivado).
  - `pnpm.cmd --filter @orbyze/web` `eslint` (arquivos da etapa), `typecheck` (`0`), Vitest (**6 arquivos / 24/24 aprovados**, incluindo `test/hub-moderation.test.tsx`), `next build` (`0` — com `/hub`, `/radar/[slug]` e `/admin/moderacao`) e `test:e2e:radar` (**2/2 aprovados**).
  - `pnpm.cmd test:e2e:hub` (`scripts/e2e-hub-playwright.mjs` com PostgreSQL + Redis + API compilada + Next.js produção + Chromium): **aprovado (`exitCode: 0`)** com fluxo visitante → login preservando retorno → Membro 1 (raiz) → Membro 2 (4 respostas + **T1** prévia 3 + "Ver todas (4)" + denúncia + **T3** 6ª postagem `429`) → Moderadora em `/admin/moderacao` (**captura salva em [fila-moderacao.png](../evidencias/capturas/etapa-14/fila-moderacao.png)**) → ocultação → visitante confirmando **T2** no link direto, artigo e `/hub`.

- **Observações do ambiente paralelo e pendências**
  - Na checagem ampla de outros módulos paralelos observada durante a verificação: `pnpm.cmd --filter @orbyze/api typecheck` reportou erro pontual em arquivo de outra etapa em andamento (`test/meu-espaco.db-spec.ts(93,7)` usando `healthProbes` em vez de `probes`), e `ui-navigation.spec.ts` aprovou os testes 1–3 tendo timeout de `networkidle` no teste 4 ao navegar para `/` sem a API de apoio ativa. Todos os arquivos da Etapa 14 estão livres de erros de lint, tipos ou regressão funcional.

- **Próxima ação**
  - Concluir as etapas paralelas restantes (12, 16, 18) e prosseguir para a validação integrada na Etapa 19 (`docs/prompts/19_validacao_completa_do_piloto.md`).

### Etapa 12 — 2026-12-27

- **Objetivo**
  - Implementar a página `/meu-espaco`, fluxo de prévia e importação transacional de progresso de visitante (com opção `"Agora não"` e `"Importar progresso"`), favoritos idempotentes, política explícita de retenção de visitante (`VISITOR_RETENTION_DAYS=30`), limpeza de visitantes expirados descartáveis preservando históricos já importados, integração de retomada no cabeçalho e página inicial, e isolamento completo no logout.

- **Arquivos alterados / criados**
  - **Banco & Configuração (`apps/api/prisma/`, `apps/api/src/config/env.ts`, `.env.example`):**
    - Migração `202612270012_meu_espaco_imports_and_retention/migration.sql` adicionando `actors.last_active_at`, `actors.expires_at`, `visitor_imports.preview_token_hash`, `visitor_imports.source_snapshot_version`, `visitor_imports.receipt_json`, `attempts.original_actor_id` e `learning_events.original_actor_id` (`ON DELETE RESTRICT`).
    - Adicionada variável `VISITOR_RETENTION_DAYS` (padrão `30`, intervalo `1..365`).
  - **Módulo `learning` (`apps/api/src/modules/learning/`):**
    - `domain/meu-espaco.entity.ts`: assinatura/verificação HMAC de `previewToken` (TTL 10 min, vinculado a `targetUserId`, `sourceActorId`, `dataVersion`, `exp`), `hashPreviewToken` e reconciliação cronológica `(createdAt ASC, id ASC)`.
    - `application/meu-espaco.port.ts` & `application/meu-espaco.use-cases.ts`: `GetImportPreview`, `ExecuteVisitorImport`, `SetGuideFavorite`, `GetMeuEspacoDashboard`, `CleanupExpiredVisitors`.
    - `infrastructure/visitor-cookie.service.ts`: atualização de `lastActiveAt`/`expiresAt`, `resolveVisitorActorFromCookieOnly` e `rotateVisitorCookie` após importação.
    - `infrastructure/prisma-meu-espaco.repository.ts` & `in-memory-meu-espaco.repository.ts`: transação com `SELECT ... FOR UPDATE`, verificação de `dataVersion` (`409` se obsoleta), bloqueio de reimportação em outra conta (`409`), reatribuição de tentativas preservando `createdAt`, recálculo de `attemptOrder`, `ExerciseCompletion` e `UserProgress` (inclusive guias arquivados), deduplicação de `LearningEvent`, replay idempotente via `receiptJson` + `previewTokenHash`, favoritos idempotentes e `cleanupExpiredVisitors`.
    - `presentation/meu-espaco.dto.ts`, `meu-espaco.controller.ts` (`GET /api/v1/me/space`, `GET /api/v1/me/import-preview`, `POST /api/v1/me/imports`, `PUT/DELETE /api/v1/me/favorites/guides/:slug`, com `Cache-Control: no-store`) e extensão retrocompatível de `GET /api/v1/me/progress` (`totals` e `nextActivity`).
  - **Contratos & Frontend (`packages/contracts/`, `apps/web/`):**
    - `packages/contracts/src/public.ts`, `index.ts`, `openapi.json`, `api-schema.ts`: contratos e métodos tipados do Meu Espaço.
    - `apps/web/src/lib/navigation.ts`: `meu-espaco` habilitado (`publicEnabled: true`).
    - `apps/web/src/app/meu-espaco/page.tsx` (`force-dynamic`), `src/lib/server-meu-espaco.ts`, `src/components/meu-espaco/MeuEspacoClient.tsx` (blocos na ordem **Continuar**, **Favoritos**, **Concluídos**, aviso de guia arquivado e cartão de prévia/decisão de importação) e `FavoriteGuideButton.tsx` (também integrado em `/academy/[slug]/page.tsx`).
    - `apps/web/src/components/orbyze/AppShell.tsx` (link `"Meu espaço"` no cabeçalho), `apps/web/src/components/account-panel.tsx` (limpeza de cache TanStack Query e `sessionStorage` no logout) e `apps/web/src/lib/proxy-to-api.ts` (suporte a respostas `204 No Content` sem corpo).
  - **Testes:**
    - `apps/api/test/meu-espaco.spec.ts` (unitários).
    - `apps/api/test/meu-espaco.db-spec.ts` (PostgreSQL real: T1, T2 rollback + corrida concorrente, favoritos idempotentes, guia arquivado e cleanup de visitantes expirados).
    - `scripts/e2e-meu-espaco-playwright.mjs` (`pnpm test:e2e:meu-espaco`: fluxo completo em 2 navegadores isolados).

- **Reprodução sintética de falha parcial na importação (T2)**
  - O método `PrismaMeuEspacoRepository.executeImport` aceita `simulateAfterLinkError: true` (exercitado em `apps/api/test/meu-espaco.db-spec.ts`) que lança erro controlado logo após criar `VisitorImport` dentro da transação, validando rollback integral sem deixar vínculo órfão nem alterar tentativas.

- **Comandos executados e evidências**
  - `pnpm.cmd run check:boundaries`: `OK — 442 arquivo(s) verificado(s), nenhuma importação proibida.`
  - `pnpm.cmd --filter @orbyze/api run typecheck` e `pnpm.cmd --filter @orbyze/web run typecheck`: `0` erros (`exitCode: 0`).
  - `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`: contratos OpenAPI sincronizados.
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.config.cjs test/meu-espaco.spec.ts`: **3/3 aprovados**.
  - `pnpm.cmd --filter @orbyze/api exec node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config jest.db.config.cjs --runInBand test/meu-espaco.db-spec.ts`: **3/3 aprovados** (T1 4 tentativas históricas / 2 conclusões / 100%, T2 rollback + corrida concorrente, favoritos + guia arquivado + cleanup).
  - `pnpm.cmd run test:e2e:meu-espaco` (PostgreSQL isolado + API + Next.js + 2 contextos Chromium): **aprovado (`exitCode: 0`)**.

### Etapa 20 — continuação (27/12/2026)

- Lido `docs/operacao/validacao.md`: etapa 19 parcial, com integração, CI e jornadas reais pendentes; mantém decisão de adiar.
- Criado `scripts/operacao/gate-lancamento.mjs`: verifica credenciais e servidor de teste, consulta o banco do projeto para conteúdo de demonstração e conteúdo editorial publicado com revisão identificada, e falha fechado enquanto entrega e recuperação não forem comprovadas. Não substitui revisão humana de fontes. A leitura falha fechado se o banco estiver indisponível.
- `node --test scripts/operacao/gate-lancamento.test.mjs`: 3 testes passaram, incluindo a verificação unitária das duas pendências do T3; T3 integrado continua não executado. Sem banco, o comando de gate retornou bloqueio como esperado. Após restringir as variáveis entregues aos serviços IA, worker e web, `docker compose -f infra/compose.prod.yaml config --quiet` passou com variáveis fictícias.
- `docker info` permanece indisponível. `Start-Service com.docker.service` falhou por falta de acesso ao serviço; nenhum dado externo foi alterado. Ensaio completo, SMTP autenticado e implantação continuam bloqueados conforme `docs/operacao/operacao.md`.

#### Continuação da etapa 16 — transporte interno (ainda incompleta)

- Adicionados `services/ai/app/feed_transport.py` e rota `POST /internal/v1/feeds/parse`, desativada sem `FEED_SERVICE_TOKEN` de pelo menos 32 caracteres. A rota valida segredo independente, HTTPS, DNS público na resolução usada para conexão, redirecionamentos de mesmo domínio, limite de 10 segundos e 2 MB descomprimidos; suporta ETag/Last-Modified, 304 e classificação de falhas.
- Adicionados testes locais de origem proibida, autenticação, 304 e timeout simulado. `uv run ruff check app tests --fix`, `uv run mypy`, `uv run pytest -q`: 23 testes passaram; um aviso de depreciação de dependência. Estes testes não demonstram ainda o cenário integrado de retentativa nem persistência.
- A relação de pendências anterior permanece: não existe ligação do worker à rota, agendamento, autorização/cadastro de fontes, persistência, interface ou reprocessamento. Portanto não há coleta operacional e a etapa não está concluída.

### Etapa 19 — reteste parcial — 2026-12-27

- Docker iniciado e infraestrutura saudável. Corrigido BOM em migração de métricas que impedia aplicar migrações em banco novo. Corrigidos lint sobre saídas Next geradas e concorrência de diretórios Next nos testes de UI e Labs; removida dependência de `networkidle` no cenário responsivo.
- Passaram: lint, tipos, build, testes unitários (Jest 70; Vitest web 24, contratos 6 e worker 3), 11 suítes de integração em PostgreSQL (30 testes), autenticação com Mailpit, Labs anônimo, busca/home (3 cenários), Hub/moderação e UI (8 cenários Chromium/Firefox). A suíte de banco deve ser repetida depois de consolidar a migração de métricas e as outras frentes.
- CI ampliado com navegadores, autenticação e Labs, ainda sem execução remota. Detalhes, resultados anteriores e pendências em `docs/operacao/validacao.md`. A versão continua sem liberação: edição paralela, revisão humana e matriz/gates completos ainda pendentes.
- Reteste adicional de Meu Espaço em banco descartável: importação e retomada/favorito no segundo contexto passaram até o login da conta B, que terminou em timeout; isolamento final não foi comprovado. Detalhes em `docs/operacao/validacao.md`.

### Etapa 18 — continuação — 2026-12-27

- Implementados `/insights`, `/admin/insights`, endpoints `GET /api/v1/insights` e `GET /api/v1/admin/insights`, navegação e contratos OpenAPI. O painel privado exige administrador com e-mail confirmado. As respostas não usam cache; o público não recebe temas com menos de dez participantes nem totais globais.
- As métricas são recalculadas por leitura transacional consistente, resolvendo importações e deduplicando por pessoa/exercício. Tentativas persistidas recompõem conclusões; inícios explícitos são gravados em transação e têm guia, revisão e posição no evento. A importação conserva o início mais antigo. As semanas usam segunda-feira local e `METRICS_TIME_ZONE`, padrão `America/Cuiaba`.
- A migração `202612270018_metrics_exclusions` adiciona classificação explícita de atores de teste, robôs conhecidos ou atividade editorial; editor/admin são excluídos por papel e user agents reconhecíveis são marcados na prática. Há instruções de operação, limitações e consulta SQL reproduzível em `docs/produto/metricas.md` e `docs/produto/consultas-metricas.sql`.
- `pnpm.cmd --filter @orbyze/api run test --runInBand test/pilot-calculations.spec.ts`: **7/7 testes aprovados**, incluindo fronteiras, identidade importada, fuso e base zero.
- `node scripts/test-db-ephemeral.mjs insights.db-spec.ts labs-attempts.db-spec.ts meu-espaco.db-spec.ts`: **3 suítes, 11/11 testes aprovados** em PostgreSQL isolado, incluindo 60/100, 28/40, 12/48, 9/10, importação e autorização. Após inclusão da consulta SQL independente, `node scripts/test-db-ephemeral.mjs insights.db-spec.ts`: **5/5 testes aprovados**, comparando o SQL com a API.
- `pnpm.cmd --filter @orbyze/web exec playwright test -c playwright.insights.config.ts`: **3/3 testes aprovados**, com dados sintéticos por API simulada, incluindo desktop, celular, bloqueio de acesso e base zero. Capturas em `docs/evidencias/capturas/etapa-18/insights-publico.png` e `insights-privado.png`; os números das capturas não são dados reais do piloto.
- `pnpm.cmd contracts:generate` e `pnpm.cmd contracts:check`: aprovados. `pnpm.cmd --filter @orbyze/api run lint`, `pnpm.cmd --filter @orbyze/web run lint`, typecheck da API e web, build da API e build da web (`NEXT_DIST_DIR=.next-insights-build`) aprovados.
- Limitações operacionais: robôs que não se identificam e testes não cadastrados não são detectáveis automaticamente; dados anteriores exigem classificação manual. Eventos antigos sem posição histórica usam o vínculo disponível da revisão e podem não integrar a taxa do segundo caso. Retenção de visitantes pode reduzir o histórico reconstruível. As migrações foram aplicadas somente em bancos efêmeros de teste; o banco de desenvolvimento/produção não foi alterado nesta etapa. Não houve publicação externa.
- Verificação final adicional: `pnpm.cmd check:boundaries` aprovado (1.210 arquivos examinados); lint e typecheck da API aprovados novamente. Os PDFs de produto, identidade e engenharia foram lidos para conferir contexto e escopo do piloto.

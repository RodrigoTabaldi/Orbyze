# Orbyze | Ambiente local, diagnóstico e recuperação

Este guia documenta a infraestrutura local em [infra/compose.yaml](../../infra/compose.yaml), o contrato de saúde da API, as portas e variáveis por processo e os procedimentos para isolar falhas antes de programar.

## Serviços e portas locais

Todas as portas de desenvolvimento são vinculadas exclusivamente a `127.0.0.1`.

| Serviço    | Origem                   |                                     Porta local | Persistência                         | Saúde                                    |
| ---------- | ------------------------ | ----------------------------------------------: | ------------------------------------ | ---------------------------------------- |
| `postgres` | `pgvector/pgvector:pg17` |                                `127.0.0.1:5432` | Volume `orbyze_pg_data`              | `pg_isready` + extensão `vector`         |
| `redis`    | `redis:7.4-alpine`       |                                `127.0.0.1:6379` | Volume `orbyze_redis_data` (AOF)     | `redis-cli ping`                         |
| `mailpit`  | `axllent/mailpit:v1.24`  | `127.0.0.1:1025` (SMTP) / `127.0.0.1:8025` (UI) | Memória local (desenvolvimento)      | `/livez`                                 |
| `web`      | `apps/web` (Next.js)     |                                `127.0.0.1:3000` | Stateless                            | `GET /` e `/dev/diagnostico`             |
| `api`      | `apps/api` (NestJS)      |                                `127.0.0.1:3001` | PostgreSQL + Redis                   | `GET /health/live` e `GET /health/ready` |
| `ai`       | `services/ai` (FastAPI)  |                                `127.0.0.1:8000` | Stateless (sem credenciais do banco) | `GET /health/live` e `GET /health/ready` |

## Variáveis de ambiente por processo

Consulte [.env.example](../../.env.example) para os valores fictícios de desenvolvimento. Provedores pagos de IA (`AI_PROVIDER_ENABLED=false`) e login social (`AUTH_GOOGLE_ENABLED=false`) vêm desativados por padrão.

| Variável                      | Visibilidade | Exigência   | Processos   | Finalidade                                                     |
| ----------------------------- | ------------ | ----------- | ----------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`         | Pública      | Opcional    | Web         | Origem pública do site (altera build)                          |
| `NEXT_PUBLIC_API_URL`         | Pública      | Opcional    | Web         | Origem pública da API no navegador (altera build)              |
| `API_INTERNAL_URL`            | Privada      | Obrigatória | Web         | URL interna da API consumida em SSR/runtime                    |
| `ORBYZE_SHOW_DEV_DIAGNOSTICS` | Privada      | Opcional    | Web         | Habilita `/dev/diagnostico` fora de `development`              |
| `DATABASE_URL`                | Privada      | Obrigatória | API         | Conexão PostgreSQL da conta de execução                        |
| `DATABASE_MIGRATION_URL`      | Privada      | Opcional    | Migrações   | Conexão separada quando migrações usam privilégios maiores     |
| `REDIS_URL`                   | Privada      | Obrigatória | API, Worker | Conexão Redis para filas BullMQ                                |
| `REDIS_KEY_PREFIX`            | Privada      | Obrigatória | API, Worker | Namespace das chaves de fila (`orbyze:dev` vs `orbyze:test:*`) |
| `HEALTH_CHECK_TIMEOUT_MS`     | Privada      | Opcional    | API         | Prazo máximo (ms, até 2000) por sondagem de `/health/ready`    |
| `AI_SERVICE_URL`              | Privada      | Opcional    | API, Worker | Endereço interno do FastAPI                                    |
| `SMTP_HOST` / `SMTP_PORT`     | Privada      | Opcional    | API         | Capturador local Mailpit (`127.0.0.1:1025`)                    |
| `AUTH_GOOGLE_ENABLED`         | Privada      | Opcional    | API         | Login social Google (`false` por padrão)                       |
| `AI_PROVIDER_ENABLED`         | Privada      | Opcional    | API, IA     | Provedor externo de IA (`false` por padrão)                    |
| `AI_PROVIDER_API_KEY`         | Privada      | Opcional    | IA          | Exigida somente quando `AI_PROVIDER_ENABLED=true`              |
| `WORKER_REDIS_RETRY_DELAY_MS` | Privada      | Opcional    | Worker      | Intervalo base de reconexão inicial ao Redis                   |
| `WORKER_REDIS_MAX_RETRIES`    | Privada      | Opcional    | Worker      | Número máximo de tentativas iniciais do worker                 |
| `WORKER_SHUTDOWN_TIMEOUT_MS`  | Privada      | Opcional    | Worker      | Prazo máximo para concluir jobs em curso no `SIGTERM`          |

## Estados exigidos e comportamento degradado

| Endpoint                         |  HTTP | Corpo                                                  | Significado operacional                                 |
| -------------------------------- | ----: | ------------------------------------------------------ | ------------------------------------------------------- |
| `GET /health/live`               | `200` | `{"status":"ok","service":"api"}`                      | Processo NestJS vivo (independente de banco/fila)       |
| `GET /health/ready`              | `200` | `{"status":"ok","database":"up","queue":"up"}`         | Operação normal (leitura e filas disponíveis)           |
| `GET /health/ready`              | `200` | `{"status":"degraded","database":"up","queue":"down"}` | Redis fora: leitura preservada, novas tarefas recusadas |
| `GET /health/ready`              | `503` | `{"status":"unavailable","database":"down"}`           | PostgreSQL fora: leitura indisponível                   |
| `POST /api/v1/jobs` (Redis fora) | `503` | `{"code":"QUEUE_UNAVAILABLE","retryable":true}`        | Fila suspensa temporariamente sem derrubar a API        |

As sondagens de banco e Redis em `GET /health/ready` rodam **em paralelo**, usam o **pool compartilhado** (sem abrir nova conexão por acesso) e respeitam prazo máximo de **2 segundos**.

## Procedimento para isolar falhas por serviço

1. **Verificação rápida antes de programar:**
   - Execute `pnpm env:doctor` (ou `pnpm.cmd env:doctor` no PowerShell). O comando valida presença de configuração **sem imprimir valores** e sonda PostgreSQL+pgvector, Redis e Mailpit em paralelo.
2. **Se `postgres` estiver DOWN:**
   - Rode `pnpm infra:status` e `pnpm infra:logs`.
   - Confirme se a porta `5432` não está ocupada por outra instância local de PostgreSQL.
   - Valide a extensão vetorial com `pnpm db:check-pgvector`.
3. **Se `redis` estiver DOWN:**
   - A API responde `200 {"status":"degraded","database":"up","queue":"down"}` e continua atendendo leituras (`GET /health/read`).
   - Novas tarefas retornam `503 {"code":"QUEUE_UNAVAILABLE","retryable":true}` e o worker aguarda o Redis com backoff exponencial.
   - Restaure o container (`docker compose -f infra/compose.yaml start redis` ou `pnpm infra:up`) e confirme o retorno automático para `{"status":"ok","database":"up","queue":"up"}` sem reiniciar a API.
4. **Se o `worker` não iniciar:**
   - A API continua atendendo leituras normalmente. Rode `pnpm worker:check` para validar código/contratos em memória e cheque `REDIS_URL` no processo do worker.
5. **Se a API recusar inicialização por configuração:**
   - A mensagem indica **apenas o nome da variável ausente/inválida** (ex.: `DATABASE_URL`) sem expor valores. Compare com `.env.example`.
6. **Recuperação após reinício sem perda de dados:**
   - Use `pnpm infra:down` (sem `-v`) e `pnpm infra:up`. Os volumes nomeados `orbyze_pg_data` e `orbyze_redis_data` preservam integralmente os registros gravados.

## Isolamento de testes e trava de limpeza

- O banco de desenvolvimento (`orbyze_dev`) é separado dos bancos de teste (`orbyze_test` ou `orbyze_test_<runId>`), assim como os prefixos de fila (`orbyze:dev` vs `orbyze:test:<runId>`).
- O comando `pnpm test:cleanup` possui trava de segurança em `scripts/test-cleanup.mjs`: rejeita qualquer banco sem o sufixo `_test`, rejeita prefixos fora de `orbyze:test:*` e bloqueia hosts não locais ou `NODE_ENV=production`.

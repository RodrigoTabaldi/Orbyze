# Orbyze

**Tudo sobre inteligência artificial, em um só lugar.**

A Orbyze é uma plataforma em português que conecta notícias, conceitos, aprendizagem, ferramentas e comunidade. Este repositório contém o monorepo funcional do MVP e sua documentação de produto, engenharia e operação.

## Comece por aqui

- [Visão geral do produto, estado atual e roteiro](projeto/PROJETO.md)
- [Contexto do produto e regras editoriais](projeto/contexto/CONTEXTO.md)
- [Índice de documentação, identidade e materiais de referência](projeto/README.md)
- [Fase atual do projeto e próximos bloqueios](projeto/operacao/estado-atual.md)
- [Acompanhamento do MVP e bloqueios conhecidos](projeto/operacao/mvp-acompanhamento.md)
- [Instruções para desenvolvimento local](#instalação-infraestrutura-ci-local-e-encerramento)

## Estado do MVP

O produto e os serviços principais estão implementados e têm verificações automatizadas. O projeto está em **estabilização pré-publicação** e o MVP ainda não está liberado: a coleta automática do Radar, a validação final e configurações reais de produção seguem pendentes. Veja a [fase atual](projeto/operacao/estado-atual.md) e o [registro detalhado](projeto/operacao/mvp-acompanhamento.md).

## Estrutura do repositório

```text
Orbyze/
├── .github/workflows/ci.yml # Integração contínua (banco/fila efêmeros, lockfiles fixos)
├── .vscode/                 # Oculta dependências e saídas geradas no Explorer
├── infra/
│   ├── compose.yaml         # PostgreSQL+pgvector, Redis e Mailpit (volumes nomeados)
│   └── postgres/init/       # Inicialização da extensão pgvector
├── apps/
│   ├── api/                 # Backend NestJS (:3001, /health/live, /health/ready)
│   ├── web/                 # Frontend Next.js + React + TypeScript + Tailwind (:3000)
│   └── worker/              # Worker BullMQ (backoff no Redis + shutdown gracioso)
├── packages/
│   ├── config/              # Configurações comuns de TypeScript e ESLint
│   └── contracts/           # Cliente público (@orbyze/contracts) e esquemas de fila (./queues)
├── services/
│   └── ai/                  # Serviço interno Python com FastAPI, Pydantic e uv (:8000)
├── scripts/                 # Scripts portáveis Node.js (Windows e Linux, sem Bash)
├── docs/                    # Documentação agrupada por assunto
│   ├── contexto/            # Visão e contexto do produto
│   ├── engenharia/          # Arquitetura, dados, componentes e ADRs
│   ├── identidade/          # Manual visual e vetores fonte da marca
│   ├── operacao/            # Execução, acompanhamento, validação e produção
│   ├── produto/             # Escopo, Atlas, Radar e métricas
│   ├── evidencias/          # Capturas dos fluxos e testes
│   └── prompts/             # Os 20 prompts históricos de engenharia do MVP
└── turbo.json               # Orquestração de tarefas do monorepo
```

## Pré-requisitos

A instalação local **não exige chaves pagas de IA**.

- **Node.js:** `26.15.1` (fixado em `.node-version` e `.nvmrc`; mínimo `>= 22.12.0`)
- **pnpm:** `12.31.0` (fixado em `packageManager` no `package.json`)
- **Python:** `3.15.3` (compatível com `>= 3.12,< 3.16`, fixado em `services/ai/.python-version`)
- **uv:** `0.14.0` (gerenciador de ambiente e `services/ai/uv.lock`)
- **Docker + Docker Compose:** para infraestrutura local (`postgres`, `redis`, `mailpit`)

## Contrato de execução local

| Comando                   | O que faz                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm setup:local`        | Instala as dependências Python de `services/ai` estritamente a partir de `uv.lock`                  |
| `pnpm infra:up`           | Sobe PostgreSQL+pgvector (`:5432`), Redis (`:6379`) e Mailpit (`:1025`/`:8025`) aguardando saúde    |
| `pnpm infra:down`         | Encerra os containers locais **sem apagar volumes/dados**                                           |
| `pnpm infra:logs`         | Exibe os logs recentes dos serviços de `infra/compose.yaml`                                         |
| `pnpm env:doctor`         | Valida configuração e sonda PostgreSQL, Redis e Mailpit sem imprimir valores                        |
| `pnpm db:check-pgvector`  | Confirma disponibilidade e ativação da extensão `vector` no PostgreSQL                              |
| `pnpm db:generate`        | Gera o Prisma Client em `apps/api` a partir de `apps/api/prisma/schema.prisma`                      |
| `pnpm db:migrate:deploy`  | Aplica migrações incrementais do Prisma usando `DATABASE_MIGRATION_URL` ou `DATABASE_URL`           |
| `pnpm db:seed`            | Executa a carga transacional repetível de demonstração (bloqueada em produção)                      |
| `pnpm db:verify`          | Executa a consulta SQL de verificação de contagens e integridade referencial pós-carga              |
| `pnpm admin:bootstrap`    | Cria/promove com segurança o primeiro administrador sem senha padrão (solicita senha sem eco/stdin) |
| `pnpm test:db`            | Executa a suíte de integração contra PostgreSQL real (integridade, Better Auth, matriz e T1–T3)     |
| `pnpm test:e2e:auth`      | Executa T1 (Mailpit), T2 (dois contextos Playwright) e T3 contra Web, API, PostgreSQL e Mailpit     |
| `pnpm dev`                | Inicia Web (`:3000`), API (`:3001`) e IA (`:8000`) com logs prefixados e gravados em `.logs/`       |
| `pnpm worker:check`       | Valida o carregamento do BullMQ e dos contratos de fila sem consumir filas                          |
| `pnpm contracts:generate` | Exporta o OpenAPI do NestJS (sem DB/Redis) e regenera os tipos em `packages/contracts`              |
| `pnpm contracts:check`    | Valida em diretório temporário que `openapi.json` e o cliente TS estão sincronizados                |
| `pnpm check`              | Valida fronteiras, travas de limpeza, contratos OpenAPI, formatação, lint, tipos e testes TS/Python |
| `pnpm build`              | Compila artefatos de produção (`web`, `api`, `worker`, `contracts`) e valida imports Python         |
| `pnpm ci:local`           | Executa o equivalente local do pipeline do GitHub Actions em banco e fila efêmeros                  |
| `pnpm test:cleanup`       | Remove bancos `_test` e prefixos `orbyze:test:*` com trava de segurança                             |

## Instalação, infraestrutura, CI local e encerramento

### Windows (PowerShell ou Prompt de Comando)

> **Nota para PowerShell:** se a política de execução do Windows bloquear `pnpm.ps1`, use `pnpm.cmd` no lugar de `pnpm` ou execute os comandos pelo Prompt de Comando (`cmd`).

```powershell
# 1. Instalar dependências Node e Python a partir dos lockfiles
pnpm.cmd install --frozen-lockfile
pnpm.cmd setup:local

# 2. (Opcional) Copiar variáveis fictícias de desenvolvimento
Copy-Item .env.example .env

# 3. Subir infraestrutura local (PostgreSQL+pgvector, Redis, Mailpit)
pnpm.cmd infra:up

# 4. Ver status/logs e validar saúde das dependências (sem imprimir variáveis)
pnpm.cmd env:doctor
pnpm.cmd infra:logs

# 5. Executar o equivalente local completo do CI
pnpm.cmd ci:local

# 6. Iniciar Web (:3000), API (:3001) e IA (:8000)
pnpm.cmd dev

# 7. Encerrar infraestrutura preservando os volumes/dados
pnpm.cmd infra:down
```

### Linux

```bash
# 1. Instalar dependências Node e Python a partir dos lockfiles
pnpm install --frozen-lockfile
pnpm setup:local

# 2. (Opcional) Copiar variáveis fictícias de desenvolvimento
cp .env.example .env

# 3. Subir infraestrutura local (PostgreSQL+pgvector, Redis, Mailpit)
pnpm infra:up

# 4. Ver status/logs e validar saúde das dependências (sem imprimir variáveis)
pnpm env:doctor
pnpm infra:logs

# 5. Executar o equivalente local completo do CI
pnpm ci:local

# 6. Iniciar Web (:3000), API (:3001) e IA (:8000)
pnpm dev

# 7. Encerrar infraestrutura preservando os volumes/dados
pnpm infra:down
```

Para encerrar os processos iniciados por `pnpm dev`, pressione `Ctrl+C` (ou envie `SIGTERM`). Para detalhes sobre portas, classificação das variáveis, comportamento degradado e isolamento de falhas, consulte [projeto/operacao/ambiente-local.md](projeto/operacao/ambiente-local.md).

## Criação segura do primeiro administrador (sem senha padrão)

Nunca existe senha padrão em código ou documentação. Para criar o primeiro administrador verificado (gravando auditoria `BOOTSTRAP_FIRST_ADMIN` sem expor credenciais):

```powershell
# PowerShell / terminal interativo (solicita a senha >= 10 caracteres sem eco)
pnpm.cmd admin:bootstrap -- --email admin@seu-dominio.com --name "Nome da Pessoa Admin"

# Modo não interativo via stdin (ex.: CI ou automação segura)
"SuaSenhaUnicaSegura!2026" | pnpm.cmd admin:bootstrap -- --email admin@seu-dominio.com --name "Nome Admin" --password-stdin
```

Se já existir ao menos um administrador, o comando recusa sobrescrita acidental, exigindo `--promote-existing` de forma explícita.

## Rotas verificáveis

- `http://127.0.0.1:3000` — Página inicial da Orbyze (sem chamadas de rede em build)
- `http://127.0.0.1:3000/entrar` — Entrada com e-mail/senha, retorno seguro e Google oculto quando desativado
- `http://127.0.0.1:3000/cadastro` — Cadastro público (papel fixo `member`), e-mail mascarado e reenvio com cooldown
- `http://127.0.0.1:3000/conta` — Perfil autenticado, edição exclusiva de `displayName`, preservação de rascunho local se sessão expirar e saída com revogação
- `http://127.0.0.1:3000/conta/verificar-email` — Confirmação de e-mail de uso único
- `http://127.0.0.1:3000/recuperar-senha` e `/redefinir-senha` — Recuperação sem enumeração de contas e redefinição de uso único revogando sessões anteriores
- `http://127.0.0.1:3000/dev/diagnostico` — Diagnóstico local de `/health/live` e `/health/ready` via `API_INTERNAL_URL` (exclusivo de desenvolvimento)
- `http://127.0.0.1:3000/dev/artigos` — Listagem de artigos consumindo `GET /api/v1/articles` pelo cliente gerado `@orbyze/contracts` (exclusivo de desenvolvimento)
- `http://127.0.0.1:3001/api/auth/*` — Manipulador oficial do Better Auth
- `http://127.0.0.1:3001/api/v1/me` — Identidade ativa (`GET`) e atualização de `displayName` (`PATCH`)
- `http://127.0.0.1:3001/api/v1/articles` — Listagem paginada de artigos publicados (cursor opaco, datas em UTC)
- `http://127.0.0.1:3001/health/live` — Saúde do processo NestJS (`200 {"status":"ok","service":"api"}`)
- `http://127.0.0.1:3001/health/ready` — Prontidão com sondagem paralela de PostgreSQL e Redis (`200 ok`, `200 degraded` ou `503 unavailable`)
- `http://127.0.0.1:3001/health/read` — Sondagem de leitura direta no PostgreSQL (permanece `200` se Redis cair)
- `http://127.0.0.1:8000/health/live` e `/health/ready` — Saúde e prontidão do serviço FastAPI
- `http://127.0.0.1:8025` — Interface web local do Mailpit (capturador de e-mails)

# ADR 001 — Arquitetura da base do monorepo Orbyze

- **Status:** Aceita
- **Data:** 2026-12-27
- **Etapa:** 01 · Base do repositório

## Contexto

A Orbyze é uma plataforma em português que reúne sete áreas conectadas — Radar, Atlas, Academy, Labs, Tools, Hub e Insights — com foco em clareza editorial, fontes verificáveis e prática com correção imediata sem depender de provedores pagos de IA no piloto.

Para evoluir o MVP em 20 etapas incrementais com segurança, previsibilidade e baixo atrito operacional, o repositório precisa de fronteiras explícitas entre interface, regras de negócio, processamento assíncrono e automação Python.

## Percurso de dados e fronteiras

```text
+------------+        HTTP/SSR        +-------------------+
|  Navegador | ---------------------> |  Next.js (Web)    |
|            | <--------------------- |  apps/web :3000   |
+------------+                        +---------+---------+
                                                |
                                                | HTTP interno (API_INTERNAL_URL)
                                                | somente via @orbyze/contracts (público)
                                                v
                                      +-------------------+
                                      |   NestJS (API)    |
                                      |   apps/api :3001  |
                                      +---+-----------+---+
                                          |           |
              +---------------------------+           +------------------------+
              | Prisma (Etapa 04+)                    | Redis / BullMQ         |
              v                                       | (@orbyze/contracts/    |
   +---------------------+                            |  queues)               |
   | PostgreSQL +        |                            v                        |
   | pgvector            |                 +---------------------+             |
   +---------------------+                 | Worker BullMQ       |             |
                                           | apps/worker         |             |
                                           +----------+----------+             |
                                                      |                        |
                                                      | HTTP interno           | HTTP interno
                                                      | (coleta RSS/Atom)      | (tutor opcional)
                                                      v                        v
                                           +-------------------------------------+
                                           |      FastAPI + Pydantic (IA)        |
                                           |      services/ai :8000              |
                                           |  (sem acesso direto ao banco)       |
                                           +-------------------------------------+
```

### Regras de fronteira entre pacotes

1. `apps/web` importa exclusivamente o cliente público (`@orbyze/contracts` / `@orbyze/contracts/public`) e componentes de interface. Nunca importa `@orbyze/contracts/queues`, `apps/api`, `apps/worker` ou `services/ai`.
2. `apps/api` e `apps/worker` podem compartilhar esquemas de fila via `@orbyze/contracts/queues`, mas nunca importam código ou instâncias HTTP um do outro.
3. `packages/*` não podem depender de nenhum diretório em `apps/*` ou `services/*`.
4. Essas fronteiras são verificadas automaticamente em `pnpm check` por `scripts/check-boundaries.mjs` e por regras `no-restricted-imports` no ESLint.

## Por que as regras de produto ficam no NestJS

O backend em `apps/api` adota um **monólito modular com Clean Architecture** (organizado nas próximas etapas em identidade, editorial, aprendizagem, catálogo, comunidade, busca e métricas):

- **Fonte única de verdade e consistência transacional:** publicação de revisões imutáveis, correção determinística de exercícios com idempotência, importação de progresso visitante para conta autenticada, moderação e métricas dependem de transações únicas no PostgreSQL via Prisma.
- **Segurança e autorização centralizadas:** resolução de sessão (Better Auth na etapa 05), verificação de papéis (membro, editor, moderador, administrador), proteção de gabaritos privados e auditoria ficam em um único limite confiável.
- **Menor sobrecarga operacional no piloto:** um único processo de API modular simplifica testes de integração (Jest + Supertest), observabilidade, deploy em VPS e evolução de esquema, sem o custo de coordenação distribuída de microsserviços.
- **Funcionamento sem IA externa:** leitura, busca, comparação de ferramentas e correção de exercícios por gabarito revisado permanecem 100% operacionais no NestJS mesmo se o serviço Python estiver indisponível.

## Por que Python fica restrito à coleta e ao tutor

O serviço `services/ai` (FastAPI + Pydantic + `uv`) é mantido como serviço interno especializado em duas responsabilidades bem delimitadas:

1. **Coleta e normalização de feeds RSS/Atom (Etapa 16):** aproveita o ecossistema maduro de parsing e validação em Python, executando busca restrita por lista de domínios aprovados e devolvendo apenas metadados estruturados ao NestJS (que persiste sugestões e exige revisão humana antes de publicar).
2. **Tutor contextual opcional e geração de embeddings (Etapa 17):** isola bibliotecas de processamento de texto/IA e chamadas opcionais a provedores externos.

Restrições explícitas:

- `services/ai` **não** recebe credenciais do PostgreSQL nem escreve diretamente no banco.
- `services/ai` **não** avalia acertos de exercícios e **não** recebe gabaritos privados ou dados de conta.
- Se `services/ai` cair ou for desligado, `apps/web` e `apps/api` continuam respondendo normalmente (verificado no caso de aceite T2).

## Versionamento e evolução dos contratos

- O pacote `@orbyze/contracts` é versionado com SemVer (`0.1.0` na etapa 01) e dividido em dois pontos de entrada:
  - `@orbyze/contracts` (e `@orbyze/contracts/public`): tipos e cliente HTTP público consumidos por `apps/web` e testes.
  - `@orbyze/contracts/queues`: nomes de fila e esquemas Zod compartilhados exclusivamente entre `apps/api` e `apps/worker`.
- A partir da Etapa 03, o NestJS exportará o esquema OpenAPI (`/api/v1/...`), o cliente TypeScript será gerado dentro de `packages/contracts` e o CI validará divergências entre o contrato da API e o cliente versionado.
- Mudanças incompatíveis exigem nova versão de prefixo de rota (`/api/v2`) ou período de compatibilidade explícito documentado no diário de execução.

## Tarefas determinísticas com cache vs. tarefas persistentes

No `turbo.json`:

- **Tarefas determinísticas (com cache habilitado):**
  - `build`: compila pacotes e artefatos de produção (`dist/**`, `.next/**`, excluindo `.next/cache/**`). Depende de `^build`.
  - `lint`: executa ESLint por pacote.
  - `typecheck`: executa `tsc --noEmit` por pacote.
  - `test`: executa testes unitários e de integração (Vitest/Jest/Supertest) por pacote.
- **Tarefas persistentes (sem cache):**
  - `dev`: `cache: false`, `persistent: true`. A inicialização coordenada de web (`:3000`), API (`:3001`) e IA (`:8000`) com logs separados é feita pelo script portável `scripts/dev.mjs` (`pnpm dev`).

## Variáveis de ambiente e impacto na compilação

Nenhuma chamada de rede é necessária durante `pnpm build`.

- **Variáveis que alteram o resultado da compilação (incluídas em `turbo.json` -> `tasks.build.env`):**
  - `NEXT_PUBLIC_APP_URL`: origem pública opcional incorporada no bundle do navegador.
  - `NEXT_PUBLIC_API_URL`: URL pública opcional da API para chamadas originadas no navegador (quando aplicável nas próximas etapas).
- **Variáveis estritamente de runtime (em `globalPassThroughEnv`, não invalidam build):**
  - `API_INTERNAL_URL`: endereço interno da API lido pelo Next.js durante a requisição (padrão local `http://127.0.0.1:3001`).
  - `AI_SERVICE_URL`: endereço interno do FastAPI (padrão local `http://127.0.0.1:8000`).
  - `PORT`, `WEB_PORT`, `API_PORT`, `AI_PORT`: portas de execução local dos processos.
  - `ORBYZE_SHOW_DEV_DIAGNOSTICS`: habilitação explícita da tela `/dev/diagnostico` fora de `NODE_ENV=development` (desativada por padrão em produção).

## Preservação de materiais anteriores

Antes da Etapa 01, o repositório continha apenas a documentação de produto, identidade, engenharia, marca e os 20 prompts. Nenhum arquivo pré-existente foi movido ou removido:

| Material preservado                                                                            | Função no monorepo                                                                        |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `docs/contexto/CONTEXTO.md` e `PROJETO.md`                                                     | Visão de produto e roteiro oficial na raiz                                                |
| `docs/produto/Produto.pdf`, `docs/identidade/Identidade.pdf`, `docs/engenharia/Engenharia.pdf` | Referências canônicas inalteradas                                                         |
| `docs/identidade/marca/Orbyze*.svg`                                                            | Vetores originais preservados; copiados como assets estáticos em `apps/web/public/brand/` |
| `docs/prompts/01..20_*.md`                                                                          | Roteiro das 20 etapas preservado                                                          |
| `docs/operacao/execucao.md`                                                                    | Integrado e atualizado com as diretrizes operacionais e o registro da Etapa 01            |

# AGENTS.md — Orbyze

Leia este arquivo antes de qualquer alteração. Não execute ou declare pronto o que não foi verificado.

## 1. Contexto e objetivo do produto

**Orbyze** — _"Tudo sobre inteligência artificial, em um só lugar."_
Plataforma em português que conecta notícias, conceitos, aulas, ferramentas, prática e comunidade em 7 áreas integradas por busca única:

- **Radar** (notícias/artigos com fontes) · **Atlas** (mapa de conceitos) · **Academy** (guias/trilhas)
- **Tools** (catálogo e comparação) · **Labs** (exercícios com correção local sem IA paga)
- **Hub** (discussões moderadas) · **Insights** (métricas públicas e internas)

Ideia central: o visitante pode entrar por qualquer área, praticar no Labs sem cadastro e importar o progresso ao criar conta.
Detalhes completos (leia apenas sob demanda): `projeto/contexto/CONTEXTO.md`, `projeto/produto/Produto.pdf` e `projeto/operacao/estado-atual.md`.

## 2. Mapa do repositório

- `projeto/` — Contexto, Raio X (`produto/`), identidade visual (`identidade/`), engenharia, operação e evidências.
- `plataforma/apps/` — `web` (Next.js/React/Tailwind), `api` (NestJS + Prisma/PostgreSQL), `worker` (BullMQ/Redis).
- `plataforma/packages/` — `config` (TS/ESLint) e `contracts` (OpenAPI + cliente TS compartilhado).
- `plataforma/services/ai/` — Serviço Python (FastAPI + uv) para coleta e tutor opcional.
- `ops/` — `infra/` (Docker Compose, Nginx, Postgres+pgvector, produção) e `scripts/` (automação Node.js).

## 3. Arquitetura e regras técnicas

- **API (`plataforma/apps/api`):** monólito modular com **Clean Architecture** (`domain` e `application` livres de NestJS/Prisma/Redis/BullMQ).
- **Fronteiras:** `web` só consome `api` via `@orbyze/contracts`; `api` e `worker` compartilham apenas `@orbyze/contracts/queues`.
- **Modo local/degradado:** leitura e correção devem funcionar sem provedor externo de IA pago.
- **Identidade visual:** preto e branco orbital, `Liberation Sans` e `Source Code Pro` (`projeto/identidade/Identidade.pdf`).

## 4. Trabalho paralelo entre múltiplos agentes (anti-conflito)

Vários agentes podem atuar no repositório ao mesmo tempo:

1. Antes de editar, rode `git status -s` e trabalhe estritamente dentro do escopo da sua tarefa.
2. **Nunca** reverta, apague ou sobrescreva alterações de outros arquivos que não sejam seus.
3. Se encontrar conflito ou mudança inesperada em arquivo compartilhado (`package.json`, `schema.prisma`, `contracts`), pare e alinhe antes de sobrescrever.
4. Prefira alterações pequenas, locais e desacopladas.

## 5. Cibersegurança obrigatória

- Nunca exponha, imprima ou versione segredos, tokens, senhas ou `.env` reais (nem senhas padrão em seed/admin).
- Valide e sanitize toda entrada na borda (`DTOs`/schemas); respeite autenticação, autorização (`RequireOperation`), proteção CSRF e isolamento entre contas.
- Nunca contorne verificações de permissão, rate limit ou travas de segurança (`test-cleanup`).
- Mantenha `plataforma/services/ai` sem credenciais diretas do banco de dados.

## 6. Testes e validação após desenvolver

Sempre valide após a última edição (nunca apenas por leitura):

- **Obrigatório em toda mudança:** `pnpm check` (fronteiras, contratos OpenAPI, Prettier, lint, typecheck, testes TS e Python).
- **Se mexer em banco/auth/API:** `pnpm test:db`.
- **Se mexer em UI/fluxos:** E2E correspondente (`pnpm test:e2e:auth`, `labs`, `hub`, `search-home`, `meu-espaco`).
- **Se mexer em build/contratos:** `pnpm contracts:check` e `pnpm build`.

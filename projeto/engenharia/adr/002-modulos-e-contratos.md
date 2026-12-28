# ADR 002 — Monólito modular, Clean Architecture e contrato OpenAPI

- **Status:** Aceita
- **Data:** 2026-12-27
- **Etapa:** 03 · Módulos e contrato da API

## Organização modular em `apps/api/src/modules`

O backend NestJS é organizado em seis módulos de responsabilidade explícita:

| Módulo      | Responsabilidade principal                                |
| ----------- | --------------------------------------------------------- |
| `identity`  | Contas, sessões, papéis e auditoria de permissões         |
| `editorial` | Artigos, conceitos, revisões publicadas e fluxo editorial |
| `learning`  | Guias, aulas, exercícios, tentativas e retomada           |
| `catalog`   | Ferramentas, comparação e calculadora de consumo          |
| `community` | Discussões do Hub, comentários, denúncias e moderação     |
| `metrics`   | Coleta de eventos analíticos e agregados do Insights      |

### Responsabilidades por camada (Clean Architecture)

Dentro de cada módulo (`apps/api/src/modules/<modulo>/`):

1. **`domain/`** — Entidades, invariantes e ordenações de negócio em TypeScript puro. Livre de `@nestjs/*`, `@prisma/*`, `pg`, `ioredis` e `bullmq`.
2. **`application/`** — Casos de uso (ex.: `ListPublishedArticles`) e portas/interfaces de leitura e escrita (ex.: `ArticleReader`). Depende apenas de `domain/` e é testável sem inicializar o NestJS.
3. **`infrastructure/`** — Adaptadores concretos substituíveis (ex.: `InMemoryArticleReader`, e na Etapa 04 os repositórios Prisma) e tokens de injeção de dependência.
4. **`presentation/`** — Controllers HTTP, validação de formato de entrada, DTOs decorados com OpenAPI e projeção explícita de resposta. Nenhuma entidade de domínio atravessa diretamente o limite HTTP.

Essas fronteiras são verificadas automaticamente em `pnpm check` por `scripts/check-boundaries.mjs`.

## Como adicionar um novo módulo sem criar dependência circular

1. **Crie o diretório** `apps/api/src/modules/<novo-modulo>/` com as quatro subpastas (`domain`, `application`, `infrastructure`, `presentation`) e `<novo-modulo>.module.ts`.
2. **Exporte apenas o contrato mínimo:** no `exports` do módulo NestJS, exponha somente o caso de uso ou a porta de leitura de que outros módulos realmente precisam — nunca repositórios internos nem controllers.
3. **Nunca importe `infrastructure/` ou `presentation/` de outro módulo:** se o módulo B precisa consultar algo do módulo A, B importa `AModule` e consome apenas a interface/caso de uso exportado por A (ou define sua própria porta em `B/application/` satisfeita por um adaptador).
4. **Quebre ciclos de dependência por direção única ou eventos:**
   - Mantenha um grafo acíclico entre módulos (ex.: `editorial` não importa `community`; `community` consulta apenas a porta pública de `editorial` para validar se o artigo existe e está publicado).
   - Quando dois módulos precisarem reagir a mudanças um do outro (como indexação de busca ou métricas após publicação), publique um evento durável (Etapas 07/15/18) em vez de criar importação mútua entre módulos.
   - Nunca recorra a `forwardRef()` para mascarar dependência circular entre domínios.
5. **Registre o módulo em `AppModule`** e valide com `pnpm check:boundaries`.

## Contrato OpenAPI e geração do cliente em `packages/contracts`

- **Exportação sem infraestrutura:** `apps/api/src/openapi/export-openapi.ts` gera `packages/contracts/openapi.json` usando `DocumentBuilder` e `SwaggerModule.createDocument` com sondagens noop, sem exigir PostgreSQL ou Redis ligados.
- **Regeneração oficial:** execute `pnpm contracts:generate` (ou `pnpm.cmd contracts:generate` no PowerShell) sempre que alterar rotas, DTOs ou respostas da API. Isso atualiza:
  - `packages/contracts/openapi.json`
  - `packages/contracts/src/generated/api-schema.ts`
- **Verificação de divergência (drift) no CI:** `pnpm contracts:check` (incluído em `pnpm check`, `pnpm ci:local` e `.github/workflows/ci.yml`) regenera o esquema e os tipos em um diretório temporário e falha com código diferente de zero se houver qualquer diferença em relação aos arquivos versionados.
- **Zero duplicação no frontend:** `apps/web` importa os tipos e `createOrbyzePublicClient` exclusivamente de `@orbyze/contracts`.

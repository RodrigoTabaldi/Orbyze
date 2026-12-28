# Orbyze | Modelo de dados, migrações e integridade

Este documento define o esquema relacional PostgreSQL + Prisma + `pgvector` da Orbyze (Etapa 04), projetado para conectar as sete áreas do produto (**Radar, Atlas, Academy, Labs, Tools, Hub e Insights**) preservando revisões editoriais imutáveis e o histórico integral de aprendizagem.

---

## 1. Princípios estruturais do modelo

1. **Identidade estável de conteúdo (`Content`) + revisões imutáveis (`ContentRevision`):**
   - Todo item editorial ou de catálogo (`ARTICLE`, `CONCEPT`, `GUIDE`, `EXERCISE`, `TOOL`) possui uma raiz `Content` com `id` estável e ordenável, `kind`, `slug` único por tipo, `topicId`, `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `publishedAt` (UTC) e duas referências explícitas e separadas:
     - `publishedRevisionId`: aponta para a revisão pública vigente;
     - `draftRevisionId`: aponta para o rascunho atualmente em edição.
   - Cada edição gera uma nova linha imutável em `ContentRevision` com `number` sequencial (`1, 2, 3...`), `authorId`, `createdAt` (`timestamptz`) e payload validado por tipo.
   - **Garantia no banco:** FKs compostas `(id, published_revision_id) -> content_revisions(content_id, id)` e `(id, draft_revision_id) -> content_revisions(content_id, id)` impedem no PostgreSQL que um conteúdo A referencie uma revisão pertencente ao conteúdo B.
   - **Promoção transacional:** promover um rascunho a publicado ocorre sempre dentro de uma transação única (`$transaction`), atualizando `publishedRevisionId`, `status = PUBLISHED` e `publishedAt` sem jamais alterar revisões anteriores.

2. **Preservação do histórico de aprendizagem sem exclusão em cascata:**
   - Toda tentativa (`Attempt`) referencia diretamente `exerciseRevisionId` (além de `exerciseContentId` via FK composta `(exercise_content_id, exercise_revision_id) -> content_revisions(content_id, id)`).
   - Quando um editor publica a revisão 2 de um exercício com novas alternativas ou justificativa, todas as tentativas feitas na revisão 1 permanecem associadas à revisão 1 (e ao seu gabarito/explicação originais).
   - Nenhuma tabela de histórico de aprendizagem (`Attempt`, `UserProgress`, `Favorite`, `Actor`, `VisitorImport`, `ContentRevision`, `ExerciseRevision`, `ExerciseAnswerKey`) utiliza `ON DELETE CASCADE`; todas usam `ON DELETE RESTRICT`.

3. **Separação estrita de gabaritos privados (`ExerciseAnswerKey`):**
   - As opções apresentadas ao aluno ficam em `ExerciseRevision.optionsJson`.
   - O gabarito oficial (`correctOptionId`, `explanationMarkdown`, `rubricJson`) fica isolado na tabela `ExerciseAnswerKey` (1:1 com `ExerciseRevision`) e **nunca** é incluído em projeções públicas retornadas ao navegador — inclusive ao serializar relações aninhadas de `Guide -> GuideExercise -> ExerciseRevision`.

4. **Identidade compatível com Better Auth + `Actor` de origem única:**
   - As tabelas `user`, `session`, `account` e `verification` seguem o contrato esperado pelo Better Auth (Etapa 05).
   - `Actor` representa a origem estável de tentativas e progresso: ou visitante (`kind = 'VISITOR'`, `visitorTokenHash IS NOT NULL`, `userId IS NULL`) ou conta autenticada (`kind = 'ACCOUNT'`, `userId IS NOT NULL`, `visitorTokenHash IS NULL`). Uma restrição `CHECK` no PostgreSQL garante uma única origem válida por linha.
   - `VisitorImport` registra a importação confirmada de um `sourceActorId` (visitante, `UNIQUE`) para um `targetActorId` (conta), com `CHECK(source_actor_id <> target_actor_id)`, sem jamais apagar as tentativas originais do visitante.

5. **Vetores agnósticos de provedor (`ContentEmbedding` + `pgvector`):**
   - A extensão `vector` é ativada na primeira migração (`CREATE EXTENSION IF NOT EXISTS vector`).
   - A tabela `ContentEmbedding` usa o tipo `vector` **sem dimensão fixa** no DDL, acompanhado de `embeddingModel` e `dimensions`, permitindo trocar ou coexistir modelos locais/externos na Etapa 17 sem reescrever o esquema.

6. **Horários e fuso:**
   - Todas as colunas temporais no PostgreSQL utilizam `TIMESTAMPTZ` (armazenando fuso/UTC com precisão) e todas as APIs serializam datas estritamente em UTC ISO-8601 (`Z`).

---

## 2. Diagrama de relacionamentos (ERD)

```mermaid
erDiagram
  USER ||--o{ SESSION : "possui"
  USER ||--o{ ACCOUNT : "autentica_via"
  USER ||--o| ACTOR : "possui_ator_conta"
  USER ||--o{ CONTENT_REVISION : "autoria"
  USER ||--o{ FAVORITE : "salva_guia"
  USER ||--o{ COMMENT : "publica"
  USER ||--o{ REPORT : "denuncia"

  ACTOR ||--o{ ATTEMPT : "realiza"
  ACTOR ||--o{ USER_PROGRESS : "acompanha"
  ACTOR ||--o| VISITOR_IMPORT : "origem_unica"
  ACTOR ||--o{ VISITOR_IMPORT : "destino_conta"

  TOPIC ||--o{ CONTENT : "classifica"
  CONTENT ||--o{ CONTENT_REVISION : "versiona"
  CONTENT }o--o| CONTENT_REVISION : "publishedRevisionId (FK composta)"
  CONTENT }o--o| CONTENT_REVISION : "draftRevisionId (FK composta)"

  CONTENT_REVISION ||--o| ARTICLE_REVISION : "detalhes_artigo"
  CONTENT_REVISION ||--o| CONCEPT_REVISION : "detalhes_conceito"
  CONTENT_REVISION ||--o| GUIDE_REVISION : "detalhes_guia"
  CONTENT_REVISION ||--o| EXERCISE_REVISION : "detalhes_exercicio"
  CONTENT_REVISION ||--o| TOOL_REVISION : "detalhes_ferramenta"
  CONTENT_REVISION ||--o{ CONTENT_EMBEDDING : "trechos_vetoriais"

  CONTENT ||--o{ CONCEPT_EDGE : "from_concept"
  CONTENT ||--o{ CONCEPT_EDGE : "to_concept"

  GUIDE_REVISION ||--o{ LESSON : "possui_aulas_e_exemplos"
  GUIDE_REVISION ||--o{ GUIDE_EXERCISE : "ordena_exercicios"
  EXERCISE_REVISION ||--o{ GUIDE_EXERCISE : "vinculado_em"
  EXERCISE_REVISION ||--|| EXERCISE_ANSWER_KEY : "gabarito_privado"
  EXERCISE_REVISION ||--o{ ATTEMPT : "preserva_revisao"

  CONTENT ||--o{ FAVORITE : "guia_favoritado"
  CONTENT ||--o{ USER_PROGRESS : "guia_em_progresso"
  CONTENT ||--o{ COMMENT : "discussoes"
  COMMENT ||--o{ COMMENT : "respostas"
  COMMENT ||--o{ REPORT : "denuncias"
```

---

## 3. Tabela de restrições e cobertura de testes

| Tabela               | Restrição                                                                                                                                                                      | Mecanismo                                                              | Cobertura de teste automatizado                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `contents`           | `UNIQUE(kind, slug)`                                                                                                                                                           | Prisma `@@unique` + SQL                                                | `apps/api/test/data-integrity.db.spec.ts` (bloqueio de slug duplicado no mesmo tipo)                                            |
| `contents`           | `INDEX(kind, status, published_at DESC, id DESC)` e `INDEX(kind, status, topic_id, published_at DESC, id DESC)`                                                                | SQL versionado na migração `0002`                                      | `apps/api/test/data-integrity.db.spec.ts` (consulta paginada `GET /api/v1/articles` contra PostgreSQL real)                     |
| `contents`           | `FK (id, published_revision_id) -> content_revisions(content_id, id)` e `FK (id, draft_revision_id) -> content_revisions(content_id, id)`                                      | SQL versionado na migração `0002`                                      | **T3** em `apps/api/test/data-integrity.db.spec.ts` (força conteúdo A -> revisão de B e comprova rejeição sem gravação parcial) |
| `content_revisions`  | `UNIQUE(content_id, number)` e `UNIQUE(content_id, id)`                                                                                                                        | Prisma `@@unique` + SQL                                                | `apps/api/test/data-integrity.db.spec.ts` (rejeição de revisão duplicada + suporte à FK composta)                               |
| `concept_edges`      | `UNIQUE(from_id, to_id, kind)` + `CHECK(from_id <> to_id)`                                                                                                                     | Prisma `@@unique` + SQL `CHECK` na migração `0002`                     | `apps/api/test/data-integrity.db.spec.ts` (rejeita auto-laço `fromId = toId` e aresta duplicada)                                |
| `guide_exercises`    | `UNIQUE(guide_revision_id, position)` + `CHECK(position > 0)` + `UNIQUE(guide_revision_id, exercise_content_id)`                                                               | Prisma `@@unique` + SQL `CHECK` na migração `0002`                     | **T3** em `apps/api/test/data-integrity.db.spec.ts` (rejeita mesma posição duas vezes e `position <= 0`)                        |
| `lessons`            | `UNIQUE(guide_revision_id, position)` + `CHECK(position > 0)`                                                                                                                  | Prisma `@@unique` + SQL `CHECK` na migração `0002`                     | `apps/api/test/data-integrity.db.spec.ts`                                                                                       |
| `actors`             | `CHECK` de origem única (`ACCOUNT` exige `user_id` e `visitor_token_hash IS NULL`; `VISITOR` exige `visitor_token_hash` e `user_id IS NULL`)                                   | SQL `CHECK` na migração `0001`                                         | `apps/api/test/data-integrity.db.spec.ts` (rejeita ator sem origem ou com duas origens simultâneas)                             |
| `visitor_imports`    | `UNIQUE(source_actor_id)` + `CHECK(source_actor_id <> target_actor_id)`                                                                                                        | Prisma `@unique` + SQL `CHECK` na migração `0001`                      | `apps/api/test/data-integrity.db.spec.ts` (origem única sem apagar histórico original)                                          |
| `attempts`           | `UNIQUE(actor_id, idempotency_key)` + `FK exercise_revision_id` (`ON DELETE RESTRICT`) + `FK (exercise_content_id, exercise_revision_id) -> content_revisions(content_id, id)` | Prisma `@@unique` + SQL na migração `0002`                             | **T2** e testes de idempotência/restrição de exclusão em `apps/api/test/data-integrity.db.spec.ts`                              |
| `favorites`          | `UNIQUE(user_id, guide_id)` (`ON DELETE RESTRICT`)                                                                                                                             | Prisma `@@unique` + SQL                                                | `apps/api/test/data-integrity.db.spec.ts` (rejeita favorito duplicado para mesmo usuário e guia)                                |
| `reports`            | `UNIQUE(comment_id, reporter_user_id)`                                                                                                                                         | Prisma `@@unique` + SQL                                                | `apps/api/test/data-integrity.db.spec.ts`                                                                                       |
| `content_embeddings` | Coluna `embedding vector` sem dimensão fixa + `UNIQUE(content_revision_id, chunk_index, embedding_model)`                                                                      | SQL `CREATE EXTENSION IF NOT EXISTS vector` (`0001`) + tabela (`0002`) | `apps/api/test/data-integrity.db.spec.ts` (insere vetores de dimensões distintas na mesma tabela)                               |

---

## 4. Migrações incrementais, reversão segura e evolução do esquema

### Migrações versionadas (`apps/api/prisma/migrations/`)

1. **`202612270001_init_pgvector_and_identity`**: ativa a extensão `vector` (pgvector) e cria `users`, `sessions`, `accounts`, `verifications`, `actors` e `visitor_imports` com `CHECK` constraints de origem única.
2. **`202612270002_core_content_revisions_and_domain`**: cria `topics`, `contents`, `content_revisions`, detalhes por tipo (`article_revisions`, `concept_revisions`, `concept_edges`, `guide_revisions`, `lessons`, `exercise_revisions`, `exercise_answer_keys`, `guide_exercises`, `tool_revisions`), `content_embeddings`, `attempts`, `favorites`, `user_progress`, `comments`, `reports`, FKs compostas de pertencimento de revisão, índices compostos `DESC` e políticas `ON DELETE RESTRICT`.
3. **`202612270003_identity_roles_and_audit_logs`**: adiciona `user_roles` (papéis explícitos combináveis `MEMBER`, `EDITOR`, `MODERATOR`, `ADMIN` com retroalimentação a partir de `users.role`, mantendo `users.role` por Expand-and-Contract) e `audit_logs` (trilha imutável de alterações administrativas registrando ator, alvo, papéis anteriores/novos e `requestId`, sem armazenar tokens ou senhas).

### Como reverter uma versão da aplicação sem apagar dados

Nunca execute `prisma migrate reset` ou `DROP TABLE`/`DROP COLUMN` em produção para desfazer um deploy. O protocolo obrigatório da Orbyze é **Expand-and-Contract**:

1. **Fase 1 — Expandir (compatível com a versão atual e a nova):**
   - Adicione novas tabelas, colunas nulas/com `DEFAULT` e índices novos via migração incremental (`pnpm db:migrate:deploy`).
   - A versão anterior da aplicação continua funcionando sem erro porque ignora colunas/tabelas novas.
2. **Fase 2 — Reverter apenas o binário da aplicação em caso de incidente:**
   - Caso a nova release da API/Web apresente falha após o deploy, faça rollback somente do container/imagem da aplicação para a versão anterior.
   - **Nenhuma migração aditiva precisa ser revertida** e **nenhum dado gravado (como tentativas ou comentários) é perdido**.
3. **Fase 3 — Contrair (somente após estabilização completa):**
   - Somente após confirmar que nenhuma instância em execução lê colunas antigas e após backup validado (`pg_dump`), crie uma migração separada de limpeza.

### Como ampliar o esquema nas próximas etapas (05–18)

- **Etapa 05 (Contas e sessões):** reutilize `users`, `sessions`, `accounts`, `verifications`, `actors` e `visitor_imports`; se precisar de auditoria administrativa, adicione a tabela `audit_logs` em nova migração incremental (`0003_*`).
- **Etapas 07–14 (Editorial, Radar, Atlas, Academy, Labs, Tools, Hub):** todas as entidades centrais já existem; novos metadados opcionais entram como colunas nulas em tabelas `*_revisions` ou em novas tabelas auxiliares, mantendo revisões anteriores legíveis.
- **Etapas 16–18 (Coleta Python, Tutor com fontes e Insights):**
  - Coleta RSS adiciona `feed_sources` e `pauta_suggestions` sem alterar `contents`.
  - Tutor popula `content_embeddings` usando o modelo escolhido no momento (sem recriar a coluna `vector`).
  - Insights adiciona `analytics_events` / visões materializadas preservando os índices de leitura atuais.

---

## 5. Massa de demonstração determinística (`seed`)

O manifesto em `apps/api/prisma/seed-manifest.ts` define chaves legíveis compartilhadas entre todas as referências:

- **Chaves de trilhas/guias:** `estudos`, `trabalho`, `desenvolvimento`.
- **Contagem exata gerada:**
  - **3 tópicos:** `estudos`, `trabalho`, `desenvolvimento`;
  - **3 artigos públicos de demonstração** (`status = PUBLISHED`, `origin = DEMO_SEED`) + **1 rascunho extra** (`status = DRAFT`, `publishedRevisionId = null`);
  - **6 conceitos conectados** no Atlas (`contexto`, `tokens`, `prompt`, `alucinacao`, `embeddings`, `rag`) com arestas direcionadas (`ConceptEdge`);
  - **3 guias** (`estudos`, `trabalho`, `desenvolvimento`), cada um com **1 exemplo resolvido** (`Lesson` `WORKED_EXAMPLE`) + **1 aula de apoio** + **2 exercícios vinculados** (`GuideExercise` posições 1 e 2) = **6 exercícios** com gabaritos isolados em `ExerciseAnswerKey`;
  - **4 fichas de ferramentas** fictícias de demonstração (`Tools`).

### Regras de segurança do seed

- Bloqueado automaticamente quando `NODE_ENV=production` (permitido apenas em `development` e `test`).
- **Nunca** executado na inicialização da API (`apps/api/src/main.ts` ou `createApp()`).
- Executado em uma **única transação** (`prisma.$transaction`).
- Identifica explicitamente todos os registros como fictícios (`origin = 'DEMO_SEED'`, `manifestKey` preenchido e aviso de demonstração).
- **Proteção contra sobrescrita de conteúdo real:** se existir um conteúdo com o mesmo `(kind, slug)` cuja `origin !== 'DEMO_SEED'` (ex.: um artigo real criado por um editor), a transação é abortada integralmente sem alterar nenhum dado.
- Em execuções repetidas, atualiza somente registros sintéticos pertencentes ao manifesto.

---

## 6. Consulta SQL de verificação de integridade pós-carga

A consulta abaixo (executada automaticamente por `pnpm db:verify` em `scripts/db-verify-integrity.mjs`) valida contagens esperadas, ausência de órfãos, integridade de revisões e regras estruturais:

```sql
SELECT
  (SELECT COUNT(*) FROM contents WHERE kind = 'ARTICLE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_published_articles,
  (SELECT COUNT(*) FROM contents WHERE kind = 'ARTICLE' AND status = 'DRAFT' AND origin = 'DEMO_SEED')::int AS demo_draft_articles,
  (SELECT COUNT(*) FROM contents WHERE kind = 'CONCEPT' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_concepts,
  (SELECT COUNT(*) FROM contents WHERE kind = 'GUIDE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_guides,
  (SELECT COUNT(*) FROM contents WHERE kind = 'EXERCISE' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_exercises,
  (SELECT COUNT(*) FROM contents WHERE kind = 'TOOL' AND status = 'PUBLISHED' AND origin = 'DEMO_SEED')::int AS demo_tools,
  (SELECT COUNT(*) FROM lessons l WHERE l.kind = 'WORKED_EXAMPLE')::int AS worked_examples,
  (SELECT COUNT(*) FROM guide_exercises)::int AS guide_exercise_links,
  (SELECT COUNT(*) FROM concept_edges)::int AS concept_edges,
  -- Verificações de ausência de órfãos e anomalias (todas devem ser 0):
  (SELECT COUNT(*) FROM contents c
    LEFT JOIN content_revisions cr ON cr.id = c.published_revision_id AND cr.content_id = c.id
    WHERE c.status = 'PUBLISHED' AND cr.id IS NULL)::int AS orphan_published_revisions,
  (SELECT COUNT(*) FROM contents c
    LEFT JOIN content_revisions cr ON cr.id = c.draft_revision_id AND cr.content_id = c.id
    WHERE c.draft_revision_id IS NOT NULL AND cr.id IS NULL)::int AS orphan_draft_revisions,
  (SELECT COUNT(*) FROM concept_edges ce WHERE ce.from_id = ce.to_id)::int AS self_loop_edges,
  (SELECT COUNT(*) FROM guide_exercises ge WHERE ge.position <= 0)::int AS invalid_guide_exercise_positions,
  (SELECT COUNT(*) FROM exercise_revisions er
    LEFT JOIN exercise_answer_keys ak ON ak.exercise_revision_id = er.revision_id
    WHERE ak.exercise_revision_id IS NULL)::int AS exercises_missing_answer_key,
  (SELECT COUNT(*) FROM attempts a
    LEFT JOIN content_revisions cr ON cr.id = a.exercise_revision_id AND cr.content_id = a.exercise_content_id
    WHERE cr.id IS NULL)::int AS orphan_attempts;
```

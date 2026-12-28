# Orbyze Atlas — Procedimento Editorial para Novos Conceitos

Este guia define como a equipe editorial deve acrescentar um sétimo (ou novo) conceito ao **Orbyze Atlas** com segurança, preservando integridade do grafo, ausência de ciclos de pré-requisitos e experiência consistente na lista semântica e no mapa React Flow.

## Estrutura de um conceito publicado

Cada conceito utiliza o modelo `Content` (`kind = CONCEPT`) + `ContentRevision` + `ConceptRevision`:

1. **Identidade e slug estável (`Content.slug`):** usar letras minúsculas e hífens (ex.: `avaliacao-de-modelos`). Nunca reutilizar o slug de um conceito arquivado.
2. **Explicação em três níveis (`ConceptRevision`):**
   - `definitionBeginner`: definição simples para quem está começando.
   - `definitionPro`: impacto prático para profissionais.
   - `definitionDev`: detalhes técnicos para desenvolvedores.
3. **Exemplo aplicado e limitação:** `exampleMarkdown` concreto e `data.limits` explícito (sem promessas sem base).
4. **Termos alternativos (`data.aliases`):** sinônimos em português e inglês normalizados para busca (ex.: `["eval", "avaliação automática"]`).
5. **Posição inicial no mapa (`data.position`):** coordenadas `{ x, y }` que evitem sobreposição com os nós existentes; a versão do grafo (`graphVersion`) é recalculada automaticamente para preservar o zoom e evitar saltos no navegador.
6. **Próximo passo (`ConceptRevision.nextGuideId`):** vincular a um guia publicado da Academy para habilitar o botão **"Praticar na Academy"** no painel do conceito.

## Regras para relações (`ConceptEdge`)

| Tipo           | Semântica                                                                           | Armazenamento                                      | Validação automática                                                                          |
| -------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `PREREQUISITE` | Direcionado do conceito básico (`fromId`) para o conceito que depende dele (`toId`) | Uma linha direcionada                              | Proíbe auto-laço e detecta ciclos (retorna `409 PREREQUISITE_CYCLE_DETECTED` com `cyclePath`) |
| `RELATED`      | Associação complementar bidirecional na interface                                   | Uma única linha com par ordenado (`fromId < toId`) | Proíbe auto-laço e duplicata; **não** dispara detecção de ciclo                               |

## Passo a passo para acrescentar um sétimo conceito com segurança

1. **Criar o conceito e revisar os campos obrigatórios** no fluxo editorial (ou atualizar o manifesto sintético em `apps/api/prisma/seed-manifest.ts` quando se tratar de conteúdo de demonstração).
2. **Conectar o novo termo ao componente existente:** todo conceito publicado precisa ter ao menos uma aresta (`PREREQUISITE` ou `RELATED`) conectando-o ao restante do grafo (`connected === true`).
3. **Adicionar relações via endpoint serializado** `POST /api/v1/admin/concepts/edges` (que usa `pg_advisory_xact_lock` no PostgreSQL para evitar corrida entre dois editores simultâneos):
   - Se a relação fechar um ciclo de pré-requisitos (por exemplo, `rag -> token` quando já existe `token -> contexto -> rag`), a API devolve `409` com o caminho completo do ciclo e **não altera** a versão pública.
4. **Validar em ambiente local antes de publicar:**
   - Conferir `GET /api/v1/concepts?view=graph` (`connected: true`, novo nó presente).
   - Conferir `GET /api/v1/concepts/<slug>` e `/atlas/<slug>` em desktop, celular e com JavaScript desativado (lista semântica equivalente).

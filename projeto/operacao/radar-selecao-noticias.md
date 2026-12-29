# Operação e medição da seleção de notícias do Radar (50 / 6)

**Atualizado em 28/12/2026**

## Visão geral

O módulo editorial mantém uma seleção versionada e atômica de **até 50 notícias publicadas e elegíveis** (`GET /api/v1/news/selection`) e um subconjunto de **até 6 destaques para a página inicial** (`GET /api/v1/news/home`). Análises (`analysis`) e guias editoriais (`editorial_guide`) são excluídos da contagem de notícias e permanecem descobertos normalmente no Radar (`/radar`).

## Operação

- **Atualização periódica:** controlada por `RADAR_SELECTION_REFRESH_MINUTES` (padrão `30` minutos) na API e no `worker`, que aciona `POST /internal/v1/editorial/refresh-news-selection` autenticado via `x-orbyze-worker-secret`.
- **Recálculo manual (admin):** `POST /api/v1/admin/news-selection/recompute` (requer `editorial:publish`, sessão autenticada e CSRF válido).
- **Intervenção editorial auditada:**
  - Fixar na Home (`PIN_HOME`, posição 1..6), fixar na seleção (`PIN_SELECTION`, posição 1..50) ou excluir (`EXCLUDE`): `POST /api/v1/admin/news-selection/overrides` com `reason` obrigatório.
  - Remover intervenção: `DELETE /api/v1/admin/news-selection/overrides/:contentId` com `reason` obrigatório.
- **Retirada imediata:** ao arquivar um artigo via fluxo editorial (`archiveContent`), o item é removido imediatamente do snapshot ativo, a auditoria (`ITEM_WITHDRAWN`) é gravada e a revalidação web (`/`, `/radar`, `/radar/[slug]`) é disparada.
- **Resiliência a falhas:** se o recálculo falhar, o snapshot `ACTIVE` anterior permanece intacto e a falha é registrada em `news_selection_snapshots` (`FAILED`) e `news_selection_audit_events` (`SNAPSHOT_FAILED`).

## Medição e observabilidade

Consultar `GET /api/v1/admin/news-selection/status` (requer `editorial:read`):

- **`activeSnapshot`**: `version`, `ruleVersion`, `refreshIntervalMinutes`, `eligibleCount`, `selectedCount` (≤ 50), `homeCount` (≤ 6), `generatedAt` e `activatedAt`.
- **`lastFailure`**: última falha registrada sem derrubar a seleção pública.
- **`activeOverrides`**: intervenções editoriais ativas (`PIN_HOME`, `PIN_SELECTION`, `EXCLUDE`) com autor, justificativa e expiração.
- **`recentAuditEvents`**: trilha de publicações, falhas, intervenções e retiradas.

Indicadores recomendados para acompanhamento contínuo:

1. Idade da seleção ativa (`now - activeSnapshot.activatedAt` vs `refreshIntervalMinutes`).
2. Taxa de falhas de atualização (`SNAPSHOT_FAILED` / total de execuções).
3. Diversidade efetiva na Home (temas e organizações distintos entre os 6 destaques).
4. Frequência de intervenções manuais (`OVERRIDE_SET`) e retiradas pós-publicação (`ITEM_WITHDRAWN`).

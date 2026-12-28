# Orbyze | Sistema Visual, Componentes e Navegação (Etapa 06)

Este documento descreve os tokens visuais, o inventário de componentes reutilizáveis, o contrato de acessibilidade/responsividade e o estado de habilitação das nove áreas da Orbyze.

---

## 1. Tokens visuais e composição (`apps/web/src/app/globals.css`)

- **Paleta monocromática de alto contraste:**
  - Preto `#000000` (marca, texto principal, CTAs primários — contraste `21,0 : 1` sobre `#FFFFFF`)
  - Grafite `#242424` (superfícies escuras / hover — contraste `15,5 : 1` com `#FFFFFF`)
  - Cinza `#595959` (texto de apoio sobre claro — contraste `7,0 : 1`)
  - Névoa `#F2F2F2` (superfícies neutras) e divisória `#D9D9D9`
  - Branco `#FFFFFF` (fundo principal e marca negativa)
- **Tipografia:** `Liberation Sans` (títulos e corpo; `Arial, sans-serif` como fallback) e `Source Code Pro` (datas UTC, durações, porcentagens e etiquetas curtas; `monospace` como fallback). Medida editorial de leitura limitada a `~70ch` (`.orbyze-prose`).
- **Grade e escala de espaçamento:**
  - Grade de 12 colunas a partir de `1024 px` (`lg:grid-cols-12`), largura útil máxima de `1200 px` (`max-w-[1200px]`) e margem lateral mínima de `16 px` no celular (`px-4`).
  - Escala de espaçamento: `4, 8, 12, 16, 24, 32 e 48 px`.
- **Foco e movimento:**
  - Anel de foco `2px solid` com `outline-offset: 3px` em preto no tema claro e branco em superfícies escuras (`[data-contrast='dark']` / `.orbyze-surface-dark`).
  - `@media (prefers-reduced-motion: reduce)` zera transições e animações automaticamente.
- **Alvos de toque e teclado virtual:**
  - Todos os controles interativos primários respeitam `min-h-[44px] min-w-[44px]`.
  - Não existe barra fixa inferior que cubra botões de ação ao abrir o teclado virtual no celular.

---

## 2. Inventário de componentes

### Primitivos acessíveis (`apps/web/src/components/ui/`)

| Componente    | Arquivo           | Comportamento e garantias                                                                                                                                                   |
| ------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`      | `ui/button.tsx`   | Variantes `primary`, `inverted`, `secondary`, `outline`, `outlineDark`, `ghost`, `ghostDark`; suporta `asChild` (`@radix-ui/react-slot`); alvo mínimo `44×44 px`.           |
| `Input`       | `ui/input.tsx`    | Rótulo nativo (`<label htmlFor>`), dica (`aria-describedby`) e erro com `role="alert"` e `aria-invalid`.                                                                    |
| `Card`        | `ui/card.tsx`     | Superfícies `white`, `mist` e `dark` (ajustando automaticamente `data-contrast`).                                                                                           |
| `Badge`       | `ui/badge.tsx`    | Etiquetas curtas em `Source Code Pro` maiúsculas.                                                                                                                           |
| `ProgressBar` | `ui/progress.tsx` | `role="progressbar"` com `aria-valuenow`, `aria-valuemax` e `aria-valuetext`.                                                                                               |
| `Alert`       | `ui/alert.tsx`    | Tons `info`, `warning`, `error` (`role="alert"`, `aria-live="assertive"`) e `success` (`role="status"`).                                                                    |
| `Dialog`      | `ui/dialog.tsx`   | Baseado em `@radix-ui/react-dialog` nas variantes `modal` e `drawer`, com foco aprisionado, fechamento por `Escape` e restauração automática do foco ao elemento de origem. |
| `Skeleton`    | `ui/skeleton.tsx` | Esqueletos que preservam dimensões no carregamento e respeitam `motion-reduce`.                                                                                             |

### Componentes de produto Orbyze (`apps/web/src/components/orbyze/`)

| Componente                                                    | Responsabilidade                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BrandMark` / `OrbitalSymbol` / `OrbitalAccentLines`          | Marca tipográfica Orbyze e símbolo orbital oficial em SVG vetorial, preservando proporção e versões positiva/negativa.                                                                                                                                                                                |
| `AreaIcon`                                                    | Ícones em grade `24 px`, traço `1,7 px` e cantos arredondados para todas as áreas (Manual Visual p. 9).                                                                                                                                                                                               |
| `AppShell`                                                    | Link "Pular para o conteúdo principal", cabeçalho responsivo, `SectionNav`, `SearchTrigger`, estado de sessão (`CurrentUserProfile \| null`), área `<main id="conteudo-principal" tabIndex={-1}>` e rodapé.                                                                                           |
| `SectionNav` (`SectionNavDesktop` + `SectionNavMobileDrawer`) | Destinos ativos com `aria-current="page"` e descrições em português. No desktop agrupa excedentes em "Explorar" antes de quebrar linha; no mobile abre painel recolhível agrupado por **Descoberta**, **Aprendizagem** e **Participação** com atalho de retomada e restauração de foco no fechamento. |
| `ArticleCard`                                                 | Título (com `break-words` testado para 120 caracteres em `360 px`), tema, data UTC em `pt-BR`, tempo de leitura e **único link nativo** sem botões aninhados.                                                                                                                                         |
| `ProgressSummary`                                             | Concluídos, total, `ProgressBar`, contagem textual (`0 de 2`, `1 de 2`, `2 de 2`), porcentagem e botão de retomada (`Começar` / `Continuar` / `Revisar`).                                                                                                                                             |
| `AsyncState`                                                  | Padroniza `loading` (com aviso opcional de conexão lenta), `empty`, `error` (com `"Tentar novamente"` desabilitando apenas a ação em andamento), `sessionExpired` e `success` com anúncio acessível de conclusão.                                                                                     |
| `SearchTrigger`                                               | Abre diálogo de busca com foco no campo, submete via parâmetro de URL (`?q=...`) e restaura o foco ao botão de abertura ao fechar com `Escape`.                                                                                                                                                       |
| `QueryProvider`                                               | Cria `QueryClient` isolado por árvore (nunca singleton global), impedindo vazamento de cache entre requisições/contas.                                                                                                                                                                                |
| `RecoverySimulator`                                           | Demonstração interativa com TanStack Query em `/dev/componentes` para o caso T3 (resposta lenta → erro → recuperação sem duplicatas e sem alerta antigo).                                                                                                                                             |

---

## 3. Destinos públicos vs. rotas ocultas (habilitação incremental)

Apenas destinos funcionais são exibidos na navegação pública (`ORBYZE_NAV_DESTINATIONS` em `apps/web/src/lib/navigation.ts`). Todos os 9 destinos ficam visíveis para validação no catálogo local `/dev/componentes`.

| Destino         | Rota          | Visível no público (Etapa 06)? | Etapa que habilita |
| --------------- | ------------- | ------------------------------ | ------------------ |
| Orbyze Início   | `/`           | **Sim**                        | Etapa 06 (ativa)   |
| Orbyze Radar    | `/radar`      | Não (oculto no menu público)   | Etapa 08           |
| Orbyze Atlas    | `/atlas`      | Não (oculto no menu público)   | Etapa 09           |
| Orbyze Academy  | `/academy`    | Não (oculto no menu público)   | Etapa 10           |
| Orbyze Labs     | `/labs`       | Não (oculto no menu público)   | Etapa 11           |
| Meu espaço      | `/meu-espaco` | Não (oculto no menu público)   | Etapa 12           |
| Orbyze Tools    | `/tools`      | Não (oculto no menu público)   | Etapa 13           |
| Orbyze Hub      | `/hub`        | Não (oculto no menu público)   | Etapa 14           |
| Orbyze Insights | `/insights`   | Não (oculto no menu público)   | Etapa 18           |

Rotas de desenvolvimento (retornam `404` em produção por padrão): `/dev/componentes`, `/dev/artigos`, `/dev/diagnostico`.

---

## 4. Capturas de validação (`docs/evidencias/capturas/etapa-06/`)

Geradas automaticamente pela suíte Playwright (`apps/web/e2e/ui-navigation.spec.ts`):

- `home-360px.png`, `home-768px.png`, `home-1440px.png` — página inicial nos três tamanhos de tela sem rolagem horizontal.
- `t1-360px-antes-menu.png` e `t1-360px-depois-menu.png` — título de 120 caracteres em `360 px` antes e depois de abrir o menu recolhível.

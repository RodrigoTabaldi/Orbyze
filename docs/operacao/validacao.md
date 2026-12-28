# Validação do piloto — etapa 19 (parcial)

Data: 2026-12-27. **Decisão: não liberar para homologação.** Base Git: `5680aa2fc986d1b14ae97ede952754b02e98add6`, com alterações não commitadas e arquivos novos sendo editados simultaneamente. Não é uma versão reproduzível nem uma fotografia imutável; os resultados descrevem somente os momentos de execução. Repetir após integração e identificação por commit.

## Produto e escopo

Orbyze conecta descoberta, entendimento, prática e comunidade de IA em português, para iniciantes e profissionais. O piloto é gratuito, com conteúdo público e conta para continuidade; retenção e descoberta orientam a avaliação, sem modelo de cobrança definido. A identidade prevista é orbital, em preto e branco, com Liberation Sans e Source Code Pro. O resultado desta verificação não constitui auditoria visual.

## Evidências executadas

| Cenário                                                     | Esperado                          | Observado                                                                                                                                                                      | Situação             |
| ----------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| `uv run pytest -q` em `services/ai`                         | Suíte Python verde                | 8 testes passaram; um aviso de depreciação                                                                                                                                     | Aprovado             |
| `pnpm.cmd lint`                                             | Nenhum erro                       | Três imports sem uso em `learning.dto.ts`                                                                                                                                      | Falhou               |
| `pnpm.cmd typecheck`                                        | Todos os pacotes tipados          | Cinco erros no frontend Tools: três tipos numéricos e dois títulos obrigatórios de alerta                                                                                      | Falhou               |
| `pnpm.cmd test`                                             | Jest e Vitest verdes              | Vitest: web 20, contratos 6 e worker 3 passaram; Jest API: 7 suítes passaram e 4 falharam ao carregar `class-transformer`                                                      | Falhou               |
| `pnpm.cmd build`                                            | Build completo                    | API falhou: `ApiError` ausente, dependências `class-transformer`/`class-validator` não resolvidas e operação `profile:update` incompatível; estado sujeito a edição simultânea | Falhou               |
| `docker info`; sondagem TCP 5432 e 6379                     | Infraestrutura isolada disponível | Docker daemon indisponível; PostgreSQL e Redis não responderam                                                                                                                 | Bloqueado            |
| `pnpm.cmd --filter @orbyze/web exec playwright test --list` | Inventário dos testes             | Configuração padrão lista quatro testes de navegação, apenas Chromium; listar não executa testes                                                                               | Cobertura incompleta |

O workflow `.github/workflows/ci.yml` executa verificações e banco, mas não contém etapa Playwright. Não houve execução do CI remoto nesta revisão.

## Matriz das sete áreas

| Área     | Requisito / caso                                   | Evidência                                                                                                      | Situação                       |
| -------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Radar    | Fontes e artigo de atas; E01/E07                   | `docs/produto/manifesto-editorial-radar.md` e seed; nenhuma verificação independente das fontes nesta execução | Não executado                  |
| Atlas    | Contexto, navegação acessível; E01                 | Testes existentes `apps/web/e2e/atlas.spec.ts`; não executados aqui                                            | Não executado                  |
| Academy  | Três guias, exemplo e dois exercícios; E01/E02     | Manifesto e diário descrevem carga; persistência e revisão não verificadas nesta execução                      | Não executado                  |
| Labs     | T1/T2, correção sem IA e gabarito privado; E01/E07 | Suíte de domínio `labs-use-cases.spec.ts` passou dentro do Jest; navegador e isolamento não verificados        | Parcial                        |
| Tools    | Quatro fichas, comparação e R$ 32; E04             | Erros TypeScript em componentes Tools                                                                          | Falhou / jornada não executada |
| Hub      | Publicação, denúncia e moderação; E05              | Fluxo ainda em desenvolvimento simultâneo                                                                      | Não executado                  |
| Insights | Limiar 9 → 10 → 9; E06                             | Etapa anterior ainda em desenvolvimento simultâneo                                                             | Não executado                  |

## Defeitos e bloqueios

1. **Crítico — liberação editorial sem evidência de revisão humana:** os três artigos da carga constam como `PUBLISHED` em `apps/api/prisma/seed-manifest.ts`, enquanto `seed.ts` registra `pending_human_review`. A carga demonstração é bloqueada em produção, mas não foi comprovado um bloqueio de publicação geral para conteúdo sem revisão. Reprodução: inspecionar os dois arquivos e o manifesto editorial. Correção e regressão: pendentes; não publicar conteúdo afetado externamente até revisão e bloqueio demonstrado.
2. **Alto — CI não compila:** executar `pnpm.cmd lint`, `pnpm.cmd typecheck` e `pnpm.cmd build`; erros detalhados acima. Correção e reteste pendentes, com módulos em edição por outras frentes.
3. **Alto — testes API não carregam:** executar `pnpm.cmd test`; quatro suítes falharam com dependência não resolvida `class-transformer`. Correção e reteste pendentes.
4. **Alto — validação não reproduzível:** alterações concorrentes e infraestrutura indisponível impedem fixar uma versão e validar fluxos reais. Consolidar alterações, registrar commit e preparar PostgreSQL, Redis e capturador de e-mail descartáveis; repetir toda a matriz.
5. **Alto — gate de navegador ausente:** o CI não executa Playwright e não comprova bloqueio de exposição de gabarito, isolamento, progresso ou publicação privada. Implementação e teste do gate pendentes.

## Não executados e próximos passos

E01–E07 integrados, T1–T3, testes de banco/Redis, contratos NestJS–FastAPI, fluxo editorial e administrativo, autenticação por capturador de mensagens, privacidade do HTML, rastros e capturas na primeira falha, Chromium e segundo motor em desktop e celular, teclado/foco/contraste/leitor de tela, e execução com integrações desligadas permanecem abertos. Fontes e datas exigem conferência independente e aprovação humana; a documentação anterior não substitui essa aprovação. A medição de 15 s de aquecimento e 60 s com 10 usuários virtuais não foi realizada: não há p95, taxa de erro ou consultas por rota a reportar. Registrar CPU, memória, versão do banco e volume dos dados antes do ensaio.

Após estabilizar as etapas 01–18, criar ambiente isolado, corrigir e testar os defeitos, implementar os casos e o gate exigidos, executar CI completo e documentar evidências sanitizadas com versão exata. Nenhuma publicação externa foi realizada.

## Reteste após integração parcial — 2026-12-27

Os resultados acima são históricos; nesta nova execução a árvore continuava mudando e não equivale a uma versão fechada. Docker foi iniciado e `pnpm.cmd infra:up` confirmou PostgreSQL, Redis e Mailpit saudáveis. A migração `202612270018_metrics_exclusions` falhava com erro SQL 42601 por BOM UTF-8; removido o BOM, as dez migrações passaram em bancos novos dos testes de autenticação, Labs e busca.

- `pnpm.cmd typecheck`, `pnpm.cmd lint`, `pnpm.cmd test` e `pnpm.cmd build`: passaram. Jest: 17 suítes/70 testes; Vitest: web 24, contratos 6 e worker 3. O lint antes varria `.next-e2e-15`; corrigida a exclusão de diretórios `.next-*` no ESLint e no Git.
- `node scripts/test-db-ephemeral.mjs`: 11 suítes/30 testes passaram, em banco descartável; esta execução iniciou antes de chegar a décima migração e deve ser repetida com o conjunto final.
- `pnpm.cmd test:e2e:auth`: passou verificação por Mailpit, preservação de cookie visitante, dois contextos isolados e tentativa de elevação de privilégios.
- `pnpm.cmd test:e2e:labs`: após isolar `NEXT_DIST_DIR`, passou prática anônima, erro e nova tentativa, progresso 50% e 100%. Uma execução anterior falhou devido à migração; outra não iniciou a web durante execução concorrente.
- `pnpm.cmd --filter @orbyze/web run test:e2e`: 8/8 passaram em Chromium e Firefox, incluindo menu, foco, teclado, larguras 360/768/1440 e overflow. A primeira execução teve timeout esperando `networkidle`; o teste foi ajustado para aguardar DOM e região principal visível, e a saída Next foi isolada. Isto não comprova todos os caminhos críticos nos dois motores.
- `pnpm.cmd test:e2e:search-home`: 3/3 passaram no Chromium, com busca e navegação desktop/mobile; requisições repetidas de progresso foram observadas nos logs e ainda precisam ser investigadas.
- O workflow CI recebeu instalação de Chromium/Firefox, navegação, autenticação, Labs e artefatos de falha. **O CI remoto não foi executado**; artefatos podem conter dados de teste e devem ser tratados como restritos, sem dados reais.

A liberação continua bloqueada: etapas paralelas não consolidadas em commit único, revisão humana ausente, gate editorial e matriz integral ainda não demonstrados, ensaio de carga e demais verificações não executadas. Nenhuma revisão humana foi presumida a partir do seed sintético.

- `pnpm.cmd test:e2e:hub`: passou no Chromium com bancos e Redis temporários: prévia e carregamento, denúncia, ocultação do comentário raiz com respostas preservadas, fila de moderação e limite HTTP 429. O roteiro usa contas sintéticas e confirmação direta no banco; não substitui o teste integrado de cadastro por Mailpit nessa jornada.

- `pnpm.cmd test:e2e:meu-espaco`, com banco PostgreSQL descartável próprio e dez migrações aplicadas: **falhou** ao aguardar a resposta de login da conta B após logout (timeout de 15 s). Antes da falha, confirmou prévia de importação, adiamento, importação de uma tentativa e retomada/favorito da conta A em outro contexto. O isolamento da conta B não foi comprovado. O script verifica contas diretamente no banco e contém esperas fixas; investigação e regressão pendentes. Banco temporário removido. O desenvolvimento usa React Strict Mode, hipótese para os pedidos duplicados de progresso observados; falta confirmação em build de produção.

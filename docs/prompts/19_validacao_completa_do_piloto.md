# Orbyze | Prompt 19 de 20 — Validação completa do piloto

Etapas anteriores necessárias — 01 A 18

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Assuma a revisão de engenharia da Orbyze. Leia o diário, prepare uma base isolada e execute os fluxos reais no navegador. Corrija os defeitos encontrados, adicione testes de regressão e reexecute os cenários afetados.

## Implementação

1. Com Playwright, abra o artigo de atas, consulte Contexto no Atlas, siga para IA no trabalho e resolva os dois casos sem login. Cadastre uma conta, confirme a importação, salve o guia e confira o progresso em outro navegador. Compare ferramentas, simule R$ 32 e publique uma pergunta no Hub.

2. Execute o fluxo editorial com criação, revisão, publicação e arquivamento. Teste denúncia e moderação, limiar público de dez participantes, painel administrativo e ausência de dados privados no HTML público. Desligue temporariamente as integrações opcionais em ambiente de testes e confirme que leitura e prática continuam disponíveis.

3. Valide três artigos com fontes e datas verificadas, seis conceitos conectados, três guias com um exemplo e dois exercícios cada e quatro fichas. Diferencie a carga sintética das publicações autorizadas. Se faltar revisão humana, marque a pendência e impeça a liberação pública do material afetado.

4. Rode lint, tipos, build, Jest, Supertest, Vitest, Pytest e Playwright no CI. Verifique teclado, foco, contraste, leitor de tela quando disponível e telas móveis. Meça o tempo de resposta e o carregamento inicial em condições documentadas. Investigue consultas repetidas e falhas de navegação.

## Estratégia de testes por fronteira

Separe validações em testes de domínio sem infraestrutura, testes de integração com PostgreSQL e Redis descartáveis, testes de contrato entre NestJS e FastAPI e testes de navegador com processos reais. Intercepte somente serviços externos, como provedor de IA e feed remoto. Para autenticação, use o capturador de mensagens local. Crie atores e slugs únicos por execução. Asserções devem observar texto, URL, estado persistido e permissões, sem depender de intervalos fixos de espera.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Matriz mínima de regressão

~~~text
E01  visitante -> Radar -> Atlas -> guia -> T1, T2 -> 100%
E02  conta -> importar duas vezes -> favoritos -> outro navegador
E03  editor -> publicar -> editar -> conflito -> retirar -> sumir da busca
E04  Tools -> comparar quatro -> cálculo BRL -> reabrir por URL
E05  membro -> comentário -> denúncia -> moderação -> conteúdo oculto
E06  Insights -> 9, 10 e 9 participantes -> ocultar, exibir, ocultar
E07  Redis e IA desligados -> artigo legível e correção local disponível
~~~

## Critérios para liberar a versão

Adicione seletores por papel e nome acessível. Salve rastros, captura e logs sanitizados na primeira falha. Rode os caminhos críticos em Chromium e pelo menos um segundo motor disponível, em larguras móvel e desktop. Verifique ausência de rolagem lateral, foco após diálogos e uso do teclado na alternativa do Atlas. Se faltar um navegador ou leitor de tela, marque a cobertura em aberto. Não mascare instabilidade aumentando indefinidamente o número de repetições.

Para um ensaio local repetível, registre CPU, memória, banco e volume de dados. Aqueça por 15 segundos e faça 60 segundos de leitura com dez usuários virtuais em um alvo local isolado. Meça percentil 95, erros e consultas por rota. Use como meta inicial p95 abaixo de 500 ms para leitura da API e zero respostas 5xx. Apresente os números medidos como referência desse ambiente, sem extrapolar capacidade de produção.

## Casos de teste e resultados esperados

- **T1** — Rode E01 e E02 em sequência e depois de forma independente. A segunda execução não pode herdar sessão, tentativas ou favoritos. Verifique no banco que duplicar a importação não aumenta o total.

- **T2** — Faça uma alteração temporária em uma fixture de teste para tornar o segundo gabarito inconsistente. A validação editorial deve apontar o exercício exato. Restaure a fixture e confirme a correção.

- **T3** — Garanta que uma falha de isolamento de conta, exposição de gabarito, perda de progresso ou publicação privada indevida interrompa o pipeline de liberação. Inclua um teste que comprove o bloqueio.

## Validação e entrega

Entregue docs/operacao/validacao.md com cenário, resultado esperado, observado e evidência. Classifique bloqueios por impacto. Relate separadamente testes aprovados, falhos e não executados. Atualize o diário e indique se a versão pode seguir para homologação.

Entregue uma matriz requisito, caso, evidência e situação para as sete áreas. Liste defeitos com passos de reprodução, gravidade, correção e resultado após o ajuste. Identifique a versão exata avaliada.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

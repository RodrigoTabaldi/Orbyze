# Orbyze | Prompt 15 de 20 — Página inicial e busca unificada

Etapas anteriores necessárias — 08 A 14

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário. Integre as sete áreas em uma página inicial orientada a tarefas. Faça com que um visitante encontre uma prática em até duas ações e que uma pessoa com progresso consiga retomá-la diretamente.

## Implementação

1. Use como destaque o desafio “A IA inventou um prazo. Você perceberia?” com duração estimada e botão “Testar agora”. Ao lado, mostre três leituras recentes do Radar. Abaixo, apresente os caminhos “Estudar com IA”, “Organizar meu trabalho” e “Criar uma aplicação”, cada um ligado ao guia correspondente.

2. Crie GET /api/v1/search para artigos, conceitos, guias e ferramentas publicados. Use busca textual do PostgreSQL, normalização de acentos, sinônimos editoriais e pesos maiores para título e correspondência exata. Prepare índices por migração e registre o plano de uma consulta com massa de teste representativa.

3. Em /buscar, sincronize termo, tipo e paginação com a URL. Cancele respostas antigas nas sugestões, ofereça navegação por teclado e exiba uma alternativa quando não houver resultados. Não exponha rascunhos, comentários moderados, dados de conta ou gabaritos. Atualize o índice ao arquivar conteúdo.

4. Gere sitemap para páginas públicas, metadados e links canônicos. Preserve a inicial pública em cache e carregue o bloco privado de retomada separadamente. Confira todos os links. Ative Insights no menu quando o recurso da etapa 18 estiver disponível.

## Composição orientada à tarefa

Em 1280 px, reserve sete colunas para o desafio e cinco para o Radar. Logo abaixo, exiba os três caminhos com ação explícita. Em 360 px, ordene desafio, caminhos e leituras. Para quem tem progresso ativo, apresente “Continuar IA no trabalho” acima da descoberta. Preserve o espaço durante a leitura de sessão para evitar salto de conteúdo. Se não houver desafio publicado, use o primeiro guia disponível. Se não houver guias, ofereça a última análise.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato de busca e classificação

~~~text
GET /api/v1/search?q=reuniao&type=article&limit=10
200 {"items":[{"type":"article","slug":"como-conferir-uma-ata",
 "title":"Como conferir uma ata","excerpt":"...","url":"/radar/..."}],
 "nextCursor":null}
GET /api/v1/search?q=RAG -> termo exato ou alias antes da descrição
GET /api/v1/search?q= -> 200 {"items":[],"nextCursor":null}
~~~

## Índice, prioridade e atualização

Crie uma projeção com tipo, identificador estável, revisão, título, aliases, resumo, URL e vetor de busca textual. Indexe o vetor com GIN e mantenha uma coluna de título normalizado para igualdade. Normalize durante a gravação e a pesquisa com a mesma regra para caixa e acentos. Use parâmetros nas consultas. Defina o desempate em ordem de correspondência exata, relevância textual, data e id. O cursor deve preservar a classificação e os filtros da consulta original.

Atualize a projeção a partir dos eventos editoriais. Compare a revisão recebida com a vigente antes de gravar. Ofereça um comando de reconstrução e uma verificação que compare publicações com entradas indexadas. Limite a busca a 100 caracteres, aguarde 250 ms para sugestões e ignore resultados atrasados de consultas anteriores. Preserve o termo ao trocar de tipo. Se não encontrar resultados, ofereça remover filtros ou abrir o Atlas.

## Casos de teste e resultados esperados

- **T1** — Monte três registros com “contexto” no título exato, no resumo e em um rascunho. Espere o título primeiro, o resumo depois e nenhuma ocorrência do rascunho. Arquive o primeiro e repita com o indexador pausado.

- **T2** — Atrase a resposta da pesquisa “ata” e digite “atlas”. Faça a primeira chegar por último. A caixa de sugestões deve permanecer alinhada ao termo atual. Teste Voltar e Avançar.

- **T3** — Em banco de teste com dez mil conteúdos sintéticos, capture o plano de execução de uma consulta seletiva. Registre duração, quantidade de linhas lidas e impacto do índice nas mesmas condições.

## Validação e entrega

Teste “reunião” e “reuniao”, “RAG”, termo vazio e busca sem retorno. Percorra a jornada até o primeiro exercício em celular e desktop. Confira no HTML o título e os links públicos. Registre as rotas e os resultados no diário.

Entregue capturas das páginas inicial e de busca, consultas de diagnóstico e mapa das ações acima da dobra. Demonstre o caminho de um visitante até o T1 e a retomada privada sem vazamento entre contas.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

# Orbyze | Prompt 08 de 20 — Orbyze Radar e blog

Etapas anteriores necessárias — 07

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário e entregue o Radar como entrada editorial da Orbyze. Quem termina um artigo deve conseguir explicar o que mudou, verificar a fonte e encontrar uma aplicação prática ligada à notícia.

## Implementação

1. Crie /radar e /radar/[slug]. Consuma o contrato paginado da API e permita filtrar por tema e tipo, incluindo notícia, análise e guia editorial. Preserve o filtro e a posição ao voltar. Exiba título, resumo, tempo estimado de leitura, data original e data da revisão quando existir.

2. Organize cada leitura em contexto, mudança, efeito prático, limites e teste sugerido. Mostre autoria e link da fonte primária junto da afirmação. Crie blocos relacionados para conceito e guia, exibidos quando o destino estiver disponível. Reserve a âncora da conversa que o Hub passará a utilizar.

3. Prepare três textos originais sobre revisão de atas de reunião, estudo com fontes e assistentes que consultam documentos. Pesquise documentação ou anúncios originais, verifique URLs e datas e registre o que cada fonte sustenta. Identifique análises como análises. Se faltar verificação, mantenha o conteúdo como rascunho e use exemplos sinalizados apenas no ambiente de testes.

4. Implemente renderização no servidor, título independente, descrição, URL canônica e metadados de compartilhamento. Retorne 404 para uma revisão privada em rota pública. Invalide a listagem e os detalhes quando um editor trocar ou retirar uma publicação.

## Roteiro editorial e páginas

Em notícias, separe data do fato, publicação da Orbyze e última revisão. Use datas de demonstração apenas em testes. Na listagem, coloque uma análise em destaque e os demais artigos abaixo, sem repetir o destaque. No artigo, mostre título, síntese em duas frases, fonte e tempo de leitura antes do corpo. Finalize com pergunta para discussão e uma única ação principal ligada ao exercício. Evite introduzir um carrossel automático.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Dados esperados no detalhe

~~~text
GET /api/v1/articles/como-conferir-uma-ata
200 {"slug":"como-conferir-uma-ata","type":"analysis","topic":"trabalho",
     "title":"Como conferir uma ata gerada por IA","readingMinutes":3,
     "sources":[{"label":"<fonte real>","url":"<URL verificada>"}],
     "concept":{"slug":"contexto"},"guide":{"slug":"trabalho"}}
GET /api/v1/articles/rascunho -> 404 ARTICLE_NOT_FOUND
~~~

## Conteúdo e provas da publicação

Para o texto de atas, use um exemplo autoral com pessoa, tarefa e data. Mostre uma atribuição equivocada e uma verificação linha a linha. Para estudo, confronte uma pergunta com o trecho citado e mostre onde a resposta ultrapassa a fonte. Para desenvolvimento, apresente a diferença entre recuperar um trecho de manual e responder sem referência. Escreva ao menos uma limitação concreta por texto. Evite promessas de precisão sem teste documentado.

Crie um manifesto editorial com afirmação verificável, referência, data de acesso e responsável pela revisão. Separe observações próprias das afirmações de terceiros. Exiba fontes externas com rótulos descritivos. Calcule o tempo por palavras visíveis divididas por 200, arredondado para cima com mínimo de um minuto. Se um conceito ou guia estiver arquivado, remova sua chamada e mantenha o artigo legível. Garanta que o filtro aplique o tipo e o tema antes da paginação.

## Casos de teste e resultados esperados

- **T1** — Monte uma lista com três artigos publicados e um rascunho. Verifique três títulos únicos contando o destaque. Aplique filtro por trabalho e volte pelo navegador. A seleção anterior deve ser restaurada.

- **T2** — Use corpos com 200 e 201 palavras visíveis. Espere um e dois minutos, respectivamente. Confira se marcação do editor não altera o cálculo e se a data de revisão só aparece quando aplicável.

- **T3** — Entre pelo endereço direto de uma publicação e examine o HTML sem JavaScript. Título, resumo, conteúdo e fontes devem estar presentes. Após arquivamento, aguarde a invalidação e confirme a retirada da listagem.

## Validação e entrega

Teste paginação, filtro sem resultados, leitura sem login, links de fonte e retirada de conteúdo. Inspecione o HTML inicial. Relate no diário quais textos passaram por revisão editorial real e quais ainda precisam dela. Não invente aprovação.

Entregue a relação de slugs e vínculos, os três textos no fluxo editorial, o manifesto das referências e a lista de pendências. Guarde no diário os links de teste da jornada Radar, Atlas e Academy.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

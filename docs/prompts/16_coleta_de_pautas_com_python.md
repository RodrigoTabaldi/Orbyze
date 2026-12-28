# Orbyze | Prompt 16 de 20 — Coleta de pautas com Python

Etapas anteriores necessárias — 02, 07 E 08

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia docs/operacao/execucao.md. Automatize a descoberta de pautas para o Radar. A coleta deve sugerir referências à equipe editorial. Toda publicação continua dependendo de revisão humana.

## Implementação

1. Implemente no NestJS um cadastro restrito de feeds RSS e Atom com domínio aprovado, endereço, frequência e estado. Permita atualização manual por editor e agendamento periódico. Coloque um trabalho por fonte no BullMQ com identificador estável por janela, limite de concorrência e histórico operacional.

2. Faça o worker Node consumir a fila e chamar um endpoint interno do FastAPI com autenticação entre serviços e contrato Pydantic. O Python deve validar a origem, buscar o feed com limites de tempo e tamanho e interpretar os bytes com feedparser. Recuse destinos locais e privados e redirecionamentos para endereços não autorizados.

3. Normalize título, URL canônica, identificador externo, data e fonte. Retorne apenas metadados e um trecho permitido. Persista os candidatos pelo módulo editorial do NestJS com unicidade por fonte e identificador, além de verificação por URL. Aceitar uma sugestão deve criar um rascunho com referência e espaço para análise autoral.

4. Adicione em /admin/pautas as ações de descartar, abrir a fonte, criar rascunho e repetir falhas. Repita falhas transitórias com intervalos crescentes e limite de tentativas. Separe falhas definitivas para inspeção. Preserve a criação manual de artigos quando Redis ou Python estiverem indisponíveis.

## Fronteira entre Node e Python

Separe ingestão em três responsabilidades. O NestJS autoriza fontes, controla agendamento e persiste resultados. O worker BullMQ resolve o identificador da fonte, chama o contrato interno e informa o resultado. O Python recebe uma fonte aprovada, coleta, interpreta e devolve dados estruturados. Não exponha uma rota pública para buscar URLs arbitrárias. Mantenha somente um trabalho simultâneo por fonte e use uma janela de agendamento configurável com padrão de 60 minutos.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato interno e deduplicação

~~~text
Fila radar.collect   jobId = feed-<id>-<janela>   payload = {sourceId, runId}
POST /internal/v1/feeds/parse
{"sourceId":"s1","url":"https://example.org/feed.xml","etag":"v1"}
200 {"status":"changed","etag":"v2","items":[{"externalId":"42",
 "title":"Texto de teste","url":"https://example.org/a","publishedAt":null}]}
200 {"status":"unchanged","items":[]}    quando a origem responde 304
~~~

## Limites operacionais e recuperação

Comece com 10 segundos de prazo total, 2 MB de corpo descomprimido e cem itens por resposta. Configure a biblioteca HTTP para não aceitar redirecionamentos automaticamente. Aplique a política de origem e rede em cada conexão. Use validação condicional por ETag ou Last-Modified. Trate XML inválido e origem proibida como falhas definitivas. Para timeout, 429 ou 5xx, permita até três tentativas totais e respeite o prazo de retorno da origem quando presente.

Prefira o identificador nativo do feed. Quando ausente, use URL canônica. Remova fragmentos e apenas parâmetros de rastreamento conhecidos. Não descarte parâmetros que identifiquem a matéria. Quando o título de um item conhecido mudar, atualize a sugestão e mantenha o histórico sem substituir uma revisão humana. Salve o cursor de coleta apenas após persistir os itens. Registre por execução quantos foram recebidos, novos, atualizados, ignorados e rejeitados.

## Casos de teste e resultados esperados

- **T1** — Forneça um RSS com dois itens e um Atom com um link em comum. Rode ambos duas vezes. Espere três sugestões únicas, preservação das origens e nenhum artigo público novo.

- **T2** — Simule falha após persistir os itens e antes de confirmar o job. Repita o processamento. Verifique que os registros não duplicam e que o contador de novos itens reflita apenas as inserções reais.

- **T3** — Em testes locais com transporte HTTP simulado, cubra origem recusada, documento acima do limite, 304 e timeout seguido de sucesso. Verifique que o conteúdo da fila não carrega segredos.

## Validação e entrega

Com fixtures locais de RSS e Atom, teste datas ausentes, XML malformado, item repetido, timeout e domínio recusado. Execute duas coletas iguais e prove que nenhum artigo foi publicado automaticamente. Atualize o diário com a rotina de recuperação.

Entregue fixtures sem dependência de rede, relatório por execução e comando para reprocessar um runId. Descreva a transição de sugestão aceita para rascunho e mostre que a publicação exige outra ação.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

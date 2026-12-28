# Orbyze | Prompt 18 de 20 — Orbyze Insights e métricas

Etapas anteriores necessárias — 11, 12 E 15

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário. Entregue /insights para leitores e um painel privado para acompanhar quatro semanas de piloto. Defina cada métrica em docs/produto/metricas.md antes de construir os gráficos.

## Implementação

1. Registre início explícito, resposta válida e conclusão com horário do servidor, ator pseudônimo, guia, tema, exercício e revisão. Evite contagem dupla em reenvios. Resolva identidades importadas antes de agregar. Exclua testes, atividade editorial e robôs conhecidos. Documente a limitação de visitantes em dispositivos distintos.

2. No painel público, mostre pessoas distintas que concluíram uma prática por tema nos últimos 30 dias. Conte cada participante uma vez por tema. Exija ao menos dez por tema. Omita grupos menores também na API e mostre “Ainda não há dados suficientes” se nenhum for elegível. Informe período, origem e última atualização.

3. Na área administrativa, apresente pessoas distintas que concluíram ao menos um exercício por semana. Calcule a proporção de iniciantes que concluíram o primeiro exercício iniciado e a proporção de participantes que acertaram o segundo caso na primeira tentativa, entre quem o tentou. Use o primeiro guia iniciado por pessoa para as duas taxas.

4. Meça o retorno para concluir outro exercício entre um e sete dias após a primeira conclusão. Use apenas coortes com sete dias completos de observação. Mostre numeradores e denominadores, fuso e período. Identifique 60%, 70% e 25% como metas a testar, na ordem das três taxas.

## Definição de pessoa e tempo

Use o ator canônico após importação e mantenha o identificador anterior para rastrear a origem sem expô-lo no painel. Exiba que visitantes sem conta podem ser contados mais de uma vez em navegadores diferentes. Adote America/Cuiaba como fuso configurável do piloto e UTC no armazenamento. Semanas começam na segunda-feira local. Para o painel público, use uma janela móvel de 30 dias com início incluído e fim excluído. Exiba data e hora da atualização.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Caso de referência para o painel privado

~~~text
100 pessoas iniciam o primeiro exercício do primeiro guia
60 concluem esse exercício                          -> 60 / 100 = 60%
40 tentam o segundo caso e 28 acertam de primeira  -> 28 / 40 = 70%
48 concluintes já tiveram sete dias de observação
12 desses 48 concluem outra atividade em 1 a 7 dias -> 12 / 48 = 25%
Nenhuma pessoa elegível -> taxa nula, mostrar “Sem base para calcular”
~~~

## Cálculo e proteção dos agregados

Registre eventos com chave única de origem e use as tentativas persistidas para recompor conclusões se um evento faltar. Para cada pessoa, selecione o primeiro guia por horário e id de início. Defina primeiro exercício como o primeiro iniciado nele. Para segunda questão, use a posição 2 desse guia e a primeira tentativa válida. Se alguém começou pela posição 2, documente a presença possível nos dois indicadores. Repetições não podem converter um erro inicial em acerto inicial.

Para retorno, use a primeira conclusão e procure uma atividade distinta concluída entre 24 e 168 horas depois, incluindo os limites. Exclua do denominador quem ainda não completou as 168 horas de observação, mesmo que já tenha retornado. No público, agregue por tema, aplique o mínimo de dez antes de serializar e evite filtros arbitrários que revelem subgrupos. Não ofereça totais globais que permitam deduzir um único grupo oculto.

## Casos de teste e resultados esperados

- **T1** — Gere a coorte sintética do quadro, fixando o relógio. Confirme as três frações no JSON e no painel. Remova todos os iniciantes e confira que o frontend não exibe zero por cento como se houvesse observações.

- **T2** — Conte nove pessoas e dez tentativas no mesmo tema. Ele deve permanecer oculto. Adicione outra pessoa. O tema aparece com dez. Importe duas identidades como uma só e confira a supressão após recálculo.

- **T3** — Teste retornos com 23h59, 24h, 168h e 168h01. Somente os dois centrais contam. Repita a mesma atividade em 48h e confirme que isso não caracteriza retorno para outra prática.

## Validação e entrega

Com relógio fixo, teste grupos de 9 e 10, dia 30, retorno nos dias 1, 7 e 8, repetição, importação e denominador zero. Confira restrições do painel e ative Insights no menu. Registre as consultas e resultados.

Entregue consultas reproduzíveis, dicionário de eventos, capturas dos dois painéis e uma reconciliação da coorte de teste. Registre a frequência de atualização e como reconstruir os dados a partir das tentativas.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

# Orbyze | Prompt 13 de 20 — Orbyze Tools e calculadora

Etapas anteriores necessárias — 06 E 07

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário. Construa um catálogo que ajude a escolher uma ferramenta de IA por tarefa. A primeira versão deve comparar de duas a quatro opções e simular o gasto mensal com uma API usando preços fornecidos pela pessoa.

## Implementação

1. Implemente /tools e páginas por slug. Prepare quatro fichas editoriais para tarefas como resumir reuniões, consultar documentos, estudar e programar. Verifique informações na fonte oficial. Registre URL, data de revisão, idioma, plano gratuito, exportação, disponibilidade de API, limitações e um exemplo. Diferencie “não informado” de “não disponível”.

2. Crie filtros combináveis por tarefa, idioma e plano. Preserve os parâmetros na URL. Monte /tools/comparar com dois a quatro slugs únicos, tabela com cabeçalhos acessíveis e visualização móvel por critério. Trate URL inválida, item arquivado e tentativa de incluir uma quinta opção. Permita copiar um link reproduzível.

3. Na calculadora, receba chamadas mensais, média de tokens de entrada e de saída, moeda e dois preços por milhão. Multiplique cada média pelo respectivo preço, some os produtos, multiplique pelas chamadas e divida por um milhão. Calcule com precisão decimal, arredondando apenas para exibição.

4. Aceite vírgula decimal em português e rejeite campos ausentes, negativos e números fora dos limites documentados. Apresente entradas, saídas e total separadamente. Identifique os valores manuais como simulação, sem prometer uma tarifa real. Não misture moedas.

## Ficha editorial e filtros

Organize uma ficha por produto com nome, site oficial, casos de uso, tarefas, idiomas, modelo de cobrança, API, exportações, restrições conhecidas e data da última verificação. Use valores distintos para sim, não e desconhecido. Separe “interface em português” de “aceita conteúdo em português”. Para as fixtures, use nomes fictícios e cubra gratuito com limite, pago, plano desconhecido e produto com API. Deixe clara a origem editorial da comparação.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato e exemplo de cálculo

~~~text
GET /api/v1/tools?task=atas&inputLanguage=pt&free=true
GET /api/v1/tools/compare?slugs=alfa,beta -> items[], criteria[]
POST /api/v1/tools/estimate
{"calls":10000,"inputTokens":800,"outputTokens":200,"currency":"BRL",
 "inputPerMillion":"2.00","outputPerMillion":"8.00"}
200 {"input":"16.00","output":"16.00","total":"32.00","currency":"BRL"}
~~~

## Comparação e precisão numérica

Compare todas as fichas pelos mesmos critérios em ordem fixa e mantenha a ordem dos produtos definida na URL. Permita remover, substituir e reordenar itens. Se restar um produto, volte ao seletor com o item preservado. Um slug inexistente ou retirado deve ser identificado pelo nome recebido com saída escapada e opção de remoção. Não complete a seleção com outro produto automaticamente. Em tela pequena, apresente um critério por grupo com os nomes repetidos.

Centralize o cálculo no backend e use um adaptador de formulário para converter vírgula em ponto. Defina limites configuráveis de até dez milhões de chamadas, um milhão de tokens por média e seis casas decimais para preços por milhão. Aceite zero, rejeite números não finitos e notação ambígua. Arredonde o total a partir da soma exata, com metade para cima, e explique se a soma dos itens exibidos diferir por centavos. Nunca persista a simulação como cobrança.

## Casos de teste e resultados esperados

- **T1** — Filtre por atas, português e gratuito em quatro fichas de teste. Uma ferramenta sem informação de gratuidade deve ficar fora. Limpar filtros restaura as quatro e preserva a seleção de comparação.

- **T2** — Reabra em outra sessão uma URL com quatro itens em ordem personalizada. Confirme as mesmas colunas. Tente duplicar um slug e passar cinco opções. A API deve rejeitar ambos os casos com 400.

- **T3** — Use uma chamada com mil tokens em cada sentido a R$ 4 por milhão para os dois preços. Cada parcela vale 0,004. A soma exata vale 0,008 e a tela deve exibir total de R$ 0,01.

## Validação e entrega

Verifique que 10.000 chamadas com 800 tokens de entrada a R$ 2 e 200 de saída a R$ 8 por milhão geram R$ 16 + R$ 16 = R$ 32. Teste zero, frações e comparação compartilhada. Atualize o diário.

Entregue a tabela de critérios, fixtures, referência de cada informação real e testes de precisão em português. Inclua uma URL local que reproduza o comparador com duas ferramentas.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

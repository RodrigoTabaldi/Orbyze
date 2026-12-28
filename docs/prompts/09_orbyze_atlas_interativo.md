# Orbyze | Prompt 09 de 20 — Orbyze Atlas interativo

Etapas anteriores necessárias — 07 E 08

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Veja o registro de execução e implemente um mapa de seis conceitos de IA. Uma pessoa que chega pelo Radar precisa entender o termo em poucos minutos e encontrar o que estudar em seguida.

## Implementação

1. Cadastre modelo de linguagem, token, contexto, instrução, embedding e geração aumentada por recuperação (RAG). Para cada conceito, escreva uma definição simples, um exemplo aplicado, uma limitação, um termo alternativo e um link para uma aula. Use a revisão editorial e associe o artigo de atas ao conceito de contexto.

2. Defina relações tipadas de pré-requisito e assunto relacionado. Garanta que todos os nós tenham conexão, proíba laços para o próprio nó e detecte ciclos apenas nas relações de pré-requisito. Crie consultas para obter o mapa resumido e o detalhe de um conceito por slug, limitando a profundidade de expansão.

3. Construa /atlas e /atlas/[slug] com React Flow carregado sob demanda. Destaque o nó ativo, vizinhos e direção das relações. Ofereça ajuste de zoom, recentralização, busca por sinônimo e acesso direto pela URL. Mantenha a seleção ao navegar pelo histórico.

4. Disponibilize uma lista semântica equivalente ao gráfico, útil no celular e por teclado. Mostre como documentos e pergunta levam à recuperação de trechos e à resposta com fonte. Conclua com o botão “Praticar na Academy” quando houver aula publicada.

## Semântica das relações

Modele as arestas de pré-requisito na direção do conceito básico para o conceito que depende dele. Relações complementares são bidirecionais na interface e têm uma única linha no banco com par ordenado. Crie slugs estáveis e guarde aliases normalizados. No detalhe de contexto, ofereça “Entender o que o modelo recebeu”, um trecho de ata e uma pergunta que a fonte não permite responder. O conceito deve ligar diretamente ao guia de trabalho.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Grafo de demonstração e consulta

~~~text
GET /api/v1/concepts?view=graph -> nodes[], edges[], graphVersion
GET /api/v1/concepts/contexto  -> definition, example, limits, nextGuide
token -> contexto                       [pré-requisito]
modelo-de-linguagem -> instrucao         [pré-requisito]
contexto -> rag  +  embedding -> rag     [pré-requisito]
instrucao <-> contexto                   [relacionado]
~~~

## Consulta, edição e navegação

Antes de inserir uma dependência A para B, verifique se B já alcança A seguindo apenas pré-requisitos. Trate edições simultâneas com serialização das gravações do grafo. Em caso de ciclo, devolva 409 com o caminho para o editor. No endpoint público, retorne apenas nós publicados e arestas com ambas as pontas visíveis. Evite carregar todos os corpos de texto no primeiro acesso. Limite a expansão a dois saltos e ofereça o detalhe sob demanda.

No desktop, use mapa à esquerda e painel de definição à direita. No celular, abra primeiro a lista de conceitos e permita alternar para o mapa. Na busca por “geração aumentada”, abra RAG. Ao selecionar outro nó, atualize o caminho sem perder zoom e posição. Guarde posições por versão para evitar saltos a cada renderização. Diferencie relações por texto e estilo de linha. Forneça para cada nó a mesma ação na lista e no mapa.

## Casos de teste e resultados esperados

- **T1** — Valide que seis nós e cinco relações formam um componente conectado quando se ignora a direção. O conceito RAG deve indicar dois pré-requisitos e o termo contexto deve levar ao guia trabalho.

- **T2** — Tente acrescentar rag para token como pré-requisito. O caminho token, contexto, rag já existe. Espere conflito e nenhuma alteração na versão pública. Uma associação complementar válida não deve disparar a mesma regra.

- **T3** — Carregue /atlas/contexto com o JavaScript do mapa indisponível. Leia a definição, navegue pelos vínculos e inicie o guia pela alternativa semântica. Volte e confirme a seleção de contexto.

## Validação e entrega

Teste os seis nós conectados, a rejeição de um ciclo, a busca por “RAG” e a rota de contexto a partir do Radar. Confirme a leitura da lista sem carregar o gráfico. Registre os destinos pendentes da etapa 10 e as evidências.

Entregue a carga de nós e arestas, o algoritmo de validação com testes e duas capturas do mesmo conceito. Documente o procedimento editorial para acrescentar um sétimo termo com segurança.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

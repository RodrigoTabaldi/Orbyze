# Orbyze | Prompt 04 de 20 — Dados, migrações e conteúdo inicial

Etapas anteriores necessárias — 03

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Consulte o diário e substitua a leitura provisória por PostgreSQL com Prisma. Modele a jornada da Orbyze de modo que uma revisão editorial preserve o histórico de quem já resolveu uma atividade.

## Implementação

1. Desenhe as relações em docs/engenharia/dados.md. Reserve tabelas de identidade compatíveis com Better Auth. Modele Article, Concept, ConceptEdge, Guide, Lesson, Exercise, Tool e Topic. Use identificadores estáveis, slugs únicos por tipo, chaves estrangeiras e revisões imutáveis. Separe a publicação vigente do rascunho em edição.

2. Vincule cada tentativa à revisão do exercício e a uma conta ou identidade visitante, com uma única origem válida. Modele favoritos, progresso, comentários e denúncias. Defina unicidade para favoritos, arestas direcionadas e chaves de repetição de tentativas por pessoa. Indexe leituras por status, data e tema.

3. Crie migrações incrementais e configure a extensão vetorial sem fixar o modelo de IA. Use uma transação para promover uma revisão. Evite exclusão em cascata de histórico de aprendizagem. Documente como reverter uma aplicação sem apagar dados e como ampliar o esquema nas próximas etapas.

4. Prepare uma carga de demonstração repetível com três artigos, seis conceitos conectados, três guias, um exemplo resolvido e dois exercícios por guia, quatro ferramentas e um rascunho extra. Identifique os exemplos como fictícios e restrinja a carga a desenvolvimento e testes. Conecte a listagem do Radar ao banco.

## Identidade do conteúdo e histórico

Defina uma raiz Content com tipo, slug, tema, estado e referência à revisão pública. Cada ContentRevision armazena número, autor, horário e dados validados por tipo. Use relações explícitas para conceitos, aulas e exercícios de modo que integridade e ordem possam ser verificadas. Garanta no banco que uma revisão publicada pertença ao conteúdo correto. Mantenha as respostas privadas fora do conjunto de campos retornáveis ao navegador, inclusive ao serializar relações aninhadas.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Restrições mínimas a implementar

~~~text
Content          UNIQUE(kind, slug)  +  INDEX(kind, status, publishedAt, id)
ContentRevision  UNIQUE(contentId, number)  +  UNIQUE(contentId, id)
ConceptEdge      UNIQUE(fromId, toId, kind)  +  CHECK(fromId <> toId)
GuideExercise    UNIQUE(guideRevisionId, position)  +  CHECK(position > 0)
Attempt          UNIQUE(actorId, idempotencyKey)  +  FK exerciseRevisionId
Favorite         UNIQUE(userId, guideId)
~~~

## Migrações e massa de referência

Modele Actor como origem estável de tentativas. Diferencie visitante de conta por tipo e associação válida a usuário. Prepare uma relação de importação de origem única para o destino, sem apagar o histórico original. Guarde horários com fuso, use UTC nas APIs e escolha identificadores determinísticos para fixtures. Se alguma restrição exigir SQL fora do Prisma, inclua-a na migração versionada e prove seu funcionamento com uma inserção inválida em teste.

Crie um manifesto de dados com chaves legíveis para os guias estudos, trabalho e desenvolvimento. Use duas atividades por guia e a mesma chave em todas as referências. Rode o seed em uma transação e identifique a origem dos exemplos. Uma nova execução atualiza somente registros sintéticos do manifesto. Um artigo real com slug conflitante deve interromper a operação sem alteração. Não execute a carga automaticamente na inicialização do servidor.

## Casos de teste e resultados esperados

- **T1** — Execute o seed duas vezes. Conte três artigos públicos de demonstração e um rascunho, seis conceitos, três guias, seis exercícios e quatro ferramentas. Um usuário de teste deve ver apenas os três artigos publicados.

- **T2** — Crie uma tentativa na revisão 1. Publique uma revisão 2 com outras opções. A tentativa deve manter a resposta e a explicação associadas à primeira revisão.

- **T3** — Force uma referência de conteúdo A para revisão de B e tente inserir a mesma posição duas vezes em uma trilha. Espere rejeição nas duas gravações e nenhuma publicação parcial.

## Validação e entrega

Aplique as migrações em banco descartável e execute a carga duas vezes. Confira contagens, ausência de órfãos e bloqueio de duplicatas. Faça o teste da listagem contra o banco real. Atualize o diário com o modelo e os comandos.

Entregue diagrama de relacionamentos, migrações, roteiro de seed e tabela de restrições com o teste que cobre cada uma. Inclua a consulta usada para verificar integridade após a carga.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

# Orbyze | Prompt 03 de 20 — Módulos e contrato da API

Etapas anteriores necessárias — 01 E 02

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia docs/operacao/execucao.md. Estruture o NestJS como monólito modular com Clean Architecture e entregue uma primeira consulta que atravesse a API e chegue ao frontend com tipagem verificável.

## Implementação

1. Organize identidade, editorial, aprendizagem, catálogo, comunidade e métricas por responsabilidade. Dentro de cada módulo, separe domínio, casos de uso, infraestrutura e apresentação. Mantenha entidades livres de NestJS e Prisma. Use interfaces nas dependências externas e exporte apenas as operações que outro módulo precisa consumir.

2. Implemente GET /api/v1/articles com um repositório de teste substituível e um caso de uso que só admita revisões publicadas. Retorne items e nextCursor. Ordene por publishedAt e id, com limite padrão de 12 e máximo de 50. Rejeite cursores inválidos. Documente datas em UTC e os campos nulos.

3. Padronize validação de entrada, códigos HTTP e respostas de erro com code, message, requestId e detalhes de campo seguros. Gere logs estruturados com duração e identificador de requisição. Remova cookies, credenciais, textos de usuários e respostas de exercícios dos registros.

4. Exporte OpenAPI do NestJS, gere o cliente TypeScript em packages/contracts e consuma a listagem em uma página de desenvolvimento. Adicione à integração contínua a verificação de divergência entre contrato e cliente. Não duplique interfaces manualmente no React.

## Responsabilidades por camada

Coloque ListPublishedArticles em editorial/application, a interface ArticleReader junto ao caso de uso, o adaptador substituível em infrastructure e o controller e DTOs HTTP em presentation. Use injeção de dependências para trocar o leitor em testes. O controller valida formato e converte a entrada. O caso de uso aplica visibilidade e ordenação. Nenhuma entidade de domínio deve atravessar diretamente o limite HTTP. Crie testes que exerçam o caso de uso sem inicializar o NestJS.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Exemplo de contrato público

~~~text
GET /api/v1/articles?limit=1&topic=trabalho
200 {"items":[{"id":"a3","slug":"atas","title":"Como conferir uma ata",
     "publishedAt":"2026-01-10T12:00:00Z"}],"nextCursor":"<opaco>"}
GET /api/v1/articles?limit=51
400 {"code":"INVALID_QUERY","message":"Use de 1 a 50.","requestId":"r1"}
~~~

## Paginação sem itens repetidos

Ordene de forma decrescente pela tupla publishedAt e id. Busque um item além do limite para saber se há próxima página. O cursor aponta para o último item devolvido. Inclua nele uma versão do formato e a identificação dos filtros. Decodifique, valide todos os campos e devolva INVALID_CURSOR se o tema mudar. Um cursor nunca dá permissão para acessar conteúdo não publicado. Use projeção explícita de campos para evitar vazamentos.

Dê ao endpoint um operationId estável e exemplos no OpenAPI. Exporte o esquema sem precisar iniciar banco ou Redis. Gere tipos e um cliente capaz de receber baseUrl, sinal de cancelamento e cabeçalhos por requisição. Teste o tratamento de respostas de erro sem corpo JSON. Um requestId novo deve acompanhar o erro e o log correspondente. No CI, regenere o contrato em diretório temporário e compare com o versionado.

## Casos de teste e resultados esperados

- **T1** — Prepare a3 e a2 com a mesma hora e a1 mais antigo. Com limite 1, espere a3, a2 e a1 nessa ordem. Na última resposta, nextCursor deve ser nulo. Use identificadores válidos e ordenáveis do esquema real.

- **T2** — Insira um artigo mais novo após ler a primeira página. Continuar pelo cursor não deve repetir o primeiro. Recomeçar a consulta sem cursor deve trazer a publicação nova.

- **T3** — Adicione um campo obrigatório no esquema de teste e mantenha o cliente desatualizado. A verificação de divergência precisa falhar. Regenere o cliente e faça a verificação passar de novo.

## Validação e entrega

Com Jest e Supertest, prove que dois itens com a mesma data não se repetem entre páginas e que um rascunho permanece oculto. Teste limite inválido e lista vazia. Compile o cliente e registre no diário o comando de regeneração.

Apresente o contrato gerado, uma requisição paginada e o teste de integração que consome a resposta pelo cliente TypeScript. Registre como adicionar um novo módulo sem criar dependência circular.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

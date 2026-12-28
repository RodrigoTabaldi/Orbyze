# Orbyze | Prompt 14 de 20 — Orbyze Hub e moderação

Etapas anteriores necessárias — 05, 07 E 08

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o registro de execução e entregue a comunidade do piloto. Concentre o Hub nas conversas dos artigos do Radar. Permita leitura pública, participação com conta e uma fila de denúncias acessível à moderação.

## Implementação

1. Implemente em /hub uma lista paginada de discussões com título do artigo, última atividade e link direto para o comentário. Nas páginas do Radar, exiba comentários e respostas de um nível. Mantenha o contexto ao voltar do login. Use apelido público e omita e-mail e informações internas do perfil.

2. Crie endpoints para publicar, responder, editar o próprio texto e denunciar. Valide tamanho, espaços em branco, estado do artigo, autoria e vínculo da resposta com o artigo correto. Aceite texto simples, limite a frequência e evite duplicação em nova tentativa após falha de rede.

3. Crie uma fila privada com motivo, data, referência e estado. Um moderador pode manter, ocultar ou restaurar um comentário com justificativa. Registre quem decidiu e quando, proteja a identidade de quem denunciou e impeça denúncias abertas duplicadas da mesma pessoa para o mesmo comentário.

4. Ao ocultar um comentário principal, preserve as respostas válidas com um marcador de remoção. Atualize também as prévias no Hub e os totais públicos. Artigos arquivados devem sair da listagem. Mostre regras de convivência, erro recuperável e confirmação de denúncia.

## Modelo da conversa

Use Comment com articleId, authorId, parentId opcional, body, status, version e datas. Cada resposta deve apontar para um comentário raiz do mesmo artigo. Use Report com motivo enumerado, estado e referência ao autor da denúncia, visível apenas à equipe autorizada. Registre as decisões em ModerationAction sem replicar o corpo do comentário em logs. Defina os limites iniciais de 2 a 1500 caracteres por mensagem e cinco publicações por minuto por conta.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Fluxo de escrita e moderação

~~~text
POST /api/v1/articles/{id}/comments   {"body":"Onde está o prazo?"}
POST /api/v1/articles/{id}/comments   {"parentId":"c1","body":"Na ata."}
POST /api/v1/comments/{id}/reports    {"reason":"spam"}
POST /api/v1/admin/reports/{id}/resolve
{"action":"hide","reason":"Publicidade repetida","version":1}
GET /api/v1/articles/{id}/comments?limit=20 -> threads[], nextCursor
~~~

## Estados e consistência de leitura

Use ordenação estável das raízes por data e id e respostas em ordem crescente. Paginar os pais não deve separar acidentalmente uma resposta de seu contexto. Limite a prévia a três respostas e ofereça “Ver todas” com paginação própria. Se o principal for ocultado, retire autor, texto e resumo dos retornos públicos, mas mantenha o identificador que ancora as respostas. Calcule os totais apenas de comentários visíveis. Impeça novas respostas a um item oculto.

Diferencie a denúncia em aberto da decisão. Um mesmo autor pode denunciar um item uma vez enquanto houver caso aberto. Duas pessoas podem reportá-lo de forma independente. Ao resolver, registre a decisão com justificativa e trate os outros casos referentes à mesma versão em uma transação. Uma decisão desatualizada retorna 409. Exiba no painel o motivo da última ação e exija nova justificativa para restaurar. Notifique a interface sobre o limite de frequência e permita tentar no prazo indicado.

## Casos de teste e resultados esperados

- **T1** — Crie uma raiz e quatro respostas. A primeira leitura deve trazer uma prévia com três e um controle para a quarta. Uma tentativa de resposta a uma resposta deve retornar 422.

- **T2** — Oculte a raiz e consulte o Hub, o artigo e o endereço direto do comentário. O texto e seu autor devem desaparecer das respostas públicas. As quatro respostas válidas continuam acessíveis.

- **T3** — Simule dois moderadores com decisões diferentes sobre o mesmo caso. Espere uma decisão efetiva e um conflito. Na sexta postagem dentro do minuto, confira 429 e o tempo para repetir.

## Validação e entrega

Teste com visitante, dois membros e um moderador. Publique, responda, denuncie e oculte. Verifique a ausência do texto removido nas respostas públicas, o bloqueio de edição por terceiros e o histórico privado. Registre a execução no diário.

Entregue a política de autorização, os testes do fluxo entre contas e uma captura da fila de denúncias. Mostre uma consulta de auditoria que permita identificar a decisão sem divulgar o denunciante ao público.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

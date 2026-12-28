# Orbyze | Prompt 02 de 20 — Ambiente local e integração contínua

Etapas anteriores necessárias — 01

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o registro de execução. Torne o projeto reproduzível em uma máquina limpa e permita que a equipe identifique qual dependência falhou antes de começar a programar.

## Implementação

1. Monte um Docker Compose de desenvolvimento com PostgreSQL, extensão pgvector, Redis e um capturador local de e-mails. Defina volumes nomeados, verificações de saúde e uma rede privada. Limite portas de desenvolvimento à máquina local. Separe bancos e chaves de fila dos testes.

2. Documente em .env.example apenas valores fictícios e classifique cada variável como pública, privada, obrigatória ou opcional. Valide os ambientes no início com Zod e Pydantic. Devolva o nome da configuração inválida sem expor o valor. Desative provedores de IA e login social por padrão.

3. Implemente /health/live e /health/ready. O processo da API deve responder enquanto estiver vivo. Sinalize indisponibilidade de leitura se o banco cair. Uma falha do Redis deve suspender os trabalhos da fila e preservar a consulta de artigos. Defina um comando único para subir os serviços e outro para encerrá-los sem apagar dados.

4. Configure GitHub Actions em pull requests para instalação fixa, lint, tipos, testes e build. Use dados descartáveis, permissões mínimas e cache associado aos lockfiles. Execute o equivalente localmente. Documente o diagnóstico por serviço e a recuperação após reinício.

## Configuração e ordem de inicialização

Centralize o carregamento da configuração por processo. Separe a URL de banco para migrações da conta de execução quando houver privilégios diferentes. A aplicação web conhece a origem pública e o endereço interno da API. Apenas os processos da fila recebem Redis. O FastAPI não recebe credenciais do banco. Defina um comando de diagnóstico que confirme as dependências sem imprimir as variáveis. Registre os nomes dos serviços em infra/compose.yaml.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Estados exigidos da API

~~~text
GET /health/live    200  {"status":"ok","service":"api"}
GET /health/ready   200  {"status":"ok","database":"up","queue":"up"}
GET /health/ready   200  {"status":"degraded","database":"up","queue":"down"}
GET /health/ready   503  {"status":"unavailable","database":"down"}
POST de nova tarefa 503  {"code":"QUEUE_UNAVAILABLE","retryable":true}
~~~

## Recuperação e isolamento

Use prazos de até dois segundos por verificação e execute sondagens independentes em paralelo. Não abra uma conexão nova por acesso. Durante a inicialização, o worker deve aguardar o Redis com tentativas espaçadas. Em SIGTERM, interrompa novas reservas de tarefas, aguarde o processamento em curso até o prazo configurado e feche conexões. A API continua atendendo leitura se o worker não iniciar. Dê à equipe um procedimento para isolar a falha.

No CI, crie banco e namespace de fila por execução. Adicione uma trava no comando de limpeza que rejeite bancos sem o sufixo de testes e ambientes externos. Antes da primeira migração, valide a disponibilidade da extensão vetorial no catálogo do PostgreSQL. Após a etapa 04, passe a executar as migrações em banco vazio no pipeline. Mantenha o job local e o job do CI usando os mesmos scripts da raiz.

## Casos de teste e resultados esperados

- **T1** — Remova temporariamente DATABASE_URL de um processo de teste. Ele deve recusar a inicialização, citar apenas o nome ausente e deixar os demais processos funcionando.

- **T2** — Grave um marcador no banco de desenvolvimento e execute a suíte em paralelo em dois bancos efêmeros. Ao final, o marcador original continua acessível e um teste não lê dados do outro.

- **T3** — Encerre e suba a pilha sem excluir volumes. Meça o tempo até a prontidão. Desative o Redis e confirme que o teste de leitura ainda passa. Restaure-o e espere o retorno ao estado normal.

## Validação e entrega

Em ambiente isolado, interrompa Redis e PostgreSQL separadamente. Comprove a mudança de estado e a recuperação. Reinicie o Compose e confirme a persistência de um registro de teste. Anote os resultados em docs/operacao/execucao.md.

Entregue os comandos exatos para subir infraestrutura, ver logs, testar saúde, executar o CI local e encerrar. Documente as portas, a finalidade de cada variável e o comportamento degradado esperado.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

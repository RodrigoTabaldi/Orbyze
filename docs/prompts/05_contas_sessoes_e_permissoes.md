# Orbyze | Prompt 05 de 20 — Contas, sessões e permissões

Etapas anteriores necessárias — 04

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário. Entregue cadastro, entrada e recuperação de acesso para a Orbyze. Mantenha leitura e exercícios disponíveis a visitantes. Centralize a identificação da pessoa e a autorização de cada operação no servidor.

## Implementação

1. Integre Better Auth ao NestJS e ao Prisma conforme a documentação da versão instalada. Ajuste as migrações de forma incremental. Implemente e-mail e senha, verificação de endereço, redefinição com validade limitada e saída com revogação da sessão. Use o capturador de e-mails no desenvolvimento e oculte Google quando não estiver configurado.

2. Configure origens permitidas, cookies de sessão HttpOnly, Secure em produção e política SameSite adequada. Proteja operações de escrita contra falsificação de requisições. Limite tentativas de autenticação. Evite revelar a existência de uma conta na recuperação e preserve apenas destinos internos válidos no retorno ao site.

3. Crie uma matriz de permissões. Membro gerencia os próprios dados e comenta. Editor revisa e publica. Moderador trata denúncias. Administrador concede papéis e consulta métricas privadas. Combine papéis explicitamente. Negue acesso por padrão e audite alterações. Um cadastro público nunca escolhe privilégios.

4. Entregue formulários acessíveis em português, erros por campo, estados de envio e retorno à tela anterior. Preserve a identidade visitante separadamente até a pessoa confirmar a importação na etapa 12. Documente um comando administrativo seguro para criar o primeiro administrador, sem senha padrão.

## Sessão compartilhada entre web e API

Monte o manipulador oficial do provedor em /api/auth e use /api/v1 para os recursos da Orbyze. Não implemente uma segunda emissão de tokens. Em chamadas feitas pelo Next.js no servidor, encaminhe somente o contexto necessário da requisição atual. Nunca use um cliente global que retenha cookies entre pessoas. Centralize a resolução da sessão em um adaptador. Obtenha papéis pelo identificador autenticado, ignorando dados de permissão enviados no corpo pelo cliente.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Matriz mínima de acesso

~~~text
GET   /api/v1/me                     sessão ativa -> id, displayName, roles
PATCH /api/v1/me                     membro -> altera apenas displayName
POST  /api/v1/admin/articles         editor -> cria rascunho
GET   /api/v1/admin/reports          moderador -> consulta denúncias
PUT   /api/v1/admin/users/{id}/roles administrador -> substitui papéis
Sem sessão -> 401   / papel ausente -> 403   / entrada inválida -> 400
~~~

## Estados da conta e retorno seguro

Na entrada, ofereça cadastro e recuperação. Após o cadastro, mostre o destino mascarado e a opção de reenviar a confirmação com intervalo configurável. Permita leitura e prática durante a espera. Exija endereço confirmado para publicar comentários e para funções administrativas. Na recuperação, retorne a mesma mensagem para endereços conhecidos e desconhecidos. Use o fluxo de uso único do provedor e revogue as sessões anteriores após redefinição da senha.

Implemente uma política central por operação. Ao revogar o papel de editor, a próxima tentativa de publicar deve falhar mesmo que a sessão permaneça ativa. Impedir a remoção do último administrador exige uma checagem transacional. Registre ator, alvo, papéis anteriores e novos, sem registrar conteúdo de tokens. Se a sessão expirar ao preencher um formulário, mantenha apenas o rascunho local permitido e ofereça autenticar novamente antes de reenviar.

## Casos de teste e resultados esperados

- **T1** — Capture a mensagem no serviço local, abra o link uma vez e confirme a conta. Na segunda abertura, espere uma tela de link inválido ou já utilizado, sem criar conta nova.

- **T2** — Use dois contextos Playwright simultâneos. Troque o nome da conta A e recarregue a conta B. Nome, permissões e cookies de B devem permanecer inalterados.

- **T3** — Conceda e retire a função de editor. Teste a política com a mesma sessão. Tente alterar roles pelo formulário de nome e verifique que nenhum privilégio muda. Execute a matriz completa quando os endpoints existirem.

## Validação e entrega

Teste cadastro até confirmação, token expirado, logout e sessão revogada. Prove com duas contas que os dados privados ficam isolados. Exercite respostas 401 e 403 e bloqueie autoelevação de perfil. Registre evidências no diário.

Entregue os testes dos guards, as telas de entrada e recuperação, o comando de criação inicial e um exemplo de auditoria com dados fictícios. Liste quais provedores foram efetivamente validados.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

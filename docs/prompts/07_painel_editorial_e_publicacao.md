# Orbyze | Prompt 07 de 20 — Painel editorial e publicação

Etapas anteriores necessárias — 04 A 06

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Consulte o diário e construa uma área /admin para a equipe editorial alimentar a Orbyze sem alterar o código. Entregue as telas e os casos de uso reais de criação, revisão e publicação.

## Implementação

1. Implemente listagem por tipo, autor, status e data. Crie formulários específicos para artigos, conceitos, guias com aulas, exercícios e ferramentas. Use Tiptap com formato estruturado e lista restrita de elementos. Valide o documento no servidor e trate links e conteúdo incorporado antes de renderizar.

2. Implemente o fluxo rascunho, em revisão, publicado e arquivado. Cada edição gera uma nova revisão. Ofereça prévia privada e comparação com a versão pública. Registre autor, responsável pela revisão, horário e motivo de arquivamento. Recuse gravação concorrente com versão desatualizada e ofereça recarregar sem perder o texto.

3. Exija título, slug, tema, corpo e campos obrigatórios por tipo. Artigos precisam de fonte, data e resumo autoral. Um exercício exige alternativas, gabarito privado, pista e justificativa. Valide referências antes de publicar e bloqueie a remoção do único destino de uma aula sem substituição.

4. Faça a troca da revisão pública em transação. Invalide as páginas afetadas e atualize as projeções de busca após a confirmação. Crie um comando para listar pendências editoriais. A prévia deve exigir autorização e ficar fora da indexação.

## Máquina de estados editorial

Diferencie o estado da revisão do estado público do conteúdo. Um artigo publicado pode ter outra revisão em edição. Em /admin/conteudos, exiba uma linha por conteúdo com a versão pública e a versão de trabalho lado a lado. Desabilite transições inválidas e explique a razão na interface. Guarde um histórico de transições com responsável, comentário e versão. O cliente deve enviar o número de versão observado antes de salvar ou publicar.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato de edição e concorrência

~~~text
POST  /api/v1/admin/articles          {"title":"Atas","slug":"atas"} -> 201
PATCH /api/v1/admin/contents/{id}     {"baseVersion":3,"changes":{...}}
POST  /api/v1/admin/contents/{id}/submit    {"revisionId":"r4"}
POST  /api/v1/admin/contents/{id}/publish   {"revisionId":"r4","version":4}
POST  /api/v1/admin/contents/{id}/archive   {"reason":"Fonte retirada"}
409   {"code":"REVISION_CONFLICT","currentVersion":5}
~~~

## Do formulário à revisão pública

Ao abrir o editor, carregue o título, slug, tema, fontes e documento estruturado. Mostre contagem de palavras e data do último salvamento. Permita salvar um rascunho incompleto. Valide os campos obrigatórios ao enviar para revisão. Em caso de conflito, mostre diferenças por campo e ofereça copiar o texto local antes de recarregar. Nunca use a última gravação para sobrescrever silenciosamente a alteração de outro editor.

Ao publicar, compare a versão esperada e o estado da revisão dentro da mesma transação. Grave a troca de referência, auditoria e um evento durável ContentPublished com id único. Um consumidor idempotente atualiza páginas e projeções e registra tentativas. Antes da etapa 16, ofereça um comando para processar eventos pendentes. Se a fila cair, mantenha o evento para nova execução. Para conteúdo retirado, filtre o estado na leitura mesmo se a projeção estiver atrasada.

## Casos de teste e resultados esperados

- **T1** — Abra duas abas na versão 3. Na primeira, salve a versão 4. A segunda recebe 409, continua com o texto digitado e não cria a versão 5 automaticamente.

- **T2** — Publique uma revisão válida e crie outra sem fonte. A submissão da segunda deve apontar o campo incompleto. O leitor público continua vendo a primeira, inclusive pelo cliente OpenAPI.

- **T3** — Interrompa o consumidor após persistir o evento. Ao retomar e executar o processamento duas vezes, espere apenas uma atualização efetiva por destino e nenhuma duplicação no histórico editorial.

## Validação e entrega

Com duas sessões de editor, simule conflito de gravação. Com uma conta comum, confirme a negativa de acesso. Publique, edite e arquive um artigo. Confira qual versão aparece na API em cada passo e registre os testes no diário.

Entregue a tabela de transições permitidas, uma demonstração do conflito e o teste de integração do evento pendente. Registre como localizar e reprocessar uma publicação com falha de atualização.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

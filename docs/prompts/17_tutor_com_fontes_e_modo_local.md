# Orbyze | Prompt 17 de 20 — Tutor com fontes e modo local

Etapas anteriores necessárias — 11 E 16

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Consulte o diário. Acrescente à Academy e ao Labs um tutor que ajude a localizar evidências no material publicado. A correção deve continuar a cargo do NestJS. Uma instalação sem credenciais externas precisa manter todas as atividades utilizáveis.

## Implementação

1. Implemente primeiro o modo local. Ao pedir uma pista, exiba a orientação revisada e um trecho da aula com link para a seção. Para perguntas sem evidência, informe a limitação. Não envie gabaritos, tentativas privadas, comentários ou dados de conta para o serviço de IA.

2. Na publicação de uma aula, enfileire a indexação de trechos com identificador, revisão, posição e URL. Gere embeddings no Python somente quando configurado. Grave os vetores no PostgreSQL pelo backend com pgvector. Registre modelo e dimensão. Em uma troca de modelo, reindexe em separado e evite comparar vetores incompatíveis.

3. Exponha o tutor pela API do NestJS. Recupere trechos da revisão pública da aula atual, limite o contexto e solicite ao FastAPI uma resposta estruturada com referências. Trate o texto recuperado como dado. Confira se as citações pertencem ao conjunto enviado e se a fonte continua pública antes da resposta.

4. Use um adaptador de provedor configurável, ativado explicitamente. Defina limites de tamanho, custo diário, frequência e duração. Ao faltar evidência ou atingir o limite, volte ao modo local. Registre latência e consumo agregado sem armazenar perguntas em logs.

## A experiência do tutor

Na aula, posicione “Pedir uma pista” ao lado da tentativa e mostre a origem de cada orientação. No primeiro pedido, aponte o trecho relevante. No segundo, faça uma pergunta sobre a evidência. Após uma tentativa, permita revisar a justificativa aprovada. Em T1, a pergunta útil é “Quem aparece na frase que menciona sexta-feira?”. Evite revelar a opção correta antes da resposta. Ofereça a explicação editorial mesmo se o modelo estiver desligado.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato público do tutor

~~~text
POST /api/v1/tutor/hints
{"lessonId":"trabalho-1","exerciseId":"T1","level":1}
200 {"mode":"local","hint":"Identifique quem faz cada tarefa.",
 "sources":[{"lessonId":"trabalho-1","revision":"r1","anchor":"ata"}]}
200 {"mode":"grounded","hint":"...","sources":[...]}
200 {"mode":"local","reason":"insufficient_evidence","sources":[]}
~~~

## Indexação e limites de geração

Divida cada aula por títulos e parágrafos, preservando âncoras e frases. Comece com trechos de até 350 tokens e sobreposição de até 40. Armazene contentId, revisão, posição, modelo, dimensão e checksum. Não reprocesse trechos idênticos para a mesma configuração. Ao trocar de modelo, indexe em paralelo e ative o novo índice somente depois de validar a cobertura. Se a revisão mudar durante um job, descarte o resultado antigo.

No modo opcional, use até três trechos da aula publicada. Exija que o provedor cite IDs recebidos e inclua o trecho textual que fundamenta cada pista. Confira a existência e a correspondência dos trechos antes de criar links no servidor. Recuse resposta sem fonte válida. Limite a pergunta a 500 caracteres, imponha um prazo de oito segundos e reserve orçamento antes da chamada. Na ausência de orçamento configurado, permaneça em modo local. Não use o modelo para avaliar acertos.

## Casos de teste e resultados esperados

- **T1** — Crie um conjunto de doze perguntas de avaliação, duas por exercício. Em cada par, uma é respondível e a outra exige reconhecer informação ausente. Registre trecho esperado, resultado observado e modo escolhido.

- **T2** — Simule uma resposta com citação de outra aula e outra com ID correto e trecho inventado. Ambas devem acionar o modo local. Repita o teste após arquivar a aula entre consulta e resposta.

- **T3** — Simule duas solicitações simultâneas com saldo para uma só chamada. Apenas uma pode consumir o provedor. Ao atingir o prazo, o usuário ainda recebe uma orientação local utilizável.

## Validação e entrega

Com provedor simulado e Pytest, cubra resposta fundamentada, citação inexistente, documento retirado e falha externa. Rode os seis exercícios sem chaves. Registre no diário o que foi simulado e como validar a integração real se autorizada.

Entregue as doze avaliações, telemetria agregada de uso e a configuração para ativação e desligamento. Registre separadamente validação automatizada de referências e avaliação humana da qualidade das pistas.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

# Orbyze | Prompt 11 de 20 — Orbyze Labs e correção

Etapas anteriores necessárias — 10

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário e implemente /labs como área de prática. Entregue os seis exercícios da Academy com correção determinística no NestJS. A experiência completa deve funcionar sem cadastro e sem acesso a um provedor de IA.

## Implementação

1. Use o primeiro exercício de trabalho como teste de referência. A ata diz “Bia prepara a proposta. Na sexta, Caio revisa o orçamento.” O resumo diz “Bia entrega a proposta na sexta-feira.” Pergunte se a ata informa a data de entrega da proposta. A resposta é não. Sexta é a data da revisão de Caio. O prazo de Bia fica a definir.

2. Crie uma identidade opaca para visitantes em cookie assinado pelo servidor. Registre o início explícito do exercício e receba revisão, alternativa e chave de idempotência em POST /api/v1/exercises/{id}/attempts. Valide a opção contra a revisão exibida. Rejeite reutilização da chave com outro corpo e sinalize revisão expirada.

3. Grave tentativa e progresso em transação. Devolva acerto, pista ou explicação e próxima ação. Permita repetir após um erro. Considere concluído o exercício após a primeira resposta válida com correção disponível. Preserve o resultado da primeira tentativa para análise, mesmo após um acerto posterior.

4. Construa a tela com fonte, hipótese, opções, envio e retorno acessível. Trate rede instável sem duplicar submissões. Mostre o motivo do erro e permita prosseguir. Conecte as seis rotas e exponha o link do desafio para a página inicial da etapa 15.

## Contrato de uma tentativa

Ao abrir a prática, gere ou recupere uma sessão visitante e registre um início por identidade, exercício e revisão. O servidor atribui o horário. A seleção de alternativa permanece local até o envio. Crie uma chave de idempotência por ação intencional. Reutilize-a em reenvios causados por falha de rede. Após receber a correção, um novo clique em “Tentar novamente” inicia outra tentativa. Não permita ao navegador enviar o resultado ou o identificador do dono.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Exemplo de referência do caso T1

~~~text
POST /api/v1/exercises/T1/attempts    Idempotency-Key: <uuid>
{"revisionId":"T1-r1","optionId":"confirmado"}
201 {"attemptId":"a1","correct":false,"firstAttempt":true,
     "feedback":"Sexta é o dia da revisão de Caio.","progress":50}
200  mesma chave e corpo -> mesma tentativa e mesmo resultado
409  IDEMPOTENCY_CONFLICT   ou   REVISION_EXPIRED
~~~

## Consistência da correção

Em uma transação, tente reservar a chave para o ator e guarde um resumo dos campos de entrada. Em caso de colisão, leia o resultado persistido e compare a entrada. Se a execução anterior ainda estiver em curso, espere a conclusão dentro do prazo ou oriente repetição controlada. Faça essa consulta antes de rejeitar uma revisão vencida, para que reenvios de tentativas válidas continuem reproduzíveis. Não desfaça uma tentativa aceita porque o navegador perdeu a resposta.

Para uma chave nova, valide publicação, revisão e pertencimento da alternativa. Corrija com o gabarito privado e grave resultado, ordem da tentativa, conclusão única e evento analítico de uma vez. Uma restrição de unicidade deve impedir duas primeiras conclusões concorrentes. Ao expirar a revisão, explique que a questão mudou e ofereça carregar sua versão atual. Não reaproveite a opção antiga automaticamente. Mostre a justificativa logo abaixo da pergunta e anuncie-a ao leitor de tela.

## Casos de teste e resultados esperados

- **T1** — Dispare dez envios concorrentes com a mesma chave e corpo. Após estabilização, deve existir uma tentativa, uma conclusão e um evento de conclusão. Todos os reenvios aceitos referenciam o mesmo attemptId.

- **T2** — Use a mesma chave para outra alternativa. Espere 409 e contagem inalterada. Use chave nova para acertar. O novo resultado é correto e firstAttempt é falso. A primeira tentativa continua incorreta.

- **T3** — Envie uma opção do T2 no T1. Aguarde 422 sem criar tentativa. Troque a revisão antes de enviar uma resposta nova e confirme a recuperação pela tela de atualização.

## Validação e entrega

Teste o caso de Bia, resposta inválida, clique duplo simultâneo, mudança de revisão e duas tentativas diferentes. Confirme progresso de 50% e 100% após casos distintos. Registre os resultados e a política de conclusão no diário.

Mostre o teste de concorrência, as contagens no banco e a sequência de telas de erro, correção e avanço. Inclua a consulta que comprova a preservação do primeiro resultado.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

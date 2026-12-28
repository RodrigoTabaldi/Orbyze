# Orbyze | Prompt 10 de 20 — Orbyze Academy e trilhas

Etapas anteriores necessárias — 07 A 09

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário e entregue três guias curtos em /academy. Cada guia precisa produzir um resultado observável, apresentar um exemplo resolvido e terminar com dois exercícios distintos preparados para o Labs.

## Implementação

1. Em “IA para estudos”, ensine a criar perguntas e indicar a frase que sustenta cada resposta. No primeiro exercício, peça para localizar uma evidência. No segundo, peça para detectar uma conclusão sem fonte. Escreva textos curtos e originais que permitam resolver os casos sem sair da página.

2. Em “IA no trabalho”, transforme uma ata em tarefas, responsáveis e prazos. Cadastre o caso de Bia e Caio para integração na etapa 11. No segundo caso, varie os nomes e retire o responsável. Em “Desenvolvimento com IA”, mostre um assistente que consulta um manual. Avalie a escolha do trecho correto e a resposta quando faltar informação.

3. Para cada guia, prepare objetivo, público, duração estimada, pré-requisito, exemplo resolvido passo a passo, dois casos, pistas e explicações. Separe dados públicos e gabaritos. Vincule conceitos do Atlas às aulas e disponibilize a leitura sem exigir cadastro. Verifique a sequência Radar, Contexto, IA no trabalho.

4. Implemente catálogo, detalhe, rota de aula, índice navegável e avanço para a prática. Derive o progresso dos dois exercícios distintos concluídos. Exiba progresso inicial zero quando não houver tentativas. Prepare a atualização após o Labs e o retorno à próxima atividade.

## Conteúdo completo de cada aula

Estruture cada guia em objetivo, exemplo anotado, regra para conferir a resposta, exercício orientado e desafio independente. Em estudos, use um aviso sobre biblioteca. Em trabalho, uma ata. Em desenvolvimento, um manual fictício. Para cada caso, escreva um trecho original, uma pergunta, alternativas plausíveis, o motivo da resposta certa e uma pista que ajude sem antecipar a solução. Use IDs estáveis no seed e nos testes de navegador.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Matriz de casos para fixtures privadas

~~~text
E1  “A biblioteca abre às 8h.”      Pergunta sobre abertura -> 8h
E2  “Em julho há plantão.”          Há horário informado? -> não
T1  “Na sexta, Caio revisa...”      Prazo da proposta de Bia -> a definir
T2  “Enviar a minuta até terça.”    Quem envia? -> responsável a definir
D1  “O histórico fica em Conta.”    Onde buscar histórico? -> Conta
D2  “Relatórios saem em CSV.”       Exporta em PDF? -> manual não informa
~~~

## Contrato, composição e progresso

Disponibilize GET /api/v1/guides e GET /api/v1/guides/{slug}. Retorne título, objetivo, duração, aulas ordenadas, revisão e referências públicas dos exercícios. Use GET /api/v1/me/progress para o estado pessoal, aceitando também a identidade visitante definida no Labs. Na ausência dela, retorne progresso vazio e permita a leitura. Não inclua correção na página pré-renderizada, no índice de busca, em metadados ou em componentes serializados.

Use um exemplo resolvido diferente dos dois exercícios de avaliação. Em trabalho, demonstre como transformar “Ana envia o contrato amanhã” em tarefa, responsável e prazo relativo, preservando a data sem inventar o calendário. Para E2, T2 e D2, explique por que uma informação ausente não autoriza concluir que o fato é falso. Defina ordem de retomada pelo primeiro exercício obrigatório ainda incompleto. Se um editor revisar uma questão, preserve o progresso pela identidade estável dela.

## Casos de teste e resultados esperados

- **T1** — Abra um guia como visitante novo. Espere “0 de 2” e acesso ao exemplo. Conclua o segundo caso primeiro. Na volta, a ação “Continuar” deve apontar para o primeiro caso, com 50% concluído.

- **T2** — Registre duas respostas à mesma questão. O total continua um. Ao finalizar a outra, mostre “2 de 2”, revisão das explicações e sugestão de um guia relacionado. Execute esse cenário com o Labs conectado.

- **T3** — Teste o JSON e o HTML público com uma marca sentinela inserida na justificativa privada de uma fixture. A marca precisa estar ausente antes do envio da resposta.

## Validação e entrega

Teste as três rotas, exemplos e vínculos, valide exatamente seis casos na carga do piloto e confira que a resposta da API pública não revela o gabarito. Registre no diário os identificadores estáveis usados na etapa seguinte.

Entregue os três exemplos resolvidos, os seis exercícios completos e um mapa de links com os artigos e conceitos de origem. Identifique os testes que exigem a integração da próxima etapa.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

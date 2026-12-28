# Orbyze | Prompt 12 de 20 — Meu espaço e retomada

Etapas anteriores necessárias — 05, 10 E 11

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Consulte docs/operacao/execucao.md. Implemente /meu-espaco para que a pessoa resolva exercícios antes de se cadastrar, decida se quer incorporar o progresso e retome o guia em outro dispositivo.

## Implementação

1. Após o login no mesmo navegador, consulte no servidor as atividades vinculadas ao cookie visitante. Mostre quantos guias e exercícios podem ser importados. Ofereça “Importar progresso” e “Agora não”. Sem confirmação, preserve os dados separados. Informe o prazo de retenção escolhido e implemente expiração e limpeza.

2. Crie um endpoint autenticado de importação. Confira a posse da sessão visitante e da conta atual. Em transação, associe os registros uma única vez, deduplique conclusões, preserve a primeira tentativa em ordem cronológica e recalcule a posição. Marque a origem como consumida e renove o identificador anônimo. Evite nova atribuição em outra conta.

3. Implemente favoritar e desfavoritar guias com operações idempotentes. Mostre progresso, última atividade, itens salvos e próxima prática pendente. Para um guia completo, ofereça revisão. Trate conteúdo arquivado com uma mensagem útil e preserve o histórico de conclusão.

4. Conecte a retomada ao cabeçalho e à página inicial. Após logout, limpe caches privados e separe a nova sessão visitante. Mantenha respostas privadas fora do cache público. Atualize o vínculo analítico sem duplicar a pessoa nas métricas.

## Vinculação da sessão de origem

Em Meu espaço, ordene os blocos por “Continuar”, “Favoritos” e “Concluídos”. No primeiro login após praticar, mostre uma prévia com os nomes dos guias, o número de atividades e a conta de destino mascarada. Em dispositivo compartilhado, a ação “Agora não” não deve revelar dados na conta. Preserve a possibilidade de retomar a decisão enquanto a sessão original estiver válida. Adote 30 dias como prazo configurável para o piloto e informe esse limite.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato de importação e favoritos

~~~text
GET  /api/v1/me/import-preview -> {"eligible":true,"uniqueExercises":2}
POST /api/v1/me/imports        {"confirm":true,"previewToken":"<curto>"}
201  {"importedAttempts":3,"newCompletions":1,"guideProgress":100}
PUT  /api/v1/me/favorites/guides/trabalho -> 204 inclusive ao repetir
DELETE /api/v1/me/favorites/guides/trabalho -> 204 inclusive se já ausente
GET  /api/v1/me/progress -> guias, totais e próxima atividade
~~~

## Conciliação de histórico

Emita um token de prévia com validade de dez minutos, vinculado à conta, à sessão de origem e à versão dos dados. Obtenha IDs no servidor. Bloqueie a origem durante a confirmação e confira se já foi consumida. Repetição pelo mesmo destino e chave deve devolver o recibo salvo sem exigir a antiga identidade ativa. Recuse qualquer outro destino. Se houver atividade posterior à prévia, solicite nova confirmação. Em caso de falha antes do commit, preserve a origem.

Não regrave horários das tentativas nem descarte repetições legítimas. Para cada exercício, ordene por hora original e ID para determinar primeira tentativa. Una conclusões por identidade do exercício e conte no máximo uma por guia e atividade. Recalcule eventos e agregados impactados, inclusive os dias anteriores da janela do Insights. Na limpeza de visitantes expirados, diferencie dados já incorporados dos dados descartáveis, para preservar a conta final.

## Casos de teste e resultados esperados

- **T1** — Prepare a conta com T1 concluído. No visitante, registre duas tentativas de T1 e uma de T2. Após confirmar, espere quatro tentativas históricas, duas conclusões distintas e 100% no guia trabalho.

- **T2** — Simule falha após criar o vínculo dentro da transação. Verifique rollback completo e refaça a operação. Em duas confirmações concorrentes para destinos diferentes, apenas uma deve obter a origem.

- **T3** — No dispositivo A, favorite e conclua o guia. No B, atualize a sessão e confira ambos. Saia no A, entre com outra conta e confirme que não aparecem favoritos, progresso ou convites da conta anterior.

## Validação e entrega

Com Playwright e dois navegadores isolados, conclua uma prática, recuse a importação e confirme a separação. Depois importe, favorite e retome no segundo navegador. Repita a operação e teste uma segunda conta. Registre evidências de isolamento e contagem.

Entregue testes da reconciliação, política de expiração e registros de contagem antes e depois. Documente como reproduzir uma importação incompleta usando apenas dados sintéticos.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

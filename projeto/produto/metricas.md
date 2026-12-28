# Métricas do piloto

Este documento define os indicadores antes da implementação das visualizações. Os horários são armazenados em UTC; o fuso de apresentação do piloto é `America/Cuiaba`, configurável. Semanas começam na segunda-feira local. As consultas devem ser recalculadas a partir dos dados persistidos, não somando contadores anteriores à importação.

## Pessoa e eventos

A pessoa é o ator canônico após resolver `visitor_imports.source_actor_id` para `target_actor_id`. `original_actor_id` mantém a origem para auditoria e jamais deve aparecer nos painéis. Um visitante sem conta pode ser contado mais de uma vez em navegadores ou dispositivos diferentes. Excluir atividade editorial, testes e robôs conhecidos exige uma classificação confiável na origem; não inferir essa classificação apenas de um identificador ou de um endereço IP.

| Evento               | Origem                                   | Identidade de deduplicação           | Horário      |
| -------------------- | ---------------------------------------- | ------------------------------------ | ------------ |
| `exercise_started`   | início explícito no Labs                 | início por ator, exercício e revisão | servidor UTC |
| `attempt_submitted`  | resposta válida persistida               | ID da tentativa                      | servidor UTC |
| `exercise_completed` | primeira resposta válida de um exercício | ator canônico e exercício            | servidor UTC |

Eventos devem guardar guia, tema, exercício, revisão e ator pseudônimo. Uma conclusão ausente nos eventos é reconstruída pela primeira tentativa válida persistida, preservando seu horário e resolução de identidade; reenvios idempotentes não criam nova tentativa. A atividade editorial, testes e robôs conhecidos devem ser excluídos antes de qualquer agregação. Registros sem classificação confiável não justificam declarar essa exclusão como concluída.

## Indicadores

- **Público:** pessoas distintas que concluíram por tema na janela móvel `[atualização − 30 dias, atualização)`. Contar uma pessoa uma vez por tema, mesmo com múltiplas práticas. Aplicar mínimo de dez antes de serializar; não fornecer filtros arbitrários nem totais que revelem grupos suprimidos. Se não houver tema elegível, exibir “Ainda não há dados suficientes”. Mostrar origem, período e instante da atualização. Recalcular a cada consulta.
- **Conclusões semanais privadas:** pessoas distintas com pelo menos uma conclusão em cada semana local. Apresentar as quatro semanas do piloto, com seus limites e fuso.
- **Primeiro exercício:** escolher o primeiro guia iniciado por pessoa ordenando por horário e ID do início. O primeiro exercício é o primeiro iniciado nesse guia. Numerador: iniciantes que concluíram esse exercício; denominador: pessoas que o iniciaram. Meta a testar: 60%.
- **Segundo caso:** no mesmo primeiro guia, selecionar o exercício de posição 2 e a primeira tentativa válida por horário e ID. Numerador: quem acertou essa primeira tentativa; denominador: quem tentou. Uma pessoa que começou pela posição 2 pode aparecer nos dois indicadores. Meta a testar: 70%.
- **Retorno:** primeira conclusão de cada pessoa; denominador apenas quando transcorridas pelo menos 168 horas de observação. Numerador: conclusão de exercício distinto entre 24 e 168 horas depois, inclusive. Repetição do mesmo exercício não conta. Meta a testar: 25%.

Exibir numerador e denominador em cada taxa. Denominador zero produz taxa nula e “Sem base para calcular”, nunca 0%. O período de coorte deve ser informado; os eventos de acompanhamento podem ocorrer depois do fim da coorte, até o instante de atualização.

## Reconciliação de referência e verificações

`node scripts/test-db-ephemeral.mjs insights.db-spec.ts` cria banco isolado, aplica as migrações e testa a API: **60/100 = 60%**, **28/40 = 70%** e **12/48 = 25%** com tentativas persistidas. Também verifica 9 e 10 participantes, importação e autenticação. `pnpm --filter @orbyze/api run test --runInBand test/pilot-calculations.spec.ts` fixa o relógio e testa limites de 30 dias, 23h59/24h/168h/168h01, repetição, base zero e fuso. Os dados de teste não são inseridos no banco de desenvolvimento.

## Operação e consultas reproduzíveis

As duas leituras são recalculadas a cada requisição, dentro de uma transação de leitura `REPEATABLE READ`. O indicador semanal e as taxas privadas usam as quatro semanas locais mais recentes, incluindo a semana corrente parcial; o fim é o instante da consulta. Configure `METRICS_TIME_ZONE=America/Cuiaba` ou outro nome IANA válido. `GET /api/v1/insights` é público e sem parâmetros; `GET /api/v1/admin/insights` exige sessão de administrador com e-mail confirmado. Ambos enviam `Cache-Control: no-store`. Exemplos, com a API local ativa:

```sh
curl http://127.0.0.1:3001/api/v1/insights
curl -H 'Cookie: <cookie-de-sessao-administradora>' http://127.0.0.1:3001/api/v1/admin/insights
```

O serviço recompõe conclusões das primeiras tentativas válidas persistidas por pessoa canônica e exercício. O evento de resposta fornece o guia, a posição e o tema históricos; se estiver ausente, a consulta tenta identificar o vínculo com a revisão do exercício vigente no momento e usa o tema atual do conteúdo como fallback. Assim, conclusões públicas e retorno não dependem de um evento de conclusão. Uma tentativa anterior à existência dos vínculos históricos ou cuja revisão não permita identificar o guia pode não entrar na taxa do segundo caso. Inícios explícitos são obtidos dos eventos `exercise_started`, não de inícios criados implicitamente por envios diretos. Os novos eventos guardam também a revisão e a posição do guia.

Para verificar os totais no próprio banco de teste, a fonte reproduzível é `apps/api/test/insights.db-spec.ts`; as regras de agregação executáveis são `apps/api/src/modules/metrics/domain/pilot-calculations.ts` e a consulta transacional é `apps/api/src/modules/metrics/infrastructure/prisma-metrics.service.ts`. Esses arquivos incluem resolução de importações e elegibilidade antes do cálculo; consultas SQL simplificadas que ignoram essas etapas não devem ser usadas para publicar números.

## Exclusões e limites

Contas com papel `EDITOR` ou `ADMIN` são excluídas automaticamente. Agentes com identificadores conhecidos de robôs no `User-Agent` são marcados ao iniciar ou enviar uma prática. A operação deve cadastrar os atores de testes conhecidos na tabela restrita `metrics_actor_exclusions`, com motivo `test`, `bot` ou `editorial`; a exclusão é aplicada também ao ator canônico após importação. Exemplo de manutenção por operador autorizado no PostgreSQL, substituindo o parâmetro por um ID obtido de forma segura:

```sql
INSERT INTO metrics_actor_exclusions (actor_id, reason)
VALUES (:'actor_id', 'test')
ON CONFLICT (actor_id) DO UPDATE SET reason = EXCLUDED.reason;
```

A detecção automática cobre apenas robôs que se identificam; ela não permite afirmar que todos os robôs ou testes desconhecidos foram detectados. Evite usar contas reais de leitores em testes. Registros anteriores à introdução das exclusões precisam ser identificados e cadastrados pelo operador. A retenção de visitantes configurada em `VISITOR_RETENTION_DAYS` pode remover dados antigos e, consequentemente, alterar agregados recalculados; planeje-a considerando a janela de 30 dias e o prazo de observação do piloto. Visitantes sem conta podem ser contados mais de uma vez em navegadores diferentes.

A consulta independente [consultas-metricas.sql](consultas-metricas.sql) reproduz o agregado público com `psql -v as_of="2026-12-28T04:00:00Z" -f docs/produto/consultas-metricas.sql`. Ela preserva a supressão e não imprime identidades. Para a reconciliação das três taxas, utilize a coorte executável de `insights.db-spec.ts`, que fixa os horários relativos e verifica o JSON administrativo.

# Orbyze Radar | Manifesto Editorial e Referências Verificadas (Etapa 08)

Este manifesto registra os três textos inaugurais do **Orbyze Radar**, separando explicitamente afirmações sustentadas por fontes primárias/documentação oficial de observações autorais da Orbyze, além de declarar com transparência o estado atual da revisão editorial humana.

---

## 1. Relação de slugs, tipos e vínculos (Jornada Radar → Atlas → Academy)

| #   | Slug                                     | Tipo editorial                     | Tema              | Destaque? | Conceito vinculado (Atlas) | Guia vinculado (Academy) | Status de revisão editorial                                              |
| --- | ---------------------------------------- | ---------------------------------- | ----------------- | :-------: | -------------------------- | ------------------------ | ------------------------------------------------------------------------ |
| 1   | `como-conferir-uma-ata-com-ia`           | `analysis` (Análise)               | `trabalho`        |  **Sim**  | `instrucao`                | `trabalho`               | Fontes verificadas em 2026-12-27 · **Revisão editorial humana pendente** |
| 2   | `o-que-muda-com-busca-por-fontes`        | `analysis` (Análise)               | `estudos`         |    Não    | `contexto`                 | `estudos`                | Fontes verificadas em 2026-12-27 · **Revisão editorial humana pendente** |
| 3   | `quando-consultar-um-manual-com-rag`     | `editorial_guide` (Guia editorial) | `desenvolvimento` |    Não    | `rag`                      | `desenvolvimento`        | Fontes verificadas em 2026-12-27 · **Revisão editorial humana pendente** |
| 4   | `rascunho-demo-checklist-modelos-locais` | `news` (Notícia — rascunho)        | `trabalho`        |    Não    | —                          | —                        | **Rascunho de teste (`DRAFT`)** — bloqueado com `404` em rotas públicas  |

### Links de teste da jornada no ambiente local (`http://127.0.0.1:3000`)

- Listagem do Radar: `/radar`
- Filtro por tema `trabalho`: `/radar?topic=trabalho`
- Filtro por tipo `analysis`: `/radar?type=analysis`
- Artigo 1 (Análise em destaque): `/radar/como-conferir-uma-ata-com-ia`
- Artigo 2 (Análise com data de revisão): `/radar/o-que-muda-com-busca-por-fontes`
- Artigo 3 (Guia editorial): `/radar/quando-consultar-um-manual-com-rag`
- Rota de rascunho (deve retornar HTTP `404`): `/radar/rascunho-demo-checklist-modelos-locais`
- Destinos da jornada: `/atlas` e `/atlas/[slug]` (Etapa 09) e `/academy` e `/academy/[slug]` (Etapa 10), já conectados diretamente nos blocos relacionados do Radar.

---

## 2. Manifesto de fontes primárias verificadas

| Artigo (slug)                        | Afirmação verificável                                                                                                                                                 | Referência primária / oficial                                                                                                                       | Data da fonte                 | Data de acesso | Responsável pela revisão                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------- | ------------------------------------------------------------------------- |
| `como-conferir-uma-ata-com-ia`       | Confabulação é formalizada como um dos 12 riscos centrais de IA generativa (conteúdo afirmado com confiança porém falso ou sem respaldo), exigindo supervisão humana. | [NIST AI 600-1 — Generative Artificial Intelligence Profile](https://doi.org/10.6028/NIST.AI.600-1)                                                 | 2024-07-26                    | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |
| `como-conferir-uma-ata-com-ia`       | Delimitar texto de referência e instruir saída explícita de informação insuficiente reduz invenções em tarefas de resumo.                                             | [OpenAI Prompt Engineering Guide — Provide reference text](https://platform.openai.com/docs/guides/prompt-engineering)                              | Contínua (doc oficial)        | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |
| `o-que-muda-com-busca-por-fontes`    | Permitir que o modelo admita desconhecimento e exigir citações literais antes da análise reduz deriva de paráfrase e alucinações.                                     | [Anthropic Platform Docs — Reduce hallucinations](https://docs.anthropic.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations) | Contínua (doc oficial)        | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |
| `o-que-muda-com-busca-por-fontes`    | Recursos nativos de citação vinculam afirmações geradas a passagens verificáveis dos documentos fornecidos.                                                           | [Anthropic — Introducing Citations on the Anthropic API](https://www.anthropic.com/news/introducing-citations-api)                                  | Anúncio oficial               | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |
| `quando-consultar-um-manual-com-rag` | RAG combina memória paramétrica com recuperação não-paramétrica atualizável para tarefas intensivas em conhecimento com proveniência.                                 | [Lewis et al. (2020) — Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (arXiv:2005.11401)](https://arxiv.org/abs/2005.11401)       | 2020-05-22 (v4 em 2021-04-12) | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |
| `quando-consultar-um-manual-com-rag` | Instruções explícitas para responder apenas com base no texto fornecido e declarar ausência evitam preenchimento por memória.                                         | [OpenAI Prompt Engineering Guide — Provide reference text](https://platform.openai.com/docs/guides/prompt-engineering)                              | Contínua (doc oficial)        | 2026-12-27     | Verificação técnica automatizada; **aprovação humana editorial pendente** |

---

## 3. Separação entre fontes de terceiros e observações autorais

- **Afirmações de terceiros:** sempre vinculadas diretamente ao link descritivo na seção _O que mudou_ e repetidas no bloco estruturado de _Fontes verificadas_ com a afirmação sustentada.
- **Observações e exemplos autorais da Orbyze:** identificados explicitamente com o rótulo _"Observação autoral da Orbyze"_ (exemplo de Bia e Caio na revisão de ata; exemplo dos 40 alunos/4 semanas no confronto com a fonte; comparação entre resposta sem referência vs. recuperação filtrada por revisão publicada).
- **Limitações concretas:** cada um dos três artigos documenta ao menos uma limitação operacional real, sem prometer precisão sem teste documentado.

---

## 4. Pendências antes de publicação externa

1. **Revisão editorial humana final:** nenhum dos três textos passou ainda por aprovação editorial humana da equipe da Orbyze; os textos estão sinalizados com `editorialReviewStatus: "pending_human_review"` e autoria `"Redação Orbyze (revisão humana pendente)"` até validação editorial real.
2. **Datas de publicação em produção:** as datas `2026-01-10` a `2026-01-12` usadas na carga local permanecem como datas determinísticas de desenvolvimento/testes e devem ser substituídas pela data real de publicação editorial no lançamento.
3. **Links de Atlas e Academy:** os blocos relacionados exibem título e resumo do conceito/guia quando publicados no banco e já vinculam diretamente para `/atlas/[slug]` e `/academy/[slug]`.

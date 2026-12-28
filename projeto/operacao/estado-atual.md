# Fase atual do projeto

**Atualizado em 28/12/2026 · Ambiente de trabalho: `D:\Orbyze`**

## Situação

A Orbyze está na fase de **estabilização pré-publicação**. O monorepo, as áreas centrais do produto, a infraestrutura local e os principais fluxos automatizados já existem. Isso ainda não equivale a um MVP pronto para publicar: há um bloqueio funcional interno e validações de produção que dependem de configuração real.

## Concluído e verificado

- Frontend, API, worker, serviço Python, contratos e persistência estão presentes no monorepo.
- Há registros de `pnpm check` e build aprovados em D:, mas eles antecedem a sincronização mais recente de código; devem ser repetidos na árvore atual.
- Fluxos de autenticação, Labs, Hub, busca e Meu Espaço têm resultados E2E registrados; Redis e worker também têm teste de integração registrado.
- Backup e restauração foram ensaiados com dados sintéticos em banco descartável.
- Orca e Docker usam diretórios no D:. A organização de documentos e evidências está no [índice da documentação](../README.md).

## Bloqueios para declarar o MVP viável

A reorganização de navegação prevê Artigos científicos como área própria, ainda sem acervo ou cadastro editorial específico. A Comunidade continua baseada em discussões de artigos; o formato de fórum com publicações independentes é um objetivo futuro.

1. **Radar automático:** falta fechar o fluxo de ponta a ponta para fontes, persistência de sugestões, agendamento, consumo da fila e revisão editorial no produto.
2. **Reteste integrado:** repetir a validação completa depois das últimas mudanças, incluindo o worker real e concorrência com processamento manual; repetir testes com banco e navegador após a migração.
3. **Revisão de produto e segurança:** concluir a revisão das jornadas, acessibilidade, permissões, agentes e prompts.
4. **Produção real:** configurar e testar SMTP autenticado, domínio e TLS; revisar conteúdo e fontes com responsáveis humanos; reconstruir e validar as imagens finais; executar ensaio de backup e restauração com a configuração de implantação pretendida.

## Decisão

**Não publicar ainda.** Nenhuma publicação foi feita. O histórico dos comandos, resultados e limitações está em [`mvp-acompanhamento.md`](mvp-acompanhamento.md); os procedimentos de deploy e operação estão em [`operacao.md`](operacao.md).

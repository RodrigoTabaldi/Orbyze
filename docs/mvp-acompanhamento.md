# Acompanhamento do MVP — 28/12/2026

## Produto e arquitetura

Plataforma de IA em português com Radar, Atlas, Academy, Labs, Tools, Hub e Insights. Monorepositório com Next.js, NestJS, PostgreSQL/Prisma, Redis/BullMQ e serviço Python. Conteúdo de demonstração não é conteúdo editorial aprovado para produção.

## Verificações e andamento

- Build de produção inicial: passou.
- Verificação inicial: falhou na formatação de seis arquivos; demais verificações serão repetidas.
- PostgreSQL, Redis e Mailpit locais acessíveis; integração de banco em execução com migrações em banco descartável.
- Correção em andamento: autenticação SMTP e saída de rede da API em produção, com TLS obrigatório para SMTP de produção.
- O worker possui processador de coleta que falha deliberadamente e reconhece outras tarefas sem processamento; é necessário investigar as filas e sua integração antes de declarar o MVP viável.

## Dependências externas para publicação

Domínio, TLS, infraestrutura, SMTP autenticado e entrega real, credenciais privadas, revisão humana das fontes e conteúdo, backup e restauração comprovados ainda dependem do ambiente e responsáveis. Nenhuma publicação foi feita.

## Estado após correções iniciais

- SMTP: implementados usuário/senha e TLS implícito ou STARTTLS obrigatório em produção; API recebeu rede de saída. Entrega real, configuração do provedor e restrição de saída por firewall continuam pendentes.
- A rota de diagnóstico de filas recusa requisições em produção. O worker não marca mais indexação não implementada como concluída; coleta e indexação automáticas ainda precisam ser integradas. O processamento manual do outbox existente não substitui esse fluxo.
- Corrigida limpeza da suíte de integridade que deixava conteúdo conflitante para a suíte seguinte. Na segunda execução, 34 testes de banco passaram e um excedeu 5 s durante execução simultânea de outras suítes; repetir isoladamente.
- Teste de Meu Espaço falhou ao conectar ao banco fixo inexistente na porta 5450. O roteiro precisa preparar e limpar sua própria infraestrutura e ser reexecutado.
- `pnpm check` em paralelo com teste de banco falhou por falta de memória em workers Jest; limite de workers ajustado e verificação em repetição sequencial.
- A revisão integral do produto, segurança, agentes, prompts, jornadas, SMTP real, infraestrutura de produção e validação ponta a ponta permanecem incompletas. Não liberar o MVP.

## Retestes

- Verificação sequencial: lint, tipos e 74 testes da API passaram; a etapa Python identificou formatação pendente. Após formatar, Ruff, Mypy e 23 testes Python passaram.
- Banco sequencial: detectada outra contaminação entre suítes, por tópico com slug duplicado; acrescentada limpeza no início da suíte Meu Espaço, protegida pela verificação do nome do banco de teste. Reteste em andamento.

- Reteste final do banco descartável: 10 migrações aplicadas, 12 suítes e 35 testes aprovados; recursos de teste removidos.
- Build de produção após as alterações: aprovado. A verificação completa anterior parou na formatação Python, corrigida e validada separadamente; ainda falta repetir o comando integral após todas as alterações.

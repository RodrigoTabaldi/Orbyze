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

## Continuação — 28/12/2026

- Meu Espaço: roteiro cria banco e namespace descartáveis, aplica migrações e carga sintética, e limpa os recursos. Chromium passou a importação, adiamento, favoritos, retomada em segundo contexto e isolamento após troca de conta. Corrigida hidratação do formulário de login e tratamento de falha ao sair. O servidor Next registrou erro de stream durante navegação, embora o roteiro tenha concluído; investigar se persiste em produção.
- Indexação: worker chama rota interna autenticada da API, que processa a outbox com bloqueio transacional PostgreSQL e reconcilia pendências enquanto o processo está ativo, inclusive se o Redis cair depois da inicialização; pendências novas têm prioridade sobre falhas antigas. Teste de banco verificou recusa sem segredo, processamento, projeção e idempotência. Ainda falta teste integrado que acione o worker real e verificação de concorrência com processamento manual.
- Configuração de produção: `WORKER_INTERNAL_SECRET` e `AI_INTERNAL_SECRET` devem ter ao menos 32 caracteres e valores próprios. O provedor de IA habilitado sem adaptador real agora falha na inicialização, em vez de usar simulador. O modo local continua disponível.
- Recuperação: em PostgreSQL descartável com 10 migrações e carga sintética, o backup passou validação de integridade e a restauração isolada preservou 23 conteúdos e 23 revisões. Corrigidos transferência do dump no Windows, espera pelo servidor final e restauração sem proprietário/ACL. A comparação não valida dados de produção, permissões, tentativas ou favoritos preenchidos.
- `pnpm check`: passou; 74 testes API, 24 web, 6 contratos, 3 worker e 24 Python. E2E de autenticação e Labs passaram, assim como Meu Espaço. Necessário repetir build e integração completa após todas as mudanças.
- **Bloqueio interno restante:** coleta Radar ainda não tem cadastro de fontes, persistência de sugestões, agendamento, consumidor e painel. O transporte Python isolado não constitui o fluxo de produto. Revisão completa das jornadas, acessibilidade, segurança e produção ainda não foi demonstrada.

## Interrupção por capacidade do ambiente

- O build Docker com Node 26 expôs ausência de Corepack e OpenSSL; o Dockerfile foi corrigido. Uma tentativa anterior compilou os pacotes, mas falhou na cópia para runtime quando o armazenamento do Docker ficou somente leitura. A imagem final corrigida não foi reconstruída nem validada.
- A unidade C: ficou com aproximadamente 12 MB livres. A revisão automática bloqueou a remoção recursiva de artefatos de build gerados neste repositório, inclusive com caminho literal; não foi fornecida razão mais específica. É necessário liberar espaço e recuperar o Docker antes de executar builds ou testes de escrita. Artefatos de teste identificados: `apps/web/.next-e2e-meu-espaco`, `.next-e2e-15` e `.next-e2e-labs`; `.next` é um build regenerável.
- O fluxo de coleta Radar continua sem implementação completa. Revisão integral de segurança, prompts, acessibilidade e produção, SMTP real e publicação continuam pendentes. O MVP não está liberado.
- Worker com Redis real: teste de integração passou; o endpoint editorial e o processamento manual também foram testados com bloqueio concorrente no PostgreSQL. Navegador: autenticação, Labs, Hub, busca e Meu Espaço passaram; em busca verificou-se apenas um início de prática por revisão.

## Migração do repositório para D:

- Projeto copiado para `D:\Orbyze`, com histórico Git, alterações não commitadas e arquivos locais preservados. Foram comparados 509 arquivos versionados ou novos por SHA-256; a integridade do histórico Git passou em `git fsck --connectivity-only`.
- Dependências Node e Python reinstaladas no destino; cache de instalação e arquivos temporários usados na migração ficaram em `D:\Orbyze-cache`. O build de produção passou a partir do novo caminho.
- O Orca foi configurado para novos workspaces em `D:\Orca\workspaces`, e `D:\Orbyze` foi adicionado como projeto. O Docker Desktop foi migrado para `D:\DockerDesktop\DockerDesktopWSL`; os serviços PostgreSQL, Redis e Mailpit voltaram saudáveis, e os volumes existentes continuam presentes. A remoção da cópia em C: depende da conclusão segura da sessão que ainda está aberta nela.
- Os bloqueios funcionais e de publicação registrados acima continuam em aberto; a migração não constitui liberação do MVP.
- `pnpm check` passou no novo caminho após ajuste de formatação do registro; a verificação incluiu lint, tipos e testes TypeScript/Python. Os testes com banco real e navegador não foram repetidos nesta migração.

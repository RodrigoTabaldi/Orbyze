# Orbyze | Prompt 20 de 20 — Publicação e operação do MVP

Etapas anteriores necessárias — 19

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário e o relatório de validação. Prepare uma versão reproduzível da Orbyze para uma VPS Linux com Docker Compose e Nginx. Faça um ensaio local completo. Só altere infraestrutura externa com autorização e acesso ao destino correto.

## Implementação

1. Crie imagens de produção em múltiplas etapas para web, API, worker e Python. Use processos sem privilégios e fixe a versão de cada imagem pelo commit. Isole PostgreSQL, Redis e FastAPI na rede interna. Configure proxy para web e /api, HTTPS no domínio autorizado, limites de corpo e tempos de espera. Separe segredos dos arquivos versionados.

2. Prepare no GitHub Actions a entrega após o CI, com homologação, verificação de saúde e aprovação de produção. Faça backup antes de migrar. Aplique migrações compatíveis com a versão anterior em um único processo. Valide o conteúdo real aprovado. Bloqueie dados de demonstração e servidores de e-mail de teste em produção.

3. Documente em docs/operacao/operacao.md como restaurar uma cópia em banco isolado, verificar contagens e retornar à imagem anterior. Ensaie a recuperação. Inclua diagnóstico de filas paradas, erros de API, espaço em disco e falhas de envio. Defina responsáveis a designar, limites de alerta e como desativar o tutor.

4. Execute testes rápidos de leitura, autenticação, tentativa, retomada e painel em homologação ou no ensaio local. Revise domínio, e-mail, fontes, papéis e backups. Registre o ambiente realmente usado. Se houver bloqueios, prepare comandos e variáveis pendentes sem publicar.

## Estrutura de entrega e configuração

Crie infra/compose.prod.yaml, configuração do Nginx, scripts de backup, restauração, diagnóstico e verificação pós-entrega. Forneça um modelo de variáveis sem credenciais. Configure origens e URLs canônicas por ambiente. Exponha publicamente apenas o proxy e mantenha os serviços internos em rede privada. Registre identificadores das imagens anterior e candidata, versão da migração e cópia recuperável. Faça o ensaio em projeto Compose isolado, sem apontar para volumes ou bancos existentes.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Sequência mínima do ensaio

~~~text
01  validar configuração -> conferir ambiente e identificação do destino
02  gerar backup -> verificar arquivo -> restaurar em banco temporário
03  aplicar migração uma vez -> iniciar API, worker, Python e web
04  verificar prontidão -> testar leitura, login e gravação de tentativa
05  simular falha local -> retornar à imagem anterior -> repetir testes
06  registrar versão, tempos, resultado e decisão de liberação
~~~

## Plano de recuperação e observação

Antes da migração, registre contagens por tabela e identifique a última versão compatível com o esquema novo. Valide uma restauração real em destino descartável, incluindo referências de revisões, tentativas e favoritos. Se a migração impedir o retorno do aplicativo anterior, exija uma estratégia em duas entregas, primeiro ampliando o esquema e só depois removendo campos antigos. Restaurar backup sobre produção pode perder gravações posteriores. Nunca automatize essa decisão como resposta padrão a uma falha de aplicação.

Comece com alertas para indisponibilidade em três sondagens seguidas, fila mais antiga acima de dez minutos e disco acima de 80%. Use cópia externa protegida e política de retenção documentada antes da liberação real. Registre como interromper coleta, desligar tutor, restringir cadastros e manter leitura pública. Verifique domínio, HTTPS, envio de confirmação, links de recuperação, administrador inicial e ausência de dados sintéticos. Documente o responsável pela decisão final.

## Casos de teste e resultados esperados

- **T1** — No ensaio isolado, force a candidata a falhar na prontidão. A liberação deve parar antes da troca de tráfego. Registre o tempo para recuperar a versão anterior e o estado dos dados.

- **T2** — Crie uma conclusão após o instante do backup e depois reverta apenas a imagem compatível. Confirme que a conclusão continua disponível. Restaure o backup somente no banco de teste e documente a diferença esperada.

- **T3** — Simule falta de credencial de e-mail e ausência de conteúdo aprovado. O relatório deve bloquear o lançamento público e listar as duas pendências sem impedir o ensaio local com dados de demonstração.

## Validação e entrega

Entregue o relatório final por área, com versão, testes, evidências, riscos, reversão e decisão de liberar ou adiar. Distinga ensaio local, homologação e produção. Inclua URL somente se verificada. Feche o diário com o plano de acompanhamento das quatro semanas.

Entregue um roteiro operacional executável, relatório de restauração e decisão fundamentada de lançar ou adiar. Para cada semana do piloto, indique qual métrica revisar e que decisão tomar se a meta não for atingida.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

# Orbyze | Prompt 01 de 20 — Base do repositório

Etapa inicial do projeto.

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Atue como engenheiro responsável pelo MVP da Orbyze. Prepare uma base executável para uma plataforma em português que conecta notícias de IA, conceitos, guias e exercícios. Trabalhe nos arquivos reais do projeto.

## Implementação

1. Inspecione o repositório, instruções locais, branches, mudanças pendentes e ferramentas disponíveis. Preserve trabalho anterior. Se uma peça já existir, integre-a e registre a decisão. Consulte a documentação oficial para escolher versões estáveis compatíveis. Fixe runtimes, gerenciadores e dependências em arquivos de versão e lockfiles.

2. Organize um monorepo com pnpm e Turborepo. Use apps/web para Next.js com React e TypeScript, apps/api para NestJS, apps/worker para BullMQ e services/ai para Python com FastAPI, Pydantic e uv. Separe packages/contracts e configurações comuns. Ative TypeScript estrito, lint e formatação.

3. Crie uma página inicial identificada como Orbyze, uma rota de saúde em cada API e um comando de diagnóstico do worker. Garanta que a instalação não exija chaves pagas. Descreva no README os comandos para Windows e Linux. Registre em uma decisão de arquitetura por que as regras do produto ficam no NestJS.

4. Crie docs/operacao/execucao.md com o estado inicial. Oriente as próximas etapas a ler esse registro, alterar apenas o necessário, validar o resultado e acrescentar arquivos, comandos executados, falhas e próximo passo. Proíba segredos, exclusões destrutivas e resultados de teste inventados.

## Fronteiras do monorepo

Exponha comandos na raiz e delegue a execução para o pacote proprietário. Um comando que falha em qualquer pacote deve encerrar com código diferente de zero. Use scripts portáveis em vez de depender de Bash. A aplicação web só importa o cliente público e componentes de interface. API e worker podem compartilhar esquemas de fila, nunca o processo HTTP do outro. Inclua uma verificação automática de importações proibidas entre pacotes.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Contrato de execução local

~~~text
pnpm setup:local   -> instala dependências Python a partir de uv.lock
pnpm dev           -> web :3000, API :3001 e IA :8000, com logs separados
pnpm worker:check  -> valida o carregamento e termina sem consumir filas
pnpm check         -> lint, tipos e testes TypeScript e Python
pnpm build         -> produz artefatos de produção e valida imports Python
~~~

## Primeira integração verificável

Em apps/api/src, separe bootstrap e criação do aplicativo para o Supertest. Em services/ai/app, exponha uma fábrica testável. Defina GET /health/live com status 200 e campos service e status para ambos. No Next.js, consuma a API por uma URL interna configurável durante a requisição. Mostre o estado de conexão apenas na tela de diagnóstico de desenvolvimento. Nenhuma chamada de rede deve ser necessária durante a compilação do site.

Em docs/engenharia/adr/001-arquitetura.md, desenhe o percurso navegador, Next.js, API e persistência. Registre por que Python ficará restrito à coleta e ao tutor e como os contratos serão versionados. Separe tarefas determinísticas que podem usar cache das tarefas persistentes. Declare quais variáveis alteram o resultado da compilação. Se encontrar uma estrutura já funcional, registre um mapa das equivalências antes de mover arquivos.

## Casos de teste e resultados esperados

- **T1** — Em uma cópia temporária sem node_modules ou ambiente virtual, instale com pnpm install --frozen-lockfile, rode a preparação e compile. Os arquivos de lock devem permanecer sem alterações.

- **T2** — Desligue apenas o FastAPI no ambiente descartável. A página Orbyze e a rota de saúde do NestJS devem continuar respondendo. Reinicie o serviço e confirme que a porta foi liberada corretamente.

- **T3** — Use um teste isolado de arquitetura para simular uma dependência de apps/web para apps/api. O verificador precisa falhar com o caminho do import. Retire apenas o exemplo temporário e repita a validação.

## Validação e entrega

Instale a partir dos lockfiles, rode lint, tipos, compilação e testes mínimos de cada aplicação. Confira a página e as duas rotas HTTP. Mostre os comandos reproduzíveis e identifique qualquer verificação bloqueada pelo ambiente.

Inclua no README a árvore de diretórios reduzida e uma sequência executável de instalação, inicialização e encerramento. Registre no diário as versões efetivamente instaladas e qualquer desvio da organização proposta.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

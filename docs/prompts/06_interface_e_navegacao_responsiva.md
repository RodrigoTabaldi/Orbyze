# Orbyze | Prompt 06 de 20 — Interface e navegação responsiva

Etapas anteriores necessárias — 03 A 05

Atue como engenheiro de software responsável pela Orbyze, uma plataforma de IA em português. Respeite as instruções do repositório. Use o histórico em docs/operacao/execucao.md quando existir. Mantenha Next.js com React e TypeScript, NestJS modular, PostgreSQL com Prisma e um serviço Python com FastAPI. Trabalhe apenas no escopo desta etapa e de suas dependências.

## Objetivo

Leia o diário. Implemente a estrutura de navegação da Orbyze em Next.js com App Router. Use uma linguagem editorial em português, com títulos fortes, texto legível, espaço em branco e contraste alto. Priorize a tarefa que a pessoa quer concluir.

## Implementação

1. Crie uma marca tipográfica Orbyze e um símbolo orbital simples em SVG. Defina tokens de tipografia, espaçamento, cor, foco e movimento com Tailwind CSS e componentes acessíveis do shadcn/ui. Monte botões, campos, cartões de leitura, indicadores de progresso, alertas, diálogos e esqueletos de carregamento reutilizáveis.

2. Organize Início, Radar, Atlas, Academy, Tools, Labs, Hub, Insights e Meu espaço. Associe a cada nome uma descrição em português. Em telas estreitas, mantenha busca e retomada à mão. Use menu recolhível com foco controlado. Exiba apenas destinos funcionais no ambiente público. Teste os demais no catálogo local de componentes.

3. Renderize conteúdo público no servidor. Reserve componentes cliente para interação, TanStack Query para atualizações remotas e parâmetros de URL para os filtros. Evite compartilhar cache de páginas privadas. Conecte o cliente gerado e a sessão às primeiras telas.

4. Forneça estados de lista vazia, erro recuperável, página inexistente, sessão vencida e conexão lenta. Mantenha hierarquia de títulos, link para pular o menu, navegação por teclado e preferência por movimento reduzido. Documente o comportamento de cada componente.

## Sistema visual e composição

Use uma grade de 12 colunas a partir de 1024 px, largura útil máxima de 1200 px e margens laterais mínimas de 16 px no celular. Comece com fundo branco, texto quase preto, divisórias leves e uma cor de destaque opcional para ações. Adote escala de espaçamento de 4, 8, 12, 16, 24, 32 e 48 px. Limite artigos a cerca de 70 caracteres por linha e preserve a leitura com fontes ampliadas.

Implemente e valide as alterações no repositório preservando o trabalho existente. Registre no diário resultados reais e pendências.

## Componentes e responsabilidades

~~~text
AppShell           -> cabeçalho, conteúdo principal, rodapé e atalhos
SectionNav         -> destinos ativos, rótulo em português e aria-current
ArticleCard        -> título, tema, data, duração e link sem botões aninhados
ProgressSummary    -> concluídos, total, texto acessível e ação de retomada
AsyncState         -> loading, empty, error, success e ação de repetir
SearchTrigger      -> abre a busca e restaura o foco no fechamento
~~~

## Comportamento em tela e durante a espera

Em telas largas, exiba a marca à esquerda, seções no centro e busca e conta à direita. Quando os rótulos não couberem, agrupe as seções em um menu “Explorar” antes de quebrar a linha. Em telas pequenas, mantenha o título da seção e um botão de menu. No painel aberto, agrupe descoberta, aprendizagem e participação. Não reserve uma barra fixa que cubra o botão de avançar ao abrir o teclado virtual.

Crie uma rota exclusiva de desenvolvimento com uma amostra de cada estado. Inclua texto longo, tema sem itens, erro de rede, progresso 0 de 2, 1 de 2 e 2 de 2. Preserve as dimensões dos blocos no carregamento. Desabilite apenas a ação em processamento, anuncie sua conclusão e permita repetir falhas sem reiniciar a navegação. Use elementos nativos para links e botões e mantenha foco visível nos dois temas de contraste da interface.

## Casos de teste e resultados esperados

- **T1** — Em 360 px e com um título de 120 caracteres, confira se todos os controles continuam acessíveis. O documento não pode ultrapassar a largura da janela. Registre captura antes e depois de abrir o menu.

- **T2** — Com teclado, use o atalho de pular navegação, percorra o menu e feche-o. O foco volta ao elemento de origem. Ao escolher uma rota, o leitor deve identificar o novo título.

- **T3** — Provoque resposta lenta seguida de erro e recuperação. Verifique que os conteúdos não aparecem duplicados, o botão “Tentar novamente” funciona e o alerta antigo desaparece.

## Validação e entrega

Teste a interface em 360, 768 e 1440 pixels. Com Vitest e Playwright, abra o menu, percorra os links, feche com Escape e recupere o foco. Verifique textos longos, ampliação de 200% e ausência de rolagem lateral indevida. Atualize o diário.

Entregue um inventário dos componentes e capturas dos três tamanhos de tela. Marque no diário as rotas ainda invisíveis ao público e as etapas que deverão habilitá-las.

Ao concluir, apresente arquivos alterados, comandos executados, resultados observados e bloqueios. Se algo não pôde ser validado, explique o motivo. Não publique em ambiente externo sem autorização.

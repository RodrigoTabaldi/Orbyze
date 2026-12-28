# Orbyze | Visão do projeto

**Tudo sobre inteligência artificial, em um só lugar.**

A Orbyze conecta notícias, pesquisa, conceitos, aulas, ferramentas e comunidade em português. A plataforma atende iniciantes, profissionais, estudantes, criadores e pesquisadores.

## Estado atual

A navegação principal apresenta Início, Notícias, Comunidade, Aprender, Atlas IA e Artigos científicos; Labs, Tools, Insights e Meu espaço ficam em Explorar. Artigos científicos começa com uma página própria sem acervo publicado. Comunidade utiliza o Hub existente; publicações independentes no estilo fórum são uma evolução a implementar. Os nomes Radar, Hub e Academy permanecem nos módulos e URLs atuais.

Este repositório já contém o monorepo do produto: frontend Next.js, API NestJS, PostgreSQL/Prisma, worker BullMQ, serviço Python/FastAPI, infraestrutura local, testes e documentação operacional. O status de validação e os bloqueios conhecidos estão registrados em [operacao/mvp-acompanhamento.md](operacao/mvp-acompanhamento.md). A publicação continua bloqueada até a conclusão dos itens ali listados.

## Mapa de leitura

| Assunto | Material |
|---|---|
| Produto e público | [contexto/CONTEXTO.md](contexto/CONTEXTO.md) |
| Índice de contexto, identidade, engenharia e operação | [README.md](README.md) |
| Visão e escopo original do produto | [Raio X do produto (PDF)](produto/Produto.pdf) |
| Identidade visual original | [Manual visual (PDF)](identidade/Identidade.pdf) |
| Arquitetura e etapas planejadas | [Guia de engenharia (PDF)](engenharia/Engenharia.pdf) |
| Estado real, testes e próximos bloqueios | [Acompanhamento do MVP](operacao/mvp-acompanhamento.md) e [diário de execução](operacao/execucao.md) |
| Prompts históricos de implementação | [prompts/](prompts/README.md) |
| Vetores da marca | [identidade/marca/](identidade/marca/README.md) |

## O que construir primeiro

| Área | Escopo do piloto |
|---|---|
| Radar e Atlas | Três artigos com fontes e seis conceitos conectados. |
| Academy e Labs | Três guias com exemplos e seis exercícios com correção revisada. |
| Tools | Quatro fichas e comparação de duas a quatro ferramentas. |
| Hub e Insights | Conversas moderadas e temas com participação suficiente para divulgação. |

Uma busca conecta as áreas. A visita pode começar em qualquer uma delas. A jornada de referência sai do Radar, passa pelo Atlas e pela Academy e termina em uma prática no Labs. O visitante pode praticar sem cadastro e importar o progresso ao entrar.

O piloto terá quatro semanas. Acompanhar buscas sem resposta, navegação entre áreas, conclusão de exercícios e retorno. A Orbyze não terá cobrança nesta fase.

## Engenharia e marca

Usar React, TypeScript e Next.js no site. O monólito modular em Node.js e NestJS concentra as regras com Clean Architecture. PostgreSQL com Prisma guarda os dados. Redis e BullMQ coordenam tarefas. Python e FastAPI cuidam da coleta e do tutor opcional. A leitura e a correção devem funcionar sem provedor externo de IA.

Aplicar a identidade orbital em preto e branco, com Liberation Sans e Source Code Pro. Preservar o desenho da marca e testar navegação por teclado e celular.

## Roteiro de implementação

Cada link abre o texto completo de uma etapa. Execute uma de cada vez, na ordem numérica, e registre o resultado antes de prosseguir.

| 01–10 · Base e conteúdo | 11–20 · Prática e lançamento |
|---|---|
| [01 · Base do repositório](prompts/01_base_do_repositorio.md) | [11 · Orbyze Labs e correção](prompts/11_orbyze_labs_e_correcao.md) |
| [02 · Ambiente local e integração contínua](prompts/02_ambiente_local_e_integracao_continua.md) | [12 · Meu espaço e retomada](prompts/12_meu_espaco_e_retomada.md) |
| [03 · Módulos e contrato da API](prompts/03_modulos_e_contrato_da_api.md) | [13 · Orbyze Tools e calculadora](prompts/13_orbyze_tools_e_calculadora.md) |
| [04 · Dados, migrações e conteúdo inicial](prompts/04_dados_migracoes_e_conteudo_inicial.md) | [14 · Orbyze Hub e moderação](prompts/14_orbyze_hub_e_moderacao.md) |
| [05 · Contas, sessões e permissões](prompts/05_contas_sessoes_e_permissoes.md) | [15 · Página inicial e busca unificada](prompts/15_pagina_inicial_e_busca_unificada.md) |
| [06 · Interface e navegação responsiva](prompts/06_interface_e_navegacao_responsiva.md) | [16 · Coleta de pautas com Python](prompts/16_coleta_de_pautas_com_python.md) |
| [07 · Painel editorial e publicação](prompts/07_painel_editorial_e_publicacao.md) | [17 · Tutor com fontes e modo local](prompts/17_tutor_com_fontes_e_modo_local.md) |
| [08 · Orbyze Radar e blog](prompts/08_orbyze_radar_e_blog.md) | [18 · Orbyze Insights e métricas](prompts/18_orbyze_insights_e_metricas.md) |
| [09 · Orbyze Atlas interativo](prompts/09_orbyze_atlas_interativo.md) | [19 · Validação completa do piloto](prompts/19_validacao_completa_do_piloto.md) |
| [10 · Orbyze Academy e trilhas](prompts/10_orbyze_academy_e_trilhas.md) | [20 · Publicação e operação do MVP](prompts/20_publicacao_e_operacao_do_mvp.md) |

## Orientação para agentes e colaboradores

Leia [contexto/CONTEXTO.md](contexto/CONTEXTO.md), [operacao/mvp-acompanhamento.md](operacao/mvp-acompanhamento.md) e as instruções aplicáveis no repositório antes de alterar código. O [diário de execução](operacao/execucao.md) e os [20 prompts](prompts/README.md) registram o histórico do desenvolvimento; eles não substituem o estado atual do código. Preserve as regras de negócio, a identidade visual e os dados existentes. Registre validações reais e bloqueios sem declarar pronto o que não foi verificado.

# Orbyze | Projeto

**Tudo sobre inteligência artificial, em um só lugar.**

A Orbyze conecta notícias, pesquisa, conceitos, aulas e ferramentas em português. Um visitante pode descobrir um modelo de vídeo, comparar alternativas, testar uma técnica e trocar experiências com a comunidade. A plataforma acolhe iniciantes, profissionais, estudantes, criadores e pesquisadores.

**Estado inicial** — documentação pronta para orientar o desenvolvimento. O site ainda será implementado. Acompanhe o andamento no [diário de execução](docs/execucao.md).

## Comece aqui

| Material | Quando consultar |
|---|---|
| [Contexto do projeto](CONTEXTO.md) | Antes de cada etapa. A visão atual tem prioridade sobre exemplos anteriores. |
| [Raio X do produto](docs/Produto.pdf) | Jornadas, sete áreas, critérios do piloto e expansão. |
| [Manual visual](docs/Identidade.pdf) | Aplicação da marca, tipografia, cores e telas de referência. |
| [Guia de engenharia](docs/Engenharia.pdf) | Contratos, testes e entregas das 20 etapas. |
| [Logo preta](marca/Orbyze.svg) · [Branca](marca/Orbyze_Branca.svg) · [Ícone](marca/Orbyze_Icone.svg) | Arquivos vetoriais para a interface. |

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

## Primeira instrução para o agente

> Leia PROJETO.md, CONTEXTO.md e docs/execucao.md. Confira o estado do repositório e execute apenas prompts/01_base_do_repositorio.md. Preserve os materiais existentes. Rode os testes disponíveis e registre no diário os arquivos alterados, resultados, pendências e o próximo passo. Pare ao concluir a etapa 01.

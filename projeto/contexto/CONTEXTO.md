# Orbyze | Contexto do projeto

**Tudo sobre inteligência artificial, em um só lugar.**

O objetivo da Orbyze é reunir, organizar e conectar o universo da IA em uma plataforma em português. Quem entra pode acompanhar novidades, entender conceitos, comparar modelos e ferramentas, aprender com aulas, testar ideias e trocar experiências com a comunidade.

## Público e abrangência

A Orbyze atende desde quem acabou de descobrir a IA até profissionais, criadores, estudantes, educadores, desenvolvedores e pesquisadores. Cada pessoa escolhe por onde começar e até onde aprofundar o assunto.

A cobertura vai dos fundamentos de aprendizado de máquina às aplicações em texto, imagem, áudio, vídeo, programação, automação e robótica. Também inclui pesquisas, agentes, modelos abertos, ética, segurança e impactos da IA no trabalho.

## Navegação e áreas da Orbyze

A navegação principal reúne **Início**, **Notícias**, **Comunidade**, **Aprender**, **Atlas IA** e **Artigos científicos**. O menu **Explorar** reúne Labs, Tools, Insights e Meu espaço. Os nomes internos Radar, Hub e Academy continuam identificando os módulos e suas rotas existentes.

**Artigos científicos** possui uma página própria; o acervo e o cadastro editorial de pesquisas ainda precisam ser implementados. A **Comunidade** usa por enquanto as conversas moderadas vinculadas a artigos; um fórum com publicações próprias, semelhante a comunidades de discussão, é uma evolução desejada, ainda não implementada.

As áreas e módulos existentes são:

- **Radar** — últimas notícias, lançamentos, artigos do blog e análises com fontes.
- **Atlas** — mapa interativo que explica conceitos e mostra como se relacionam.
- **Academy** — aulas, guias e trilhas organizados por nível e objetivo.
- **Tools** — catálogo de modelos e ferramentas com comparações por tarefa.
- **Labs** — exercícios, experimentos e exemplos de prompts com resultados comentados.
- **Hub** — espaço para perguntas, discussões e troca de experiências.
- **Insights** — indicadores de uso da plataforma e, futuramente, análises de tendências e pesquisas do setor.

## Como as áreas se conectam

A página inicial reúne um slogan breve, notícias e pesquisas com imagens, assuntos em pauta, conversas da comunidade, comparação de ferramentas e sugestões de estudo. Notícias e conversas dividem a primeira área no desktop. Os exemplos externos iniciais identificam suas fontes e usam fotos de arquivo creditadas, sem relação direta com os acontecimentos ou estudos. No futuro, uma camada de IA deverá filtrar e selecionar conteúdos; a seleção atual é manual e não representa uma curadoria automática.

Ao buscar “geração de vídeo”, o visitante pode encontrar o lançamento de um modelo, entender como ele funciona, comparar ferramentas, abrir um tutorial e discutir o resultado. Uma busca única conecta esses conteúdos. Também é possível começar diretamente por qualquer área.

---

## Primeira versão e crescimento

O MVP testa os módulos existentes em escala reduzida. A base inicial terá três artigos, seis conceitos conectados, três guias, seis exercícios e quatro fichas de ferramentas. O Hub começa com conversas moderadas nos artigos. O Insights mostra os temas mais praticados na Orbyze. O acervo científico próprio e o fórum com publicações independentes não fazem parte do fluxo já implementado.

Qualquer visitante pode pesquisar, ler, comparar e praticar. Com uma conta, pode salvar guias, importar o progresso após confirmação e continuar em outro dispositivo.

A estratégia inicial é atrair leitores com conteúdo público e incentivar o retorno com novidades, guias e experiências práticas. Para decidir o que incluir a seguir, acompanhar buscas sem resposta, dúvidas da comunidade e assuntos em alta.

## Stack e arquitetura

O backend será um **monólito modular com Clean Architecture**. Os módulos separam identidade, conteúdo, aprendizagem, catálogo, comunidade, busca e métricas.

- **Frontend** — React, TypeScript e Next.js. Tailwind CSS, shadcn/ui e React Flow para a interface e o mapa.
- **Backend** — Node.js, NestJS e TypeScript. API REST com OpenAPI e autenticação via Better Auth.
- **Dados** — PostgreSQL, Prisma, busca textual e pgvector para recuperar trechos das aulas.
- **IA e automação** — Python com FastAPI para coleta de pautas e tutor. Redis e BullMQ coordenam tarefas em segundo plano.
- **Infraestrutura** — monorepo com pnpm e Turborepo, Docker Compose, Nginx, GitHub Actions e VPS Linux.

## Experiência e qualidade

Manter a identidade orbital em preto e branco e a navegação acessível por teclado e celular. Identificar fontes, autoria e datas de revisão. Um editor avalia as pautas antes da publicação. O tutor cita o material consultado e os exercícios usam gabaritos revisados.

A interface oferece modo claro e escuro pelo controle no cabeçalho. A preferência fica no navegador; na primeira visita, acompanha o tema do dispositivo.

Durante quatro semanas, avaliar se as pessoas encontram o que procuram, exploram outras áreas e voltam à plataforma. Nas trilhas, medir também conclusão, acerto em um segundo caso e retorno para uma nova prática.

import http from 'node:http';

const PORT = Number(process.env.RADAR_TEST_API_PORT ?? 3056);

function createInitialArticles() {
  return [
    {
      id: 'art_01J0000000000000000000003',
      slug: 'como-conferir-uma-ata-com-ia',
      type: 'analysis',
      featured: true,
      status: 'PUBLISHED',
      topic: 'trabalho',
      title: 'Como conferir uma ata resumida por IA sem inventar prazos',
      summary:
        'Análise prática de conferência linha a linha para identificar prazos e responsáveis atribuídos de forma equivocada em resumos automáticos.',
      twoSentenceSynthesis:
        'Resumos automáticos de reuniões economizam tempo na triagem inicial, mas podem cruzar datas e responsáveis entre tarefas vizinhas sem emitir aviso. Esta análise mostra uma checagem linha a linha ancorada em diretrizes públicas de risco generativo e um exemplo autoral.',
      readingMinutes: 3,
      eventDate: null,
      publishedAt: '2026-01-12T12:00:00.000Z',
      reviewedAt: null,
      authorName: 'Redação Orbyze (revisão humana pendente)',
      bodyMarkdown: 'Corpo completo sobre revisão de atas.',
      sections: {
        context:
          'Equipes administrativas e técnicas usam modelos de linguagem para resumir transcrições extensas em planos de ação.',
        change:
          'O NIST AI 600-1 (julho de 2024) formaliza a confabulação como risco central de IA generativa e exige conferência humana.',
        practicalEffect:
          'No exemplo "Bia prepara a proposta. Na sexta, Caio revisa o orçamento", a checagem linha a linha marca o prazo de Bia como a definir.',
        limits:
          'A checagem linha a linha reduz parte do ganho de velocidade em atas longas e depende da fidelidade da transcrição.',
        suggestedTest:
          'Teste uma ata curta com duas pessoas e uma única data e confira se o prazo ausente fica como a definir.',
      },
      sources: [
        {
          label: 'NIST AI 600-1 — Generative Artificial Intelligence Profile',
          url: 'https://doi.org/10.6028/NIST.AI.600-1',
          claim: 'Define confabulação e recomenda supervisão humana.',
          publishedAt: '2024-07-26T00:00:00.000Z',
          accessedAt: '2026-12-27T00:00:00.000Z',
          kind: 'primary',
        },
      ],
      discussionPrompt:
        'Ao resumir reuniões na sua rotina, qual campo costuma gerar mais erro: prazo ou responsável?',
      primaryAction: {
        label: 'Testar o desafio de conferência de ata',
        href: '/#desafio-da-semana',
      },
      concept: {
        slug: 'janela-de-contexto',
        title: 'Janela de contexto',
        summary: 'Quanto texto o modelo consegue ler de uma vez para elaborar uma resposta.',
      },
      guide: {
        slug: 'trabalho',
        title: 'IA no trabalho',
        summary: 'Transforme atas em planos de ação conferindo responsáveis e prazos.',
      },
      isFictional: false,
    },
    {
      id: 'art_01J0000000000000000000002',
      slug: 'o-que-muda-com-busca-por-fontes',
      type: 'analysis',
      featured: false,
      status: 'PUBLISHED',
      topic: 'estudos',
      title: 'O que muda quando o assistente busca fontes antes de responder',
      summary:
        'Análise de como confrontar perguntas de estudo com citações literais revela extrapolações que ultrapassam a apostila original.',
      twoSentenceSynthesis:
        'Estudar com resumos gerados por IA sem exigir citações literais mascara afirmações plausíveis ausentes no texto-base. Esta análise mostra como extrair trechos antes da resposta e reconhecer onde o modelo ultrapassa a fonte.',
      readingMinutes: 3,
      eventDate: null,
      publishedAt: '2026-01-11T12:00:00.000Z',
      reviewedAt: '2026-01-12T15:00:00.000Z',
      authorName: 'Redação Orbyze (revisão humana pendente)',
      bodyMarkdown: 'Corpo completo sobre estudo com fontes.',
      sections: {
        context: 'Estudantes geram perguntas de revisão sobre capítulos e artigos.',
        change:
          'A documentação da Anthropic recomenda extrair citações literais antes da análise e permitir que o modelo admita ausência de informação.',
        practicalEffect:
          'Confrontando pergunta e trecho citado, qualquer percentual não escrito na fonte aparece imediatamente como extrapolação.',
        limits: 'Trechos isolados podem omitir ressalvas do parágrafo seguinte.',
        suggestedTest:
          'Pergunte uma data ausente na página e verifique se o assistente admite a lacuna.',
      },
      sources: [
        {
          label: 'Anthropic Platform Docs — Reduce hallucinations',
          url: 'https://docs.anthropic.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations',
          claim: 'Recomenda citações literais prévias e abstenção explícita.',
          publishedAt: null,
          accessedAt: '2026-12-27T00:00:00.000Z',
          kind: 'documentation',
        },
      ],
      discussionPrompt: 'Como você confere se um resumo de estudo não extrapolou a apostila?',
      primaryAction: {
        label: 'Ver trilhas de estudo com fontes',
        href: '/?topic=estudos#ultimas-do-radar',
      },
      concept: {
        slug: 'alucinacao',
        title: 'Alucinação (invenção de fatos)',
        summary: 'Quando o modelo afirma com segurança algo ausente na fonte.',
      },
      guide: {
        slug: 'estudos',
        title: 'IA para estudos',
        summary: 'Defina perguntas objetivas, localize evidências e revise com gabarito.',
      },
      isFictional: false,
    },
    {
      id: 'art_01J0000000000000000000001',
      slug: 'quando-consultar-um-manual-com-rag',
      type: 'editorial_guide',
      featured: false,
      status: 'PUBLISHED',
      topic: 'desenvolvimento',
      title: 'Quando usar um assistente com consulta a manuais técnicos',
      summary:
        'Guia editorial contrastando respostas sem referência com recuperação de trechos de manual (RAG), incluindo limites e teste de abstenção.',
      twoSentenceSynthesis:
        'Responder dúvidas técnicas apenas com a memória do modelo falha quando manuais mudam após o treinamento. Este guia editorial contrasta geração sem referência com recuperação de trechos.',
      readingMinutes: 3,
      eventDate: null,
      publishedAt: '2026-01-10T12:00:00.000Z',
      reviewedAt: null,
      authorName: 'Redação Orbyze (revisão humana pendente)',
      bodyMarkdown: 'Corpo completo sobre assistentes com consulta a manuais.',
      sections: {
        context: 'Times de engenharia consultam manuais que mudam a cada versão.',
        change:
          'Lewis et al. (2020, arXiv:2005.11401) formalizaram o RAG combinando geração e memória não-paramétrica atualizável.',
        practicalEffect:
          'Recuperar o trecho publicado antes da resposta garante proveniência e permite testar abstenção.',
        limits: 'Se a busca recuperar trechos errados ou rascunhos, a resposta herdará o erro.',
        suggestedTest:
          'Remova o trecho do prazo de SLA e confirme que o assistente informa ausência.',
      },
      sources: [
        {
          label: 'Lewis et al. (2020) — Retrieval-Augmented Generation (arXiv:2005.11401)',
          url: 'https://arxiv.org/abs/2005.11401',
          claim: 'Combina geração com recuperação documental não-paramétrica.',
          publishedAt: '2020-05-22T00:00:00.000Z',
          accessedAt: '2026-12-27T00:00:00.000Z',
          kind: 'primary',
        },
      ],
      discussionPrompt: 'Quando busca textual filtrada já resolve antes de adotar embeddings?',
      primaryAction: {
        label: 'Ver trilha de desenvolvimento com IA',
        href: '/?topic=desenvolvimento#ultimas-do-radar',
      },
      concept: {
        slug: 'rag-busca-aumentada',
        title: 'Geração aumentada por recuperação (RAG)',
        summary: 'Buscar evidências na base antes de elaborar a resposta com fonte.',
      },
      guide: {
        slug: 'desenvolvimento',
        title: 'Desenvolvimento com IA',
        summary: 'Integre modelos, consulte manuais e valide testes de abstenção.',
      },
      isFictional: false,
    },
    {
      id: 'art_01J0000000000000000000099',
      slug: 'rascunho-demo-checklist-modelos-locais',
      type: 'news',
      featured: false,
      status: 'DRAFT',
      topic: 'trabalho',
      title: '[Rascunho demo] Quando vale a pena rodar um modelo local na empresa',
      summary: 'Rascunho não publicado.',
      twoSentenceSynthesis: 'Rascunho privado.',
      readingMinutes: 1,
      eventDate: '2026-01-12T08:00:00.000Z',
      publishedAt: null,
      reviewedAt: null,
      authorName: 'Redação Orbyze (Demo)',
      bodyMarkdown: 'Rascunho.',
      sections: { context: '', change: '', practicalEffect: '', limits: '', suggestedTest: '' },
      sources: [],
      discussionPrompt: '',
      primaryAction: { label: 'Radar', href: '/radar' },
      concept: null,
      guide: null,
      isFictional: true,
    },
  ];
}

let articles = createInitialArticles();

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  const sendJson = (status, body) => {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'x-request-id': 'req-radar-e2e',
    });
    res.end(JSON.stringify(body));
  };

  if (req.method === 'GET' && url.pathname === '/health/live') {
    return sendJson(200, { status: 'ok', service: 'api-test-stub' });
  }

  if (req.method === 'POST' && url.pathname === '/__test/reset') {
    articles = createInitialArticles();
    return sendJson(200, { ok: true });
  }

  if (req.method === 'POST' && url.pathname.startsWith('/__test/archive/')) {
    const slug = decodeURIComponent(url.pathname.slice('/__test/archive/'.length));
    articles = articles.map((a) => (a.slug === slug ? { ...a, status: 'ARCHIVED' } : a));
    return sendJson(200, { archived: slug });
  }

  if (req.method === 'GET' && url.pathname === '/api/v1/articles') {
    const topic = url.searchParams.get('topic')?.trim().toLowerCase() || null;
    const type = url.searchParams.get('type')?.trim().toLowerCase() || null;
    const limit = Number(url.searchParams.get('limit') ?? 12);

    const published = articles
      .filter((a) => a.status === 'PUBLISHED')
      .filter((a) => (topic ? a.topic === topic : true))
      .filter((a) => (type ? a.type === type : true))
      .slice(0, limit)
      .map((a) => ({
        id: a.id,
        slug: a.slug,
        type: a.type,
        featured: a.featured,
        title: a.title,
        summary: a.summary,
        topic: a.topic,
        readingMinutes: a.readingMinutes,
        eventDate: a.eventDate,
        publishedAt: a.publishedAt,
        reviewedAt: a.reviewedAt,
      }));

    return sendJson(200, { items: published, nextCursor: null });
  }

  if (
    req.method === 'GET' &&
    url.pathname.startsWith('/api/v1/articles/') &&
    url.pathname.endsWith('/comments')
  ) {
    const slug = decodeURIComponent(
      url.pathname.slice('/api/v1/articles/'.length, -'/comments'.length),
    );
    const found = articles.find((a) => a.slug === slug && a.status === 'PUBLISHED');
    if (!found) {
      return sendJson(404, {
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou ainda não publicado.',
        requestId: 'req-radar-e2e',
      });
    }
    return sendJson(200, {
      articleId: found.id,
      articleSlug: found.slug,
      visibleCount: 0,
      threads: [],
      nextCursor: null,
    });
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/v1/articles/')) {
    const slug = decodeURIComponent(url.pathname.slice('/api/v1/articles/'.length));
    const found = articles.find((a) => a.slug === slug && a.status === 'PUBLISHED');
    if (!found) {
      return sendJson(404, {
        code: 'ARTICLE_NOT_FOUND',
        message: 'Artigo não encontrado ou ainda não publicado.',
        requestId: 'req-radar-e2e',
      });
    }
    const { status: _status, ...detail } = found;
    void _status;
    return sendJson(200, detail);
  }

  return sendJson(404, {
    code: 'NOT_FOUND',
    message: 'Rota não encontrada.',
    requestId: 'req-radar-e2e',
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[radar-test-api] listening on http://127.0.0.1:${PORT}`);
});

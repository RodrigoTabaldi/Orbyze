import type { ArticleReader, ArticleReaderPageQuery } from '../application/article-reader.port.js';
import {
  comparePublishedArticlesDesc,
  isPublishedArticle,
  projectPublishedArticle,
  type ArticleDetailEntity,
  type ArticleEntity,
} from '../domain/article.entity.js';

export const DEFAULT_IN_MEMORY_ARTICLES: ArticleDetailEntity[] = [
  {
    id: 'art_01J0000000000000000000003',
    slug: 'como-conferir-uma-ata-com-ia',
    topic: 'trabalho',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-12T12:00:00.000Z'),
    publishedRevision: {
      id: 'rev_01J0000000000000000000003',
      number: 1,
      title: 'Como conferir uma ata resumida por IA sem inventar prazos',
      summary:
        'Análise prática de conferência linha a linha de responsáveis, entregas e datas antes de enviar um resumo de reunião.',
      type: 'analysis',
      featured: true,
      readingMinutes: 3,
      bodyMarkdown:
        'Quando um modelo resume uma reunião, pode atribuir o prazo de uma tarefa ao responsável de outra. Confira cada nome e data diretamente na ata original antes de compartilhar.',
      eventDate: null,
      reviewedAt: null,
      createdAt: new Date('2026-01-12T11:30:00.000Z'),
    },
    authorName: 'Redação Orbyze',
    twoSentenceSynthesis:
      'Resumos automáticos de reunião aceleram a organização, mas podem cruzar prazos e responsáveis entre tarefas distintas. Esta análise mostra uma checagem linha a linha baseada em critérios públicos de mitigação de confabulação.',
    bodyMarkdown:
      'Quando um modelo resume uma reunião, pode atribuir o prazo de uma tarefa ao responsável de outra. Confira cada nome e data diretamente na ata original antes de compartilhar.',
    sections: {
      context:
        'Equipes recorrem a modelos generativos para condensar transcrições extensas em planos de ação rápidos.',
      change:
        'Diretrizes formais como o NIST AI 600-1 classificam a confabulação como risco recorrente de modelos generativos, exigindo conferência humana antes de decisões operacionais.',
      practicalEffect:
        'No exemplo "Bia prepara a proposta. Na sexta, Caio revisa o orçamento", uma atribuição equivocada junta o prazo de sexta à tarefa de Bia; a checagem linha a linha marca o prazo de Bia como "a definir".',
      limits:
        'A conferência manual linha a linha reduz o ganho imediato de velocidade em reuniões muito longas e depende da qualidade da transcrição original.',
      suggestedTest:
        'Pegue uma ata real curta, peça um resumo em tabela de tarefas e verifique se cada data aparece ligada exatamente à mesma pessoa na fonte.',
    },
    sources: [
      {
        label: 'NIST AI 600-1 — Generative AI Profile (seção sobre confabulação)',
        url: 'https://doi.org/10.6028/NIST.AI.600-1',
        claim:
          'Define confabulação como conteúdo afirmado com confiança porém falso ou sem suporte.',
        publishedAt: '2024-07-26T00:00:00.000Z',
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'primary',
      },
    ],
    discussionPrompt:
      'Qual erro de resumo gerado por IA já quase passou despercebido na sua equipe?',
    primaryAction: {
      label: 'Praticar conferência de ata agora',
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
    topic: 'estudos',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-11T12:00:00.000Z'),
    publishedRevision: {
      id: 'rev_01J0000000000000000000002',
      number: 1,
      title: 'O que muda quando o assistente busca fontes antes de responder',
      summary:
        'Entenda como exigir trechos literais e permissão para admitir ausência de dados evita respostas que ultrapassam a fonte.',
      type: 'analysis',
      featured: false,
      readingMinutes: 3,
      bodyMarkdown:
        'Exigir citações literais antes da explicação permite confrontar cada afirmação do assistente com o capítulo original de estudo.',
      eventDate: null,
      reviewedAt: new Date('2026-01-12T15:00:00.000Z'),
      createdAt: new Date('2026-01-11T11:30:00.000Z'),
    },
    authorName: 'Redação Orbyze',
    twoSentenceSynthesis:
      'Estudar com IA sem exigir o trecho exato da apostila esconde extrapolações plausíveis mas ausentes no material. Confrontar pergunta e citação revela rapidamente onde a resposta ultrapassou a fonte.',
    bodyMarkdown:
      'Exigir citações literais antes da explicação permite confrontar cada afirmação do assistente com o capítulo original de estudo.',
    sections: {
      context:
        'Estudantes usam assistentes para gerar cartões de revisão e resumos de capítulos em poucos segundos.',
      change:
        'Documentações oficiais recomendam extrair citações literais antes da síntese e autorizar explicitamente o modelo a dizer que a fonte não contém a resposta.',
      practicalEffect:
        'Quando o trecho menciona apenas duração e amostra de um estudo, qualquer percentual adicional inserido no resumo fica imediatamente exposto como extrapolação.',
      limits:
        'Mesmo com citações literais, o modelo pode selecionar um trecho incompleto ou interpretar fora do contexto do capítulo inteiro.',
      suggestedTest:
        'Faça uma pergunta cuja resposta não exista na página fornecida e confira se o assistente admite a ausência.',
    },
    sources: [
      {
        label: 'Anthropic Docs — Reduce hallucinations (direct quotes e abstenção)',
        url: 'https://docs.anthropic.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations',
        claim:
          'Recomenda extração prévia de citações literais e permissão para admitir desconhecimento.',
        publishedAt: null,
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'documentation',
      },
    ],
    discussionPrompt:
      'Como você confere se um cartão de estudo gerado por IA não extrapolou o texto?',
    primaryAction: {
      label: 'Praticar verificação de fontes',
      href: '/#ultimas-do-radar',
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
    topic: 'desenvolvimento',
    status: 'PUBLISHED',
    publishedAt: new Date('2026-01-10T12:00:00.000Z'),
    publishedRevision: {
      id: 'rev_01J0000000000000000000001',
      number: 1,
      title: 'Quando usar um assistente com consulta a manuais técnicos',
      summary:
        'Guia editorial comparando responder de memória paramétrica versus recuperar trechos verificáveis de manuais com RAG.',
      type: 'editorial_guide',
      featured: false,
      readingMinutes: 4,
      bodyMarkdown:
        'Recuperar trechos de documentação atualizada antes da geração permite rastrear a fonte e testar abstenção quando um dado é removido.',
      eventDate: null,
      reviewedAt: null,
      createdAt: new Date('2026-01-10T11:30:00.000Z'),
    },
    authorName: 'Redação Orbyze',
    twoSentenceSynthesis:
      'Assistentes que respondem apenas pela memória do modelo falham quando manuais mudam de versão ou políticas são atualizadas. Este guia editorial contrasta a consulta por trechos com a geração sem referência e aponta seus limites.',
    bodyMarkdown:
      'Recuperar trechos de documentação atualizada antes da geração permite rastrear a fonte e testar abstenção quando um dado é removido.',
    sections: {
      context:
        'Times de engenharia precisam consultar manuais, APIs e regras internas que mudam com frequência.',
      change:
        'A arquitetura RAG (Lewis et al., 2020) combina geração com memória não-paramétrica recuperável, permitindo atualizar documentos sem retreinar o modelo.',
      practicalEffect:
        'Ao recuperar o trecho do manual antes de responder, o sistema exibe a proveniência e pode falhar de forma segura quando o trecho não existe.',
      limits:
        'Se a busca recuperar os trechos errados ou misturar revisões antigas com rascunhos, a resposta final herdará o erro.',
      suggestedTest:
        'Remova da base o único parágrafo com um prazo de SLA e valide se o assistente responde que não encontrou a informação.',
    },
    sources: [
      {
        label: 'Lewis et al. (2020) — Retrieval-Augmented Generation (arXiv:2005.11401)',
        url: 'https://arxiv.org/abs/2005.11401',
        claim:
          'Descreve geração aumentada por recuperação com memória não-paramétrica atualizável e proveniência.',
        publishedAt: '2020-05-22T00:00:00.000Z',
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'primary',
      },
    ],
    discussionPrompt:
      'No seu projeto, busca textual filtrada já resolve ou você precisou de vetores?',
    primaryAction: {
      label: 'Explorar guia de desenvolvimento',
      href: '/#ultimas-do-radar',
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
    slug: 'rascunho-em-revisao-editorial',
    topic: 'trabalho',
    status: 'DRAFT',
    publishedAt: null,
    publishedRevision: null,
    authorName: 'Redação Orbyze',
    twoSentenceSynthesis: null,
    bodyMarkdown: 'Rascunho interno não publicado.',
    sections: {
      context: '',
      change: '',
      practicalEffect: '',
      limits: '',
      suggestedTest: '',
    },
    sources: [],
    discussionPrompt: '',
    primaryAction: { label: '', href: '/' },
    concept: null,
    guide: null,
    isFictional: true,
  },
];

function toDetailEntity(article: ArticleEntity | ArticleDetailEntity): ArticleDetailEntity {
  if ('sections' in article && 'sources' in article) {
    return article;
  }
  const body = article.publishedRevision?.bodyMarkdown ?? article.publishedRevision?.summary ?? '';
  return {
    ...article,
    authorName: 'Redação Orbyze',
    twoSentenceSynthesis: article.publishedRevision?.summary ?? null,
    bodyMarkdown: body,
    sections: {
      context: body,
      change: '',
      practicalEffect: '',
      limits: '',
      suggestedTest: '',
    },
    sources: [],
    discussionPrompt: 'O que você testaria primeiro a partir desta leitura?',
    primaryAction: {
      label: 'Testar na prática agora',
      href: '/#desafio-da-semana',
    },
    concept: null,
    guide: null,
    isFictional: false,
  };
}

export class InMemoryArticleReader implements ArticleReader {
  private readonly items: ArticleDetailEntity[];

  constructor(
    initialItems: Array<ArticleEntity | ArticleDetailEntity> = DEFAULT_IN_MEMORY_ARTICLES,
  ) {
    this.items = initialItems.map((item) => toDetailEntity(item));
  }

  addArticle(article: ArticleEntity | ArticleDetailEntity): void {
    this.items.push(toDetailEntity(article));
  }

  replaceAll(articles: Array<ArticleEntity | ArticleDetailEntity>): void {
    this.items.splice(0, this.items.length, ...articles.map((item) => toDetailEntity(item)));
  }

  archiveBySlug(slug: string): void {
    const idx = this.items.findIndex((item) => item.slug === slug);
    if (idx >= 0) {
      const target = this.items[idx]!;
      this.items[idx] = {
        ...target,
        status: 'ARCHIVED',
      };
    }
  }

  async findPublishedPage(query: ArticleReaderPageQuery): Promise<ArticleEntity[]> {
    const published = this.items
      .filter((item) => isPublishedArticle(item))
      .filter((item) => (query.topic ? item.topic === query.topic : true))
      .filter((item) => (query.type ? item.publishedRevision?.type === query.type : true))
      .filter((item) => {
        if (!query.after || !item.publishedAt) {
          return true;
        }
        const itemTime = item.publishedAt.getTime();
        const cursorTime = query.after.publishedAt.getTime();
        return itemTime < cursorTime || (itemTime === cursorTime && item.id < query.after.id);
      })
      .sort((a, b) =>
        comparePublishedArticlesDesc(projectPublishedArticle(a), projectPublishedArticle(b)),
      );

    return published.slice(0, query.take);
  }

  async findPublishedBySlug(slug: string): Promise<ArticleDetailEntity | null> {
    const found = this.items.find((item) => item.slug === slug && isPublishedArticle(item));
    return found ?? null;
  }
}

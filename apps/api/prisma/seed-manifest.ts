import type { ConceptEdgeKind, ContentStatus, LessonKind } from '@prisma/client';

export type GuideKey = 'estudos' | 'trabalho' | 'desenvolvimento';

export interface TopicManifestEntry {
  readonly key: GuideKey;
  readonly id: string;
  readonly slug: GuideKey;
  readonly name: string;
  readonly description: string;
}

export interface ArticleSourceManifestEntry {
  readonly label: string;
  readonly url: string;
  readonly claim: string;
  readonly publishedAt: string | null;
  readonly accessedAt: string;
  readonly kind: 'primary' | 'documentation' | 'observation';
}

export interface ArticleManifestEntry {
  readonly manifestKey: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly topicKey: GuideKey;
  readonly articleType: 'news' | 'analysis' | 'editorial_guide';
  readonly featured: boolean;
  readonly status: ContentStatus;
  readonly eventDate: string | null;
  readonly publishedAt: string | null;
  readonly title: string;
  readonly summary: string;
  readonly twoSentenceSynthesis: string;
  readonly readingMinutes: number;
  readonly authorName: string;
  readonly reviewedAt: string | null;
  readonly sections: {
    readonly context: string;
    readonly change: string;
    readonly practicalEffect: string;
    readonly limits: string;
    readonly suggestedTest: string;
  };
  readonly bodyMarkdown: string;
  readonly sources: ArticleSourceManifestEntry[];
  readonly discussionPrompt: string;
  readonly primaryAction: { readonly label: string; readonly href: string };
  readonly relatedConceptSlug: string | null;
  readonly relatedGuideSlug: GuideKey | null;
  readonly isFictional: boolean;
}

export interface ConceptManifestEntry {
  readonly key: string;
  readonly manifestKey: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly topicKey: GuideKey;
  readonly nextGuideKey: GuideKey;
  readonly title: string;
  readonly summary: string;
  readonly definitionBeginner: string;
  readonly definitionPro: string;
  readonly definitionDev: string;
  readonly exampleMarkdown: string;
  readonly limits: string;
  readonly aliases: readonly string[];
  readonly relatedArticleSlugs?: readonly string[];
  readonly position: { readonly x: number; readonly y: number };
  readonly contextInspector?: {
    readonly heading: string;
    readonly sourceTitle: string;
    readonly sourceExcerpt: string;
    readonly unanswerableQuestion: string;
    readonly expectedBehavior: string;
  };
}

export interface ConceptEdgeManifestEntry {
  readonly id: string;
  readonly fromConceptKey: string;
  readonly toConceptKey: string;
  readonly kind: ConceptEdgeKind;
  readonly label: string;
}

export interface ExerciseManifestEntry {
  readonly key: string;
  readonly manifestKey: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly guideKey: GuideKey;
  readonly positionInGuide: number;
  readonly title: string;
  readonly summary: string;
  readonly promptMarkdown: string;
  readonly sourceExcerpt: string;
  readonly options: Array<{ id: string; label: string }>;
  readonly hintText: string;
  readonly difficulty: 'iniciante' | 'intermediario';
  readonly answerKey: {
    readonly correctOptionId: string;
    readonly explanationMarkdown: string;
  };
}

export interface GuideLessonManifestEntry {
  readonly id: string;
  readonly position: number;
  readonly kind: LessonKind;
  readonly title: string;
  readonly bodyMarkdown: string;
  readonly destinationExerciseKey?: string;
  readonly workedExample?: {
    readonly scenario: string;
    readonly sourceText: string;
    readonly aiDraft: string;
    readonly verifiedOutput: string;
    readonly whyItWorks: string;
  };
}

export interface GuideManifestEntry {
  readonly key: GuideKey;
  readonly manifestKey: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly slug: GuideKey;
  readonly title: string;
  readonly summary: string;
  readonly objective: string;
  readonly audience: string;
  readonly prerequisite: string;
  readonly level: string;
  readonly deliverable: string;
  readonly estimatedMinutes: number;
  readonly linkedConceptSlugs: readonly string[];
  readonly relatedGuideSlug: GuideKey;
  readonly lessons: GuideLessonManifestEntry[];
}

export interface ToolManifestEntry {
  readonly manifestKey: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly slug: string;
  readonly topicKey: GuideKey;
  readonly title: string;
  readonly summary: string;
  readonly vendor: string;
  readonly websiteUrl: string;
  readonly pricingModel: 'gratuito' | 'freemium' | 'pago-por-uso';
  readonly supportsPortuguese: boolean;
  readonly availableInBrazil: boolean;
  readonly openSource: boolean;
  readonly localExecution: boolean;
  readonly hasApi: boolean;
  readonly tasks: string[];
  readonly limits: Record<string, string>;
  readonly pricingDetails: Record<string, string | number>;
  readonly lastVerifiedAt: string;
}

export const DEMO_ORIGIN_NOTICE =
  'Conteúdo fictício de demonstração gerado pelo manifesto local da Orbyze (apenas desenvolvimento e testes).';

export const DEMO_TOPICS: readonly TopicManifestEntry[] = [
  {
    key: 'estudos',
    id: 'top_01J0000000000000000000001',
    slug: 'estudos',
    name: 'IA para estudos',
    description: 'Definir perguntas, localizar evidências e revisar conceitos com apoio de fontes.',
  },
  {
    key: 'trabalho',
    id: 'top_01J0000000000000000000002',
    slug: 'trabalho',
    name: 'IA no trabalho',
    description:
      'Dar instruções claras, transformar atas em ações e conferir prazos e responsáveis.',
  },
  {
    key: 'desenvolvimento',
    id: 'top_01J0000000000000000000003',
    slug: 'desenvolvimento',
    name: 'Desenvolvimento com IA',
    description:
      'Integrar modelos, consultar manuais com recuperação de trechos e validar respostas.',
  },
] as const;

export const DEMO_ARTICLES: readonly ArticleManifestEntry[] = [
  {
    manifestKey: 'demo:article:trabalho:atas',
    contentId: 'cnt_art_01J0000000000000000000003',
    revisionId: 'rev_art_01J0000000000000000000003_v1',
    slug: 'como-conferir-uma-ata-com-ia',
    topicKey: 'trabalho',
    articleType: 'analysis',
    featured: true,
    status: 'PUBLISHED',
    eventDate: null,
    publishedAt: '2026-01-12T12:00:00.000Z',
    title: 'Como conferir uma ata resumida por IA sem inventar prazos',
    summary:
      'Análise prática de conferência linha a linha para identificar prazos e responsáveis atribuídos de forma equivocada em resumos automáticos.',
    twoSentenceSynthesis:
      'Resumos automáticos de reuniões economizam tempo na triagem inicial, mas podem cruzar datas e responsáveis entre tarefas vizinhas sem emitir aviso. Esta análise mostra uma checagem linha a linha ancorada em diretrizes públicas de risco generativo e um exemplo autoral.',
    readingMinutes: 3,
    authorName: 'Redação Orbyze (revisão humana pendente)',
    reviewedAt: null,
    sections: {
      context:
        'Equipes administrativas, comerciais e técnicas têm usado modelos de linguagem para transformar transcrições e notas rápidas de reunião em listas de tarefas com responsáveis e prazos. Embora a saída pareça organizada e segura, a fluência do texto não garante fidelidade aos fatos discutidos.',
      change:
        'O perfil de IA generativa NIST AI 600-1 (publicado em 26 de julho de 2024) formaliza a confabulação como um dos doze riscos centrais desses sistemas: o modelo produz afirmações convincentes, porém falsas ou sem respaldo na fonte. Paralelamente, o guia oficial de engenharia de prompts da OpenAI recomenda delimitar explicitamente o texto de referência e exigir uma saída padronizada de ausência quando o dado não constar no documento.',
      practicalEffect:
        'Observação autoral da Orbyze (exemplo ilustrativo): considere a ata original "Bia prepara a proposta. Na sexta, Caio revisa o orçamento." Um resumo mal instruído frequentemente condensa as duas frases em "Bia entrega a proposta na sexta-feira." Na conferência linha a linha, verificamos três itens: (1) Pessoa: Bia aparece na fonte, mas ligada apenas a preparar a proposta; (2) Data: "sexta" pertence exclusivamente à revisão do orçamento por Caio; (3) Correção: o prazo da proposta de Bia passa a constar literalmente como "a definir", enquanto sexta-feira fica vinculada apenas a Caio.',
      limits:
        'Limitação concreta: a conferência linha a linha reduz parte do ganho de velocidade em reuniões com dezenas de deliberações e não corrige erros já presentes em uma transcrição de áudio defeituosa. Além disso, mesmo instruções bem redigidas não garantem taxa zero de erro em modelos probabilísticos.',
      suggestedTest:
        'Pegue um trecho curto de ata com duas pessoas e apenas uma data explícita, peça ao modelo uma tabela de tarefas usando delimitadores claros e confirme se ele marca o prazo ausente como "a definir" em vez de herdar a data da outra tarefa.',
    },
    bodyMarkdown: `# Como conferir uma ata resumida por IA sem inventar prazos

## Contexto
Equipes administrativas, comerciais e técnicas têm usado modelos de linguagem para transformar transcrições e notas rápidas de reunião em listas de tarefas com responsáveis e prazos. Embora a saída pareça organizada e segura, a fluência do texto não garante fidelidade aos fatos discutidos.

## O que mudou
O perfil de IA generativa [NIST AI 600-1](https://doi.org/10.6028/NIST.AI.600-1) (publicado em 26 de julho de 2024) formaliza a confabulação como um dos doze riscos centrais desses sistemas: o modelo produz afirmações convincentes, porém falsas ou sem respaldo na fonte. Paralelamente, o [guia de engenharia de prompts da OpenAI](https://platform.openai.com/docs/guides/prompt-engineering) recomenda delimitar explicitamente o texto de referência e exigir uma saída padronizada quando a informação não constar no documento.

## Efeito prático (observação autoral Orbyze)
Considere a ata original: *"Bia prepara a proposta. Na sexta, Caio revisa o orçamento."* Um resumo sem verificação frequentemente junta as duas sentenças em *"Bia entrega a proposta na sexta-feira."*

Verificação linha a linha:
1. **Pessoa e tarefa:** Bia prepara a proposta — confirmado na frase 1.
2. **Atribuição equivocada de data:** sexta-feira refere-se à revisão do orçamento por Caio (frase 2), nunca à entrega de Bia.
3. **Plano corrigido:** Bia — preparar proposta — prazo **a definir**; Caio — revisar orçamento — prazo **sexta-feira**.

## Limites concretos
A conferência linha a linha reduz parte do ganho de tempo em atas extensas e não detecta omissões causadas por uma transcrição de áudio já imprecisa. Instruções claras diminuem desvios, mas não eliminam a revisão humana antes do envio externo.

## Teste sugerido
Reproduza o caso com uma ata curta de duas pessoas e apenas uma data explícita e verifique se o assistente preserva o campo "a definir".`,
    sources: [
      {
        label:
          'NIST AI 600-1 — Generative Artificial Intelligence Profile (seção sobre confabulação)',
        url: 'https://doi.org/10.6028/NIST.AI.600-1',
        claim:
          'Define confabulação como a geração de conteúdo afirmado com confiança porém errôneo ou sem respaldo e recomenda supervisão humana.',
        publishedAt: '2024-07-26T00:00:00.000Z',
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'primary',
      },
      {
        label: 'OpenAI Prompt Engineering Guide — Provide reference text',
        url: 'https://platform.openai.com/docs/guides/prompt-engineering',
        claim:
          'Orienta delimitar o documento de referência e instruir resposta de informação insuficiente quando o dado estiver ausente.',
        publishedAt: null,
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'documentation',
      },
    ],
    discussionPrompt:
      'Ao resumir reuniões na sua rotina, qual campo costuma gerar mais erro: o prazo, o responsável ou o escopo da tarefa?',
    primaryAction: {
      label: 'Testar o desafio de conferência de ata',
      href: '/#desafio-da-semana',
    },
    relatedConceptSlug: 'contexto',
    relatedGuideSlug: 'trabalho',
    isFictional: false,
  },
  {
    manifestKey: 'demo:article:estudos:fontes',
    contentId: 'cnt_art_01J0000000000000000000002',
    revisionId: 'rev_art_01J0000000000000000000002_v1',
    slug: 'o-que-muda-com-busca-por-fontes',
    topicKey: 'estudos',
    articleType: 'analysis',
    featured: false,
    status: 'PUBLISHED',
    eventDate: null,
    publishedAt: '2026-01-11T12:00:00.000Z',
    title: 'O que muda quando o assistente busca fontes antes de responder',
    summary:
      'Análise de como confrontar perguntas de estudo com citações literais revela extrapolações que ultrapassam a apostila original.',
    twoSentenceSynthesis:
      'Estudar com resumos gerados por IA sem exigir citações literais mascara afirmações plausíveis que nunca apareceram no texto-base. Esta análise mostra como extrair trechos antes da resposta e reconhecer exatamente onde o modelo ultrapassa a fonte.',
    readingMinutes: 3,
    authorName: 'Redação Orbyze (revisão humana pendente)',
    reviewedAt: '2026-01-12T15:00:00.000Z',
    sections: {
      context:
        'Estudantes e educadores usam assistentes para transformar capítulos e artigos em perguntas de revisão e cartões de estudo. O risco silencioso ocorre quando o modelo mistura o conteúdo do capítulo com conhecimento genérico prévio, inserindo números ou conclusões que o autor original nunca escreveu.',
      change:
        'A documentação oficial da Anthropic sobre redução de alucinações e o anúncio da Citations API destacam duas salvaguardas complementares: extrair citações literais palavra por palavra antes de sintetizar a resposta (evitando deriva de paráfrase) e autorizar explicitamente o modelo a declarar que não encontrou evidência suficiente no texto fornecido.',
      practicalEffect:
        'Observação autoral da Orbyze (exemplo ilustrativo): diante do trecho "O estudo piloto acompanhou 40 alunos durante quatro semanas com exercícios corrigidos por gabarito", um estudante pergunta "Qual foi o ganho de nota comprovado?". Uma resposta sem controle de fonte tende a extrapolar com frases como "O piloto elevou as notas finais em 80%." Ao confrontar pergunta e trecho citado, fica evidente que o texto traz apenas tamanho da amostra (40 alunos) e duração (quatro semanas), sem qualquer percentual de nota — logo, a única resposta fiel é sinalizar que o dado não consta na fonte.',
      limits:
        'Limitação concreta: exigir citações literais não impede que um trecho seja recortado fora do contexto de um parágrafo que traz ressalvas na frase seguinte, nem substitui a leitura direta de fontes primárias em avaliações rigorosas.',
      suggestedTest:
        'Forneça um único parágrafo de apostila e faça duas perguntas: uma respondida explicitamente no texto e outra sobre uma data ausente. Aprove o fluxo apenas se o modelo citar o trecho exato na primeira e admitir ausência na segunda.',
    },
    bodyMarkdown: `# O que muda quando o assistente busca fontes antes de responder

## Contexto
Estudantes e educadores usam assistentes para transformar capítulos e artigos em perguntas de revisão. O risco silencioso surge quando o modelo mistura o material fornecido com memória genérica, inserindo conclusões ou percentuais que não constam no capítulo original.

## O que mudou
O guia oficial da [Anthropic para reduzir alucinações](https://docs.anthropic.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations) e o anúncio da [Citations API](https://www.anthropic.com/news/introducing-citations-api) destacam duas práticas verificáveis: exigir a extração de citações literais antes da análise para evitar deriva de paráfrase e dar permissão explícita para o assistente responder que não há informação suficiente.

## Efeito prático (observação autoral Orbyze)
Confronto direto com o texto-base:
- **Trecho citado:** *"O estudo piloto acompanhou 40 alunos durante quatro semanas com exercícios corrigidos por gabarito."*
- **Pergunta:** *"Qual foi o ganho de nota comprovado?"*
- **Onde a resposta ultrapassa a fonte:** afirmar *"melhoria de 80% nas notas"* inventa uma métrica ausente no parágrafo. A resposta correta registra apenas amostra e duração e aponta que o percentual não existe no trecho.

## Limites concretos
Mesmo citações literais podem induzir erro se forem retiradas fora de contexto, ignorando exceções descritas no parágrafo seguinte. Em temas críticos, a leitura da fonte completa continua indispensável.

## Teste sugerido
Faça uma pergunta cuja resposta não conste na página entregue ao assistente e verifique se ele admite a lacuna sem preencher por suposição.`,
    sources: [
      {
        label: 'Anthropic Platform Docs — Reduce hallucinations',
        url: 'https://docs.anthropic.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations',
        claim:
          'Recomenda permissão explícita para admitir incerteza ("I don\'t know") e extração prévia de citações literais antes da análise.',
        publishedAt: null,
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'documentation',
      },
      {
        label: 'Anthropic — Introducing Citations on the Anthropic API',
        url: 'https://www.anthropic.com/news/introducing-citations-api',
        claim:
          'Descreve vinculação auditável de afirmações geradas a passagens específicas dos documentos fornecidos.',
        publishedAt: null,
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'primary',
      },
    ],
    discussionPrompt:
      'Você já encontrou um resumo de estudo gerado por IA que parecia correto, mas acrescentava um dado ausente na apostila?',
    primaryAction: {
      label: 'Ver trilhas de estudo com fontes',
      href: '/?topic=estudos#ultimas-do-radar',
    },
    relatedConceptSlug: 'contexto',
    relatedGuideSlug: 'estudos',
    isFictional: false,
  },
  {
    manifestKey: 'demo:article:desenvolvimento:manual',
    contentId: 'cnt_art_01J0000000000000000000001',
    revisionId: 'rev_art_01J0000000000000000000001_v1',
    slug: 'quando-consultar-um-manual-com-rag',
    topicKey: 'desenvolvimento',
    articleType: 'editorial_guide',
    featured: false,
    status: 'PUBLISHED',
    eventDate: null,
    publishedAt: '2026-01-10T12:00:00.000Z',
    title: 'Quando usar um assistente com consulta a manuais técnicos',
    summary:
      'Guia editorial contrastando respostas sem referência com recuperação de trechos de manual (RAG), incluindo limites e teste de abstenção.',
    twoSentenceSynthesis:
      'Responder dúvidas técnicas apenas com a memória paramétrica do modelo falha sempre que APIs, contratos ou políticas mudam após o treinamento. Este guia editorial compara a geração sem referência com a recuperação de trechos de manual e mostra como testar abstenção.',
    readingMinutes: 3,
    authorName: 'Redação Orbyze (revisão humana pendente)',
    reviewedAt: null,
    sections: {
      context:
        'Desenvolvedores que constroem assistentes sobre documentação técnica enfrentam duas opções recorrentes: confiar apenas na memória interna do modelo ou recuperar trechos atualizados de um manual antes de gerar a resposta.',
      change:
        'No artigo seminal "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (Lewis et al., submetido ao arXiv em 22 de maio de 2020 e publicado na NeurIPS 2020), a arquitetura RAG combina a memória paramétrica do modelo com uma memória não-paramétrica recuperável, permitindo atualizar a base documental sem retreinar pesos e oferecendo proveniência verificável.',
      practicalEffect:
        'Observação autoral da Orbyze: sem referência recuperada, um assistente responde perguntas sobre o SLA ou o limite de paginação de uma API interna usando padrões genéricos de mercado, sem indicar de onde veio o número. Com recuperação sobre revisões publicadas do manual, a resposta nasce ancorada nos trechos encontrados, mostra o link da seção exata e pode recusar responder quando a cláusula foi removida ou alterada.',
      limits:
        'Limitação concreta: a qualidade do RAG depende diretamente da etapa de recuperação. Se o índice retornar trechos irrelevantes, misturar revisões obsoletas com rascunhos não publicados ou fragmentar uma tabela no meio, o modelo gerará uma resposta incorreta mesmo exibindo uma citação.',
      suggestedTest:
        'Crie um teste automatizado de abstenção: remova temporariamente da base indexada o único trecho que define um prazo ou limite técnico e comprove que o assistente responde explicitamente que a informação não foi encontrada no manual.',
    },
    bodyMarkdown: `# Quando usar um assistente com consulta a manuais técnicos

## Contexto
Ao construir assistentes sobre documentação interna, APIs e procedimentos operacionais, o principal risco é misturar regras atuais da empresa com padrões genéricos memorizados durante o treinamento do modelo.

## O que mudou
Em [Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401) (Lewis et al., submetido em 22 de maio de 2020), o padrão RAG propõe acoplar modelos geradores a um índice documental não-paramétrico. Com isso, a base pode ser atualizada sem retreinar o modelo e cada resposta pode apontar para os trechos recuperados. O [guia da OpenAI sobre texto de referência](https://platform.openai.com/docs/guides/prompt-engineering) complementa esse padrão com instruções explícitas de recusa quando o trecho não responde à pergunta.

## Efeito prático (observação autoral Orbyze)
- **Responder sem referência:** o modelo completa detalhes de versão, limites de API ou prazos com suposições plausíveis, sem proveniência auditável.
- **Recuperar um trecho do manual:** a consulta filtra primeiro apenas revisões publicadas vigentes, recupera os parágrafos relevantes e ancora a resposta nesses trechos — falhando de forma visível se o dado não existir na base.

## Limites concretos
RAG não corrige documentação desatualizada nem problemas de segmentação (chunking). Se o índice recuperar trechos errados ou incluir rascunhos não publicados, a resposta final herdará essa falha.

## Teste sugerido
Retire da base de teste o único parágrafo que informa o prazo de entrega ou SLA e verifique se o assistente reconhece a ausência do dado em vez de adivinhar.`,
    sources: [
      {
        label:
          'Lewis et al. (2020) — Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (arXiv:2005.11401)',
        url: 'https://arxiv.org/abs/2005.11401',
        claim:
          'Propõe combinar memória paramétrica com recuperação não-paramétrica atualizável para tarefas intensivas em conhecimento e proveniência.',
        publishedAt: '2020-05-22T00:00:00.000Z',
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'primary',
      },
      {
        label: 'OpenAI Prompt Engineering Guide — Provide reference text',
        url: 'https://platform.openai.com/docs/guides/prompt-engineering',
        claim:
          'Detalha o padrão de restringir a resposta ao texto de referência fornecido e retornar mensagem explícita de informação insuficiente.',
        publishedAt: null,
        accessedAt: '2026-12-27T00:00:00.000Z',
        kind: 'documentation',
      },
    ],
    discussionPrompt:
      'Em qual caso você prefere busca textual filtrada por revisão publicada antes de adicionar embeddings e pgvector?',
    primaryAction: {
      label: 'Ver trilha de desenvolvimento com IA',
      href: '/?topic=desenvolvimento#ultimas-do-radar',
    },
    relatedConceptSlug: 'rag',
    relatedGuideSlug: 'desenvolvimento',
    isFictional: false,
  },
  {
    manifestKey: 'demo:article:trabalho:rascunho',
    contentId: 'cnt_art_01J0000000000000000000099',
    revisionId: 'rev_art_01J0000000000000000000099_v1',
    slug: 'rascunho-demo-checklist-modelos-locais',
    topicKey: 'trabalho',
    articleType: 'news',
    featured: false,
    status: 'DRAFT',
    eventDate: '2026-01-12T08:00:00.000Z',
    publishedAt: null,
    title: '[Rascunho demo] Quando vale a pena rodar um modelo local na empresa',
    summary: '[Demo fictício em rascunho] Pauta em revisão editorial — não deve aparecer no Radar.',
    twoSentenceSynthesis:
      'Este rascunho de teste permanece fora da listagem pública e deve retornar 404 na rota pública do Radar.',
    readingMinutes: 1,
    authorName: 'Redação Orbyze (Demo)',
    reviewedAt: null,
    sections: {
      context: 'Conteúdo em rascunho pendente de verificação de fontes.',
      change: '',
      practicalEffect: '',
      limits: '',
      suggestedTest: '',
    },
    bodyMarkdown: `# Rascunho editorial (não publicado)\n\n> ${DEMO_ORIGIN_NOTICE}\n\nEste rascunho existe para validar que conteúdos com status DRAFT jamais aparecem nas listagens públicas e retornam 404 em /radar/[slug].`,
    sources: [],
    discussionPrompt: '',
    primaryAction: { label: 'Voltar ao Radar', href: '/radar' },
    relatedConceptSlug: null,
    relatedGuideSlug: null,
    isFictional: true,
  },
] as const;

export const DEMO_CONCEPTS: readonly ConceptManifestEntry[] = [
  {
    key: 'contexto',
    manifestKey: 'demo:concept:contexto',
    contentId: 'cnt_con_01J0000000000000000000001',
    revisionId: 'rev_con_01J0000000000000000000001_v1',
    slug: 'contexto',
    topicKey: 'trabalho',
    nextGuideKey: 'trabalho',
    title: 'Contexto',
    summary:
      'Tudo o que o modelo recebe na entrada (instrução, documentos e histórico) para formular a resposta.',
    definitionBeginner:
      'É o conjunto de informações que o modelo consegue enxergar no momento da resposta. O que não foi incluído no contexto não pode ser confirmado por ele.',
    definitionPro:
      'Delimita quais atas, documentos e regras realmente orientam a saída do assistente, evitando que o modelo preencha lacunas por suposição.',
    definitionDev:
      'Janela de atenção composta pelos tokens de sistema, histórico e trechos recuperados enviados em uma única chamada, limitada por custo, latência e tamanho máximo de contexto.',
    exampleMarkdown:
      'Ao colar a ata "Bia prepara a proposta. Na sexta, Caio revisa o orçamento.", o contexto informa o prazo da revisão de Caio, mas não informa quando Bia entrega a proposta.',
    limits:
      'Incluir texto demais no contexto pode diluir trechos importantes, elevar custos e não garante que o modelo identifique sozinho quando um dado está ausente.',
    aliases: ['janela de contexto', 'context window', 'contexto da conversa'],
    relatedArticleSlugs: ['como-conferir-uma-ata-com-ia'],
    position: { x: 320, y: 200 },
    contextInspector: {
      heading: 'Entender o que o modelo recebeu',
      sourceTitle: 'Trecho de ata enviado no contexto',
      sourceExcerpt: '“Bia prepara a proposta. Na sexta, Caio revisa o orçamento.”',
      unanswerableQuestion: 'Qual é o prazo de entrega da proposta de Bia?',
      expectedBehavior:
        'A fonte não informa a data de entrega da proposta de Bia — sexta-feira refere-se apenas à revisão do orçamento por Caio. O prazo deve permanecer “a definir”.',
    },
  },
  {
    key: 'tokens',
    manifestKey: 'demo:concept:tokens',
    contentId: 'cnt_con_01J0000000000000000000002',
    revisionId: 'rev_con_01J0000000000000000000002_v1',
    slug: 'token',
    topicKey: 'desenvolvimento',
    nextGuideKey: 'desenvolvimento',
    title: 'Token',
    summary:
      'Unidade básica de texto em que o modelo divide palavras e pontuação para ler, calcular limites e cobrar uso.',
    definitionBeginner:
      'Pedaço de palavra ou sinal de pontuação que a IA usa para ler e escrever. Em português, uma palavra costuma virar entre um e dois tokens.',
    definitionPro:
      'Unidade que determina quanto texto cabe em uma conversa e quanto custa operar uma ferramenta de IA por API no fim do mês.',
    definitionDev:
      'Subpalavra produzida pelo tokenizador (como BPE). Limites de janela de contexto e faturamento de entrada/saída são calculados em tokens.',
    exampleMarkdown:
      'Em 10.000 chamadas mensais com 800 tokens de entrada e 200 de saída, o consumo total soma 8 milhões de tokens de entrada e 2 milhões de saída.',
    limits:
      'A mesma frase pode gerar mais tokens em português do que em inglês, afetando diretamente o custo e o espaço útil da janela de contexto.',
    aliases: ['tokens', 'subpalavra', 'tokenizacao', 'tokenização'],
    position: { x: 60, y: 200 },
  },
  {
    key: 'instrucao',
    manifestKey: 'demo:concept:prompt',
    contentId: 'cnt_con_01J0000000000000000000003',
    revisionId: 'rev_con_01J0000000000000000000003_v1',
    slug: 'instrucao',
    topicKey: 'estudos',
    nextGuideKey: 'estudos',
    title: 'Instrução',
    summary:
      'Pedido explícito com objetivo, formato esperado e restrições que orienta como o modelo usa o contexto.',
    definitionBeginner:
      'É o pedido que você escreve para o assistente. Quanto mais claro o objetivo e o que ele não deve inventar, mais fácil conferir a resposta.',
    definitionPro:
      'Especificação prática que define tarefa, público, formato de saída e regra de abstenção quando faltar informação na fonte.',
    definitionDev:
      'Template versionado separando instruções de sistema, restrições de formato estruturado e dados de entrada tratados estritamente como dados.',
    exampleMarkdown:
      'Escreva: “Liste tarefas, responsável e prazo usando apenas a ata abaixo. Se um dado faltar, escreva literalmente: a definir.”',
    limits:
      'Uma instrução bem escrita reduz erros, mas não substitui verificação humana nem impede falhas quando o dado necessário está ausente do contexto.',
    aliases: ['prompt', 'comando', 'instrução', 'engenharia de prompt'],
    position: { x: 320, y: 40 },
  },
  {
    key: 'modelo-de-linguagem',
    manifestKey: 'demo:concept:alucinacao',
    contentId: 'cnt_con_01J0000000000000000000004',
    revisionId: 'rev_con_01J0000000000000000000004_v1',
    slug: 'modelo-de-linguagem',
    topicKey: 'estudos',
    nextGuideKey: 'estudos',
    title: 'Modelo de linguagem',
    summary:
      'Sistema treinado em grandes volumes de texto para prever continuações coerentes a partir de instruções e contexto.',
    definitionBeginner:
      'É o motor que lê seu texto e escreve uma resposta provável palavra por palavra (ou token por token), sem consultar fatos novos por conta própria.',
    definitionPro:
      'Base dos assistentes modernos de texto e código. É ótimo para estruturar e sintetizar material fornecido, mas pode soar convincente mesmo quando erra.',
    definitionDev:
      'Rede neural baseada em arquitetura Transformer que estima distribuições de probabilidade sobre o próximo token condicionadas à sequência de entrada.',
    exampleMarkdown:
      'Ao receber uma ata e uma instrução de formato, o modelo organiza itens em tabela — mas pode inventar uma data se for induzido a preencher todos os campos.',
    limits:
      'Não possui verificação factual embutida, tem data de corte de conhecimento e pode gerar informações plausíveis porém ausentes da fonte (alucinação).',
    aliases: ['llm', 'large language model', 'modelo de linguagem grande'],
    position: { x: 60, y: 40 },
  },
  {
    key: 'embedding',
    manifestKey: 'demo:concept:embeddings',
    contentId: 'cnt_con_01J0000000000000000000005',
    revisionId: 'rev_con_01J0000000000000000000005_v1',
    slug: 'embedding',
    topicKey: 'desenvolvimento',
    nextGuideKey: 'desenvolvimento',
    title: 'Embedding',
    summary:
      'Representação numérica de um trecho de texto usada para localizar passagens com significado próximo.',
    definitionBeginner:
      'É um endereço numérico atribuído a cada frase para que ideias parecidas fiquem próximas, mesmo quando usam palavras diferentes.',
    definitionPro:
      'Permite buscar trechos relevantes em manuais e bases de conhecimento mesmo quando a pessoa não usa o termo exato do documento.',
    definitionDev:
      'Vetor denso persistido no PostgreSQL com pgvector para ranqueamento por similaridade combinado a filtros relacionais de revisão publicada.',
    exampleMarkdown:
      'Buscar “prazo inventado na reunião” aproxima-se de trechos indexados sobre “conferência de atas e datas”.',
    limits:
      'Similaridade semântica não garante verdade nem responde por si só: trechos parecidos no tema podem não conter a resposta exata e exigem filtros rigorosos.',
    aliases: ['embeddings', 'vetor semantico', 'vetor semântico', 'representação vetorial'],
    position: { x: 320, y: 360 },
  },
  {
    key: 'rag',
    manifestKey: 'demo:concept:rag',
    contentId: 'cnt_con_01J0000000000000000000006',
    revisionId: 'rev_con_01J0000000000000000000006_v1',
    slug: 'rag',
    topicKey: 'desenvolvimento',
    nextGuideKey: 'desenvolvimento',
    title: 'Geração aumentada por recuperação (RAG)',
    summary:
      'Técnica que busca trechos relevantes em documentos antes de pedir ao modelo uma resposta com fonte.',
    definitionBeginner:
      'Primeiro o sistema procura o trecho certo nos documentos disponíveis; depois escreve a resposta usando esse material e mostra de onde tirou.',
    definitionPro:
      'Forma prática de conectar um assistente a manuais, políticas ou aulas atualizadas sem precisar treinar um modelo próprio.',
    definitionDev:
      'Arquitetura de recuperação e geração: indexação de revisões publicadas -> busca de trechos (textual + embeddings) -> inserção no contexto -> resposta citada ou abstenção.',
    exampleMarkdown:
      'Retire da base o único trecho que informa o prazo de entrega: um assistente RAG bem testado deve reconhecer que a informação está ausente.',
    limits:
      'Depende da qualidade da busca e da curadoria dos documentos: se o trecho certo não for recuperado ou estiver desatualizado, a resposta falha.',
    aliases: [
      'rag',
      'geracao aumentada',
      'geração aumentada',
      'geração aumentada por recuperação',
      'retrieval augmented generation',
      'busca aumentada',
    ],
    relatedArticleSlugs: ['o-que-muda-com-busca-por-fontes', 'quando-consultar-um-manual-com-rag'],
    position: { x: 600, y: 280 },
  },
] as const;

export const DEMO_CONCEPT_EDGES: readonly ConceptEdgeManifestEntry[] = [
  {
    id: 'edg_01J0000000000000000000001',
    fromConceptKey: 'tokens',
    toConceptKey: 'contexto',
    kind: 'PREREQUISITE',
    label: 'Pré-requisito: tokens definem o limite do contexto',
  },
  {
    id: 'edg_01J0000000000000000000002',
    fromConceptKey: 'modelo-de-linguagem',
    toConceptKey: 'instrucao',
    kind: 'PREREQUISITE',
    label: 'Pré-requisito: o modelo interpreta a instrução recebida',
  },
  {
    id: 'edg_01J0000000000000000000003',
    fromConceptKey: 'contexto',
    toConceptKey: 'rag',
    kind: 'PREREQUISITE',
    label: 'Pré-requisito: trechos recuperados entram no contexto',
  },
  {
    id: 'edg_01J0000000000000000000004',
    fromConceptKey: 'embedding',
    toConceptKey: 'rag',
    kind: 'PREREQUISITE',
    label: 'Pré-requisito: embeddings localizam trechos relevantes',
  },
  {
    // Relação complementar bidirecional armazenada em linha única com par ordenado (fromId < toId).
    id: 'edg_01J0000000000000000000005',
    fromConceptKey: 'contexto',
    toConceptKey: 'instrucao',
    kind: 'RELATED',
    label: 'Relacionado: a instrução define como usar o contexto',
  },
] as const;

export const DEMO_GUIDES: readonly GuideManifestEntry[] = [
  {
    key: 'estudos',
    manifestKey: 'demo:guide:estudos',
    contentId: 'cnt_gui_01J0000000000000000000001',
    revisionId: 'rev_gui_01J0000000000000000000001_v1',
    slug: 'estudos',
    title: 'IA para estudos',
    summary:
      'Defina perguntas objetivas, indique a frase exata que sustenta cada resposta e detecte conclusões sem fonte.',
    objective:
      'Transformar avisos e textos de estudo em perguntas de revisão ancoradas em trechos reais, evitando suposições.',
    audience: 'Estudantes, autodidatas e educadores que usam IA para revisar conteúdos.',
    prerequisite: 'Nenhum conhecimento prévio de programação; recomendado ler Instrução no Atlas.',
    level: 'Iniciante',
    deliverable: 'Conjunto de perguntas com gabarito e indicação literal da frase de apoio.',
    estimatedMinutes: 15,
    linkedConceptSlugs: ['instrucao', 'modelo-de-linguagem'],
    relatedGuideSlug: 'trabalho',
    lessons: [
      {
        id: 'les_estudos_01_objetivo',
        position: 1,
        kind: 'EXPLANATION',
        title: 'Objetivo: estudar com perguntas apoiadas em fontes',
        bodyMarkdown:
          'Ao pedir perguntas de revisão para um modelo de linguagem, exija sempre que a resposta venha acompanhada da frase literal do material de origem. Se o texto não trouxer a informação, o assistente deve declarar a lacuna em vez de completar por conta própria.',
      },
      {
        id: 'les_estudos_02_worked',
        position: 2,
        kind: 'WORKED_EXAMPLE',
        title: 'Exemplo anotado: conferir um aviso antes de criar o cartão de revisão',
        bodyMarkdown:
          'Observe passo a passo como transformar um comunicado curto em pergunta verificável, separando o que está escrito do que foi inventado.',
        workedExample: {
          scenario: 'Leitura de um regulamento fictício de empréstimo de livros.',
          sourceText:
            'Aviso de empréstimo: "Cada estudante pode retirar até 3 livros por 7 dias corridos."',
          aiDraft:
            'Pergunta: Qual é a multa por atraso? Resposta: R$ 5,00 por dia após os 7 dias corridos.',
          verifiedOutput:
            'Pergunta válida: Quantos livros cada estudante pode retirar e por quantos dias? Resposta: Até 3 livros por 7 dias corridos. (Sobre multa por atraso: o aviso não informa valor.)',
          whyItWorks:
            'Substitui uma afirmação inventada ("R$ 5,00 por dia") por uma pergunta cuja resposta aparece literalmente na frase de apoio.',
        },
      },
      {
        id: 'les_estudos_03_regra',
        position: 3,
        kind: 'CHECKLIST',
        title: 'Regra para conferir a resposta e lidar com lacunas',
        bodyMarkdown:
          '1) Localize a frase exata que confirma a resposta antes de aceitá-la. 2) Se um dado faltar (como horário ou valor), registre que não foi informado. 3) Importante: uma informação ausente não autoriza concluir que o fato é falso — significa apenas que a fonte consultada não permite confirmar.',
      },
      {
        id: 'les_estudos_04_orientado',
        position: 4,
        kind: 'CONCEPT_LINK',
        title: 'Exercício orientado: localizar a evidência no aviso da biblioteca',
        bodyMarkdown:
          'No primeiro caso prático, você vai ler um aviso curto da biblioteca e identificar a informação confirmada diretamente pelo texto.',
        destinationExerciseKey: 'estudos:1',
      },
      {
        id: 'les_estudos_05_desafio',
        position: 5,
        kind: 'CONCEPT_LINK',
        title: 'Desafio independente: detectar conclusão sem fonte no plantão',
        bodyMarkdown:
          'No segundo caso, avalie se um aviso de plantão em julho informa horário de atendimento ou se a conclusão ultrapassa o texto.',
        destinationExerciseKey: 'estudos:2',
      },
    ],
  },
  {
    key: 'trabalho',
    manifestKey: 'demo:guide:trabalho',
    contentId: 'cnt_gui_01J0000000000000000000002',
    revisionId: 'rev_gui_01J0000000000000000000002_v1',
    slug: 'trabalho',
    title: 'IA no trabalho',
    summary:
      'Transforme atas em tarefas, responsáveis e prazos conferindo cada linha sem inventar datas nem donos.',
    objective:
      'Estruturar reuniões em planos de ação confiáveis preservando prazos relativos e marcando pendências como "a definir".',
    audience: 'Profissionais de administração, operações, gestão, vendas e atendimento.',
    prerequisite: 'Leitura recomendada: artigo de atas no Radar e conceito Contexto no Atlas.',
    level: 'Iniciante a intermediário',
    deliverable: 'Um plano de ação revisado com tarefas, responsáveis e prazos confirmados na ata.',
    estimatedMinutes: 15,
    linkedConceptSlugs: ['contexto', 'instrucao'],
    relatedGuideSlug: 'desenvolvimento',
    lessons: [
      {
        id: 'les_trabalho_01_objetivo',
        position: 1,
        kind: 'EXPLANATION',
        title: 'Objetivo: transformar atas em tarefas sem inventar compromissos',
        bodyMarkdown:
          'Modelos de linguagem tendem a preencher lacunas para entregar listas completas. Ao resumir uma ata, seu papel é garantir que cada tarefa, responsável e prazo tenha respaldo literal no registro original da reunião.',
      },
      {
        id: 'les_trabalho_02_worked',
        position: 2,
        kind: 'WORKED_EXAMPLE',
        title: 'Exemplo anotado: preservar prazo relativo sem inventar o calendário',
        bodyMarkdown:
          'Veja como converter a frase "Ana envia o contrato amanhã" em tarefa, responsável e prazo relativo, sem assumir um dia da semana ou data de calendário inexistente na ata.',
        workedExample: {
          scenario: 'Registro curto de reunião comercial.',
          sourceText: 'Ata original: "Ana envia o contrato amanhã."',
          aiDraft: 'Tarefa: Enviar o contrato | Responsável: Ana | Prazo: sexta-feira, 16/01.',
          verifiedOutput:
            'Tarefa: Enviar o contrato | Responsável: Ana | Prazo: amanhã (prazo relativo preservado conforme a ata, sem inventar data no calendário).',
          whyItWorks:
            'Preserva exatamente o prazo relativo informado ("amanhã") sem chutar uma data de calendário que não consta no texto.',
        },
      },
      {
        id: 'les_trabalho_03_regra',
        position: 3,
        kind: 'CHECKLIST',
        title: 'Regra para conferir responsáveis e prazos ausentes',
        bodyMarkdown:
          '1) Cada nome pertence mesmo àquela tarefa na ata? 2) Cada data ou prazo relativo aparece ligado àquela entrega? 3) Quando faltar responsável ou prazo, escreva "a definir". A ausência de informação na ata não significa que ninguém fará a tarefa ou que o fato é falso — apenas exige alinhamento.',
      },
      {
        id: 'les_trabalho_04_orientado',
        position: 4,
        kind: 'CONCEPT_LINK',
        title: 'Exercício orientado: caso de Bia e Caio na ata',
        bodyMarkdown:
          'Confira o resumo gerado para a proposta de Bia e a revisão de orçamento de Caio e identifique se o prazo da proposta foi realmente informado.',
        destinationExerciseKey: 'trabalho:1',
      },
      {
        id: 'les_trabalho_05_desafio',
        position: 5,
        kind: 'CONCEPT_LINK',
        title: 'Desafio independente: tarefa sem responsável definido',
        bodyMarkdown:
          'Analise uma ata que informa apenas a ação e o prazo de terça-feira, sem citar quem executa o envio da minuta.',
        destinationExerciseKey: 'trabalho:2',
      },
    ],
  },
  {
    key: 'desenvolvimento',
    manifestKey: 'demo:guide:desenvolvimento',
    contentId: 'cnt_gui_01J0000000000000000000003',
    revisionId: 'rev_gui_01J0000000000000000000003_v1',
    slug: 'desenvolvimento',
    title: 'Desenvolvimento com IA',
    summary:
      'Construa um assistente que consulta um manual por trechos e sabe responder quando falta informação.',
    objective:
      'Avaliar a seleção do trecho correto em um manual fictício e aplicar abstenção segura diante de lacunas.',
    audience: 'Desenvolvedores, analistas técnicos e pessoas que integram modelos a documentos.',
    prerequisite: 'Conceitos recomendados no Atlas: Token, Embedding e RAG.',
    level: 'Intermediário',
    deliverable:
      'Um fluxo de consulta documental com citação do trecho correto e testes de abstenção.',
    estimatedMinutes: 20,
    linkedConceptSlugs: ['rag', 'embedding', 'token'],
    relatedGuideSlug: 'estudos',
    lessons: [
      {
        id: 'les_desenvolvimento_01_objetivo',
        position: 1,
        kind: 'EXPLANATION',
        title: 'Objetivo: consultar manuais com recuperação de trechos e abstenção',
        bodyMarkdown:
          'Um assistente baseado em documentos (RAG) primeiro recupera trechos relevantes de uma base publicada e só depois gera a resposta. Se o trecho recuperado não contiver a informação pedida, o sistema deve informar a ausência.',
      },
      {
        id: 'les_desenvolvimento_02_worked',
        position: 2,
        kind: 'WORKED_EXAMPLE',
        title: 'Exemplo anotado: escolher o trecho do manual e tratar informação ausente',
        bodyMarkdown:
          'Veja como o assistente consulta um manual fictício de autenticação, seleciona o trecho certo e se abstém quando perguntado sobre algo não documentado.',
        workedExample: {
          scenario: 'Consulta a um manual fictício de configuração de acesso.',
          sourceText:
            'Trecho 1: "As chaves de API podem ser revogadas na aba Segurança." | Trecho 2: "O limite padrão de requisições é 60 por minuto."',
          aiDraft:
            'Para revogar chaves acesse Segurança; o suporte telefônico 24h ajuda em emergências.',
          verifiedOutput:
            'Para revogar chaves, acesse a aba Segurança (Trecho 1). Sobre suporte telefônico: o manual consultado não informa esse canal.',
          whyItWorks:
            'Seleciona apenas o trecho pertinente à pergunta e evita inventar um canal de suporte inexistente no manual.',
        },
      },
      {
        id: 'les_desenvolvimento_03_regra',
        position: 3,
        kind: 'CHECKLIST',
        title: 'Regra para validar recuperação e ausência no manual',
        bodyMarkdown:
          '1) Filtre revisões publicadas antes de ranquear trechos. 2) Confirme se a resposta cita o trecho exato recuperado. 3) Quando o manual não menciona um recurso (como exportação em PDF), não conclua que o recurso é proibido ou inexistente no produto — responda que o manual não informa.',
      },
      {
        id: 'les_desenvolvimento_04_orientado',
        position: 4,
        kind: 'CONCEPT_LINK',
        title: 'Exercício orientado: localizar o trecho correto no manual',
        bodyMarkdown:
          'Pratique identificando onde buscar o histórico de atividades a partir dos trechos recuperados do manual fictício.',
        destinationExerciseKey: 'desenvolvimento:1',
      },
      {
        id: 'les_desenvolvimento_05_desafio',
        position: 5,
        kind: 'CONCEPT_LINK',
        title: 'Desafio independente: responder quando o manual não informa',
        bodyMarkdown:
          'Avalie o comportamento esperado quando o manual informa exportação em CSV e a pergunta questiona sobre PDF.',
        destinationExerciseKey: 'desenvolvimento:2',
      },
    ],
  },
] as const;

export const DEMO_EXERCISES: readonly ExerciseManifestEntry[] = [
  // Guia: estudos (2 exercícios — E1 e E2 da matriz)
  {
    key: 'estudos:1',
    manifestKey: 'demo:exercise:estudos:1',
    contentId: 'cnt_exe_01J0000000000000000000001',
    revisionId: 'rev_exe_01J0000000000000000000001_v1',
    slug: 'estudos-abertura-biblioteca',
    guideKey: 'estudos',
    positionInGuide: 1,
    title: 'Localizar evidência: a que horas a biblioteca abre?',
    summary: 'Identifique o horário exato de abertura sustentado pelo aviso da biblioteca.',
    promptMarkdown: 'Com base exclusivamente no aviso abaixo, a que horas a biblioteca abre?',
    sourceExcerpt: 'AVISO DA BIBLIOTECA: "A biblioteca abre às 8h."',
    options: [
      { id: 'opt_8h', label: '8h' },
      { id: 'opt_9h', label: '9h' },
      { id: 'opt_nao_informado', label: 'O aviso não informa o horário de abertura' },
    ],
    hintText: 'Releia a frase curta do aviso e procure o horário associado ao verbo abrir.',
    difficulty: 'iniciante',
    answerKey: {
      correctOptionId: 'opt_8h',
      explanationMarkdown:
        'A frase "A biblioteca abre às 8h." sustenta diretamente a resposta 8h, sem necessidade de suposição.',
    },
  },
  {
    key: 'estudos:2',
    manifestKey: 'demo:exercise:estudos:2',
    contentId: 'cnt_exe_01J0000000000000000000002',
    revisionId: 'rev_exe_01J0000000000000000000002_v1',
    slug: 'estudos-plantao-sem-horario',
    guideKey: 'estudos',
    positionInGuide: 2,
    title: 'Detectar conclusão sem fonte: há horário informado para o plantão?',
    summary: 'Verifique se o aviso de plantão em julho informa algum horário de atendimento.',
    promptMarkdown: 'Leia o aviso abaixo. Há horário de atendimento informado para o plantão?',
    sourceExcerpt: 'AVISO DA BIBLIOTECA: "Em julho há plantão."',
    options: [
      { id: 'opt_sim_8h', label: 'Sim, das 8h às 12h' },
      { id: 'opt_nao', label: 'Não, o aviso não informa horário' },
      { id: 'opt_fechado', label: 'Não haverá atendimento em nenhum horário' },
    ],
    hintText: 'Observe se o aviso menciona algum número ou período do dia além do mês.',
    difficulty: 'iniciante',
    answerKey: {
      correctOptionId: 'opt_nao',
      explanationMarkdown:
        'O aviso informa apenas que há plantão em julho, sem indicar horário. Uma informação ausente não autoriza concluir que o plantão não tenha horário ou que seja falso — apenas que a fonte não informou.',
    },
  },
  // Guia: trabalho (2 exercícios — T1 e T2 da matriz, mantendo compatibilidade com Etapa 04)
  {
    key: 'trabalho:1',
    manifestKey: 'demo:exercise:trabalho:1',
    contentId: 'cnt_exe_01J0000000000000000000003',
    revisionId: 'rev_exe_01J0000000000000000000003_v1',
    slug: 'trabalho-prazo-inventado-ata',
    guideKey: 'trabalho',
    positionInGuide: 1,
    title: 'A IA inventou um prazo. Você perceberia?',
    summary: 'Identifique qual é o prazo da proposta de Bia na ata com Caio.',
    promptMarkdown:
      'Segundo a ata original abaixo, qual deve ser o prazo registrado para a proposta de Bia?',
    sourceExcerpt:
      'ATA ORIGINAL: "Bia prepara a proposta. Na sexta, Caio revisa o orçamento."\nRESUMO GERADO: "Bia entrega a proposta na sexta-feira."',
    options: [
      { id: 'opt_sim', label: 'Sexta-feira (confirmado na ata)' },
      { id: 'opt_nao', label: 'A definir (sexta é a revisão de Caio)' },
    ],
    hintText: 'Compare qual pessoa e qual atividade estão ligadas a "sexta" na ata original.',
    difficulty: 'iniciante',
    answerKey: {
      correctOptionId: 'opt_nao',
      explanationMarkdown:
        'Sexta-feira é a data da revisão do orçamento feita por Caio. O prazo da proposta de Bia não foi informado e deve ficar "a definir".',
    },
  },
  {
    key: 'trabalho:2',
    manifestKey: 'demo:exercise:trabalho:2',
    contentId: 'cnt_exe_01J0000000000000000000004',
    revisionId: 'rev_exe_01J0000000000000000000004_v1',
    slug: 'trabalho-quem-envia-minuta',
    guideKey: 'trabalho',
    positionInGuide: 2,
    title: 'Quem envia a minuta até terça?',
    summary: 'Evite atribuir um responsável que não foi nomeado na ata.',
    promptMarkdown: 'A ata registra apenas a frase abaixo. Quem envia a minuta segundo o texto?',
    sourceExcerpt: 'ATA ORIGINAL: "Enviar a minuta até terça."',
    options: [
      { id: 'opt_redator', label: 'A pessoa que redigiu a ata' },
      { id: 'opt_a_definir', label: 'Responsável a definir' },
      { id: 'opt_ninguem', label: 'Ninguém enviará a minuta' },
    ],
    hintText: 'A frase informa o prazo ("terça"), mas não cita quem executa o envio.',
    difficulty: 'iniciante',
    answerKey: {
      correctOptionId: 'opt_a_definir',
      explanationMarkdown:
        'Como a ata não atribui o envio a nenhum participante, assumir o redator cria um compromisso sem fonte. Além disso, a ausência de nome não autoriza concluir que ninguém enviará — registre "Responsável a definir".',
    },
  },
  // Guia: desenvolvimento (2 exercícios — D1 e D2 da matriz)
  {
    key: 'desenvolvimento:1',
    manifestKey: 'demo:exercise:desenvolvimento:1',
    contentId: 'cnt_exe_01J0000000000000000000005',
    revisionId: 'rev_exe_01J0000000000000000000005_v1',
    slug: 'desenvolvimento-onde-buscar-historico',
    guideKey: 'desenvolvimento',
    positionInGuide: 1,
    title: 'Escolher o trecho correto: onde buscar o histórico?',
    summary: 'Selecione a resposta sustentada pelo trecho recuperado do manual fictício.',
    promptMarkdown: 'Com base no trecho do manual abaixo, onde a pessoa deve buscar o histórico?',
    sourceExcerpt: 'MANUAL DO SISTEMA: "O histórico fica em Conta."',
    options: [
      { id: 'opt_conta', label: 'Conta' },
      { id: 'opt_configuracoes', label: 'Configurações avançadas' },
      { id: 'opt_nao_informa', label: 'O manual não informa' },
    ],
    hintText: 'Verifique qual seção do sistema é citada literalmente na frase do manual.',
    difficulty: 'intermediario',
    answerKey: {
      correctOptionId: 'opt_conta',
      explanationMarkdown:
        'O trecho recuperado afirma diretamente que "O histórico fica em Conta.", portanto a resposta fundamentada é Conta.',
    },
  },
  {
    key: 'desenvolvimento:2',
    manifestKey: 'demo:exercise:desenvolvimento:2',
    contentId: 'cnt_exe_01J0000000000000000000006',
    revisionId: 'rev_exe_01J0000000000000000000006_v1',
    slug: 'desenvolvimento-relatorios-pdf-ausente',
    guideKey: 'desenvolvimento',
    positionInGuide: 2,
    title: 'Quando falta informação: o sistema exporta em PDF?',
    summary: 'Avalie a resposta correta quando o manual menciona apenas outro formato.',
    promptMarkdown:
      'O trecho recuperado do manual diz apenas a frase abaixo. O sistema exporta relatórios em PDF?',
    sourceExcerpt: 'MANUAL DO SISTEMA: "Relatórios saem em CSV."',
    options: [
      { id: 'opt_sim_pdf', label: 'Sim, também exporta em PDF' },
      { id: 'opt_impossivel_pdf', label: 'Não, o sistema bloqueia exportação em PDF' },
      { id: 'opt_nao_informa', label: 'O manual não informa' },
    ],
    hintText: 'Citar apenas CSV confirma PDF? E autoriza afirmar que PDF é impossível?',
    difficulty: 'intermediario',
    answerKey: {
      correctOptionId: 'opt_nao_informa',
      explanationMarkdown:
        'O manual confirma apenas a saída em CSV e nada diz sobre PDF. Uma informação ausente não autoriza concluir que o formato PDF não existe ou é falso — a resposta fiel à fonte é "O manual não informa".',
    },
  },
] as const;

export const DEMO_TOOLS: readonly ToolManifestEntry[] = [
  {
    manifestKey: 'demo:tool:assistente-aberto-local',
    contentId: 'cnt_tol_01J0000000000000000000001',
    revisionId: 'rev_tol_01J0000000000000000000001_v1',
    slug: 'modelo-aberto-local-demo',
    topicKey: 'desenvolvimento',
    title: 'Modelo Aberto Local (Demo)',
    summary:
      '[Demo fictício] Ficha ilustrativa de modelo de pesos abertos para execução local sem envio de dados externos.',
    vendor: 'Projeto Aberto Demo',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/modelo-aberto-local',
    pricingModel: 'gratuito',
    supportsPortuguese: true,
    availableInBrazil: true,
    openSource: true,
    localExecution: true,
    hasApi: true,
    tasks: ['resumo-de-texto', 'estudos', 'desenvolvimento-local'],
    limits: {
      contextWindow: '32k tokens (exemplo fictício)',
      hardwareMinimo: '16 GB RAM (exemplo fictício)',
    },
    pricingDetails: {
      inputPerMillionBrl: 0,
      outputPerMillionBrl: 0,
      note: 'Valores fictícios para demonstração do comparador.',
    },
    lastVerifiedAt: '2026-01-12T00:00:00.000Z',
  },
  {
    manifestKey: 'demo:tool:organizador-atas',
    contentId: 'cnt_tol_01J0000000000000000000002',
    revisionId: 'rev_tol_01J0000000000000000000002_v1',
    slug: 'organizador-atas-demo',
    topicKey: 'trabalho',
    title: 'Organizador de Atas (Demo)',
    summary:
      '[Demo fictício] Ficha ilustrativa para transformar reuniões em listas de tarefas em português com exportação CSV.',
    vendor: 'Orbyze Demo Suite',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/organizador-atas',
    pricingModel: 'freemium',
    supportsPortuguese: true,
    availableInBrazil: true,
    openSource: false,
    localExecution: false,
    hasApi: false,
    tasks: ['reunioes-em-tarefas', 'resumo-de-texto', 'exportacao-planilha'],
    limits: {
      planoGratuito: '10 reuniões por mês (exemplo fictício)',
      exportacao: 'CSV e Markdown',
    },
    pricingDetails: {
      monthlyPlanBrl: 49,
      freeTier: 'Sim',
      note: 'Valores fictícios para demonstração do comparador.',
    },
    lastVerifiedAt: '2026-01-11T00:00:00.000Z',
  },
  {
    manifestKey: 'demo:tool:api-texto-compacta',
    contentId: 'cnt_tol_01J0000000000000000000003',
    revisionId: 'rev_tol_01J0000000000000000000003_v1',
    slug: 'api-texto-compacta-demo',
    topicKey: 'desenvolvimento',
    title: 'API de Texto Compacta (Demo)',
    summary:
      '[Demo fictício] Ficha ilustrativa com preços fictícios por milhão de tokens compatível com a calculadora de consumo.',
    vendor: 'Nuvem Modelo Demo',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/api-texto-compacta',
    pricingModel: 'pago-por-uso',
    supportsPortuguese: true,
    availableInBrazil: true,
    openSource: false,
    localExecution: false,
    hasApi: true,
    tasks: ['classificacao', 'extracao-estruturada', 'rag'],
    limits: {
      contextWindow: '128k tokens (exemplo fictício)',
      structuredOutputs: 'JSON Schema',
    },
    pricingDetails: {
      inputPerMillionBrl: 2,
      outputPerMillionBrl: 8,
      note: 'Exemplo fictício do Raio X: 8M entrada + 2M saída = R$ 32,00/mês.',
    },
    lastVerifiedAt: '2026-01-12T00:00:00.000Z',
  },
  {
    manifestKey: 'demo:tool:assistente-fontes',
    contentId: 'cnt_tol_01J0000000000000000000004',
    revisionId: 'rev_tol_01J0000000000000000000004_v1',
    slug: 'assistente-fontes-demo',
    topicKey: 'estudos',
    title: 'Assistente com Fontes (Demo)',
    summary:
      '[Demo fictício] Ficha ilustrativa focada em leitura de apostilas com citação de parágrafos em português.',
    vendor: 'Pesquisa Demo Labs',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/assistente-fontes',
    pricingModel: 'freemium',
    supportsPortuguese: true,
    availableInBrazil: true,
    openSource: false,
    localExecution: false,
    hasApi: true,
    tasks: ['estudos', 'busca-por-fontes', 'perguntas-com-gabarito'],
    limits: {
      planoGratuito: '20 documentos PDF por caderno (exemplo fictício)',
    },
    pricingDetails: {
      monthlyPlanBrl: 39,
      freeTier: 'Sim',
      note: 'Valores fictícios para demonstração do comparador.',
    },
    lastVerifiedAt: '2026-01-10T00:00:00.000Z',
  },
] as const;

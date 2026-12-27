import crypto from 'node:crypto';
import { ApiDomainError } from '../../../common/api-error.js';
import type {
  AddConceptEdgeCommand,
  AddedConceptEdgeResult,
  ConceptGraphReader,
  ConceptGraphWriter,
  PublishedConceptGraphSnapshot,
} from '../application/concept-graph.port.js';
import {
  computeGraphVersion,
  validateConceptEdgeAddition,
  type ConceptGraphEdgeRecord,
  type ConceptGraphNodeRecord,
} from '../domain/concept-graph.js';

export function createDefaultAtlasFixtures(): {
  nodes: ConceptGraphNodeRecord[];
  edges: ConceptGraphEdgeRecord[];
} {
  const nodes: ConceptGraphNodeRecord[] = [
    {
      id: 'cnt_con_01J0000000000000000000001',
      revisionId: 'rev_con_01J0000000000000000000001_v1',
      slug: 'contexto',
      title: 'Contexto',
      summary:
        'Tudo o que o modelo recebe na entrada (instrução, documentos e histórico) para formular a resposta.',
      topic: 'trabalho',
      status: 'PUBLISHED',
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
      position: { x: 320, y: 200 },
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000002',
        slug: 'trabalho',
        title: 'IA no trabalho',
        published: true,
      },
      relatedArticles: [
        {
          slug: 'como-conferir-uma-ata-com-ia',
          title: 'Como conferir uma ata resumida por IA sem inventar prazos',
          published: true,
        },
      ],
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
      id: 'cnt_con_01J0000000000000000000002',
      revisionId: 'rev_con_01J0000000000000000000002_v1',
      slug: 'token',
      title: 'Token',
      summary:
        'Unidade básica de texto em que o modelo divide palavras e pontuação para ler, calcular limites e cobrar uso.',
      topic: 'desenvolvimento',
      status: 'PUBLISHED',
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
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000003',
        slug: 'desenvolvimento',
        title: 'Desenvolvimento com IA',
        published: true,
      },
      relatedArticles: [],
    },
    {
      id: 'cnt_con_01J0000000000000000000003',
      revisionId: 'rev_con_01J0000000000000000000003_v1',
      slug: 'instrucao',
      title: 'Instrução',
      summary:
        'Pedido explícito com objetivo, formato esperado e restrições que orienta como o modelo usa o contexto.',
      topic: 'estudos',
      status: 'PUBLISHED',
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
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000001',
        slug: 'estudos',
        title: 'IA para estudos',
        published: true,
      },
      relatedArticles: [],
    },
    {
      id: 'cnt_con_01J0000000000000000000004',
      revisionId: 'rev_con_01J0000000000000000000004_v1',
      slug: 'modelo-de-linguagem',
      title: 'Modelo de linguagem',
      summary:
        'Sistema treinado em grandes volumes de texto para prever continuações coerentes a partir de instruções e contexto.',
      topic: 'estudos',
      status: 'PUBLISHED',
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
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000001',
        slug: 'estudos',
        title: 'IA para estudos',
        published: true,
      },
      relatedArticles: [],
    },
    {
      id: 'cnt_con_01J0000000000000000000005',
      revisionId: 'rev_con_01J0000000000000000000005_v1',
      slug: 'embedding',
      title: 'Embedding',
      summary:
        'Representação numérica de um trecho de texto usada para localizar passagens com significado próximo.',
      topic: 'desenvolvimento',
      status: 'PUBLISHED',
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
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000003',
        slug: 'desenvolvimento',
        title: 'Desenvolvimento com IA',
        published: true,
      },
      relatedArticles: [],
    },
    {
      id: 'cnt_con_01J0000000000000000000006',
      revisionId: 'rev_con_01J0000000000000000000006_v1',
      slug: 'rag',
      title: 'Geração aumentada por recuperação (RAG)',
      summary:
        'Técnica que busca trechos relevantes em documentos antes de pedir ao modelo uma resposta com fonte.',
      topic: 'desenvolvimento',
      status: 'PUBLISHED',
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
      position: { x: 600, y: 280 },
      nextGuide: {
        id: 'cnt_gui_01J0000000000000000000003',
        slug: 'desenvolvimento',
        title: 'Desenvolvimento com IA',
        published: true,
      },
      relatedArticles: [
        {
          slug: 'o-que-muda-com-busca-por-fontes',
          title: 'O que muda quando o assistente busca fontes antes de responder',
          published: true,
        },
        {
          slug: 'quando-consultar-um-manual-com-rag',
          title: 'Quando usar um assistente com consulta a manuais técnicos',
          published: true,
        },
      ],
    },
  ];

  const edges: ConceptGraphEdgeRecord[] = [
    {
      id: 'edg_01J0000000000000000000001',
      fromId: 'cnt_con_01J0000000000000000000002', // token
      toId: 'cnt_con_01J0000000000000000000001', // contexto
      kind: 'PREREQUISITE',
      label: 'Pré-requisito: tokens definem o limite do contexto',
    },
    {
      id: 'edg_01J0000000000000000000002',
      fromId: 'cnt_con_01J0000000000000000000004', // modelo-de-linguagem
      toId: 'cnt_con_01J0000000000000000000003', // instrucao
      kind: 'PREREQUISITE',
      label: 'Pré-requisito: o modelo interpreta a instrução recebida',
    },
    {
      id: 'edg_01J0000000000000000000003',
      fromId: 'cnt_con_01J0000000000000000000001', // contexto
      toId: 'cnt_con_01J0000000000000000000006', // rag
      kind: 'PREREQUISITE',
      label: 'Pré-requisito: trechos recuperados entram no contexto',
    },
    {
      id: 'edg_01J0000000000000000000004',
      fromId: 'cnt_con_01J0000000000000000000005', // embedding
      toId: 'cnt_con_01J0000000000000000000006', // rag
      kind: 'PREREQUISITE',
      label: 'Pré-requisito: embeddings localizam trechos relevantes',
    },
    {
      id: 'edg_01J0000000000000000000005',
      fromId: 'cnt_con_01J0000000000000000000001', // contexto (< instrucao)
      toId: 'cnt_con_01J0000000000000000000003', // instrucao
      kind: 'RELATED',
      label: 'Relacionado: a instrução define como usar o contexto',
    },
  ];

  return { nodes, edges };
}

export class InMemoryConceptGraphRepository implements ConceptGraphReader, ConceptGraphWriter {
  private readonly nodes: ConceptGraphNodeRecord[];
  private readonly edges: ConceptGraphEdgeRecord[];
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(initial?: {
    nodes: ConceptGraphNodeRecord[];
    edges: ConceptGraphEdgeRecord[];
  }) {
    const seed = initial ?? createDefaultAtlasFixtures();
    this.nodes = [...seed.nodes];
    this.edges = [...seed.edges];
  }

  async getPublishedGraphSnapshot(): Promise<PublishedConceptGraphSnapshot> {
    return {
      nodes: [...this.nodes],
      edges: [...this.edges],
    };
  }

  async findPublishedBySlug(slug: string): Promise<ConceptGraphNodeRecord | null> {
    return this.nodes.find((n) => n.status === 'PUBLISHED' && n.slug === slug) ?? null;
  }

  addNode(node: ConceptGraphNodeRecord): void {
    this.nodes.push(node);
  }

  addEdgeSerialized(command: AddConceptEdgeCommand): Promise<AddedConceptEdgeResult> {
    const task = this.writeQueue.then(() => this.performAddEdge(command));
    this.writeQueue = task.catch(() => {});
    return task;
  }

  private async performAddEdge(command: AddConceptEdgeCommand): Promise<AddedConceptEdgeResult> {
    const fromNode = this.nodes.find((n) => n.slug === command.fromSlug);
    const toNode = this.nodes.find((n) => n.slug === command.toSlug);

    if (!fromNode || !toNode) {
      throw new ApiDomainError({
        code: 'CONCEPT_NOT_FOUND',
        message: 'Um ou ambos os conceitos informados não existem.',
        statusCode: 404,
      });
    }

    const nodeIds = new Set(this.nodes.map((n) => n.id));
    const slugById = new Map(this.nodes.map((n) => [n.id, n.slug]));

    const validation = validateConceptEdgeAddition({
      existingNodeIds: nodeIds,
      slugById,
      existingEdges: this.edges,
      fromId: fromNode.id,
      toId: toNode.id,
      kind: command.kind,
    });

    if (!validation.ok) {
      throw new ApiDomainError({
        code: validation.code,
        message: validation.message,
        statusCode: validation.statusCode,
        cyclePath: validation.cyclePath,
      });
    }

    const created: ConceptGraphEdgeRecord = {
      id: `edg_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`,
      fromId: validation.normalizedFromId,
      toId: validation.normalizedToId,
      kind: command.kind,
      label: command.label ?? null,
    };
    this.edges.push(created);

    const publishedNodes = this.nodes.filter((n) => n.status === 'PUBLISHED');
    const publishedIds = new Set(publishedNodes.map((n) => n.id));
    const visibleEdges = this.edges.filter(
      (e) => publishedIds.has(e.fromId) && publishedIds.has(e.toId),
    );
    const graphVersion = computeGraphVersion(publishedNodes, visibleEdges);

    return {
      id: created.id,
      fromId: created.fromId,
      toId: created.toId,
      fromSlug: slugById.get(created.fromId) ?? command.fromSlug,
      toSlug: slugById.get(created.toId) ?? command.toSlug,
      kind: created.kind,
      label: created.label,
      graphVersion,
    };
  }
}

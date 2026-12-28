import type { ToolCatalogReader } from '../application/tool-catalog-reader.port.js';
import type { ToolDetailEntity } from '../domain/tool.entity.js';

export const IN_MEMORY_DEMO_TOOLS: readonly ToolDetailEntity[] = [
  {
    id: 'cnt_tol_demo_1',
    slug: 'organizador-atas-demo',
    name: 'Organizador de Atas (Demo)',
    summary:
      '[Demo fictício] Transforma reuniões em listas de tarefas em português com exportação em planilha.',
    topic: 'trabalho',
    vendor: 'Orbyze Demo Suite',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/organizador-atas',
    pricingModel: 'freemium',
    freeTier: 'yes',
    interfacePortuguese: 'yes',
    inputPortuguese: 'yes',
    availableInBrazil: 'yes',
    openSource: 'no',
    localExecution: 'no',
    apiAvailable: 'no',
    exportAvailable: 'yes',
    exportFormats: ['CSV', 'Markdown'],
    tasks: ['atas', 'reunioes-em-tarefas', 'resumo-de-texto'],
    useCases: ['Transformar atas em plano de ação', 'Exportar tarefas para planilha'],
    limits: {
      planoGratuito: '10 reuniões por mês (exemplo fictício)',
      exportacao: 'CSV e Markdown',
    },
    knownLimitations: ['Não possui API pública nesta ficha fictícia.'],
    example: 'Cole a transcrição da reunião e exporte as tarefas em CSV.',
    pricingDetails: { monthlyPlanBrl: 49, freeTier: 'Sim' },
    bodyMarkdown: 'Ficha ilustrativa para comparar extração de tarefas a partir de atas.',
    lastVerifiedAt: '2026-01-11T00:00:00.000Z',
    isFictional: true,
    editorialOriginNote: 'Ficha de demonstração fictícia curada pela equipe editorial da Orbyze.',
  },
  {
    id: 'cnt_tol_demo_2',
    slug: 'api-texto-compacta-demo',
    name: 'API de Texto Compacta (Demo)',
    summary:
      '[Demo fictício] API de modelo compacto com cobrança por milhão de tokens compatível com a calculadora.',
    topic: 'desenvolvimento',
    vendor: 'Nuvem Modelo Demo',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/api-texto-compacta',
    pricingModel: 'pago',
    freeTier: 'no',
    interfacePortuguese: 'no',
    inputPortuguese: 'yes',
    availableInBrazil: 'yes',
    openSource: 'no',
    localExecution: 'no',
    apiAvailable: 'yes',
    exportAvailable: 'yes',
    exportFormats: ['JSON'],
    tasks: ['atas', 'classificacao', 'extracao-estruturada', 'rag'],
    useCases: ['Classificar pedidos de suporte', 'Extrair JSON estruturado via API'],
    limits: { contextWindow: '128k tokens (exemplo fictício)' },
    knownLimitations: ['Exige chave de API e faturamento pago por uso.'],
    example: '10.000 chamadas com 800/200 tokens a R$ 2 e R$ 8/M = R$ 32,00/mês.',
    pricingDetails: { inputPerMillionBrl: 2, outputPerMillionBrl: 8 },
    bodyMarkdown: 'Ficha ilustrativa para simulação de consumo por tokens.',
    lastVerifiedAt: '2026-01-12T00:00:00.000Z',
    isFictional: true,
    editorialOriginNote: 'Ficha de demonstração fictícia curada pela equipe editorial da Orbyze.',
  },
  {
    id: 'cnt_tol_demo_3',
    slug: 'modelo-aberto-local-demo',
    name: 'Modelo Aberto Local (Demo)',
    summary:
      '[Demo fictício] Modelo de pesos abertos para execução local sem envio de dados externos.',
    topic: 'desenvolvimento',
    vendor: 'Projeto Aberto Demo',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/modelo-aberto-local',
    pricingModel: 'gratuito',
    freeTier: 'yes',
    interfacePortuguese: 'unknown',
    inputPortuguese: 'yes',
    availableInBrazil: 'yes',
    openSource: 'yes',
    localExecution: 'yes',
    apiAvailable: 'yes',
    exportAvailable: 'unknown',
    exportFormats: [],
    tasks: ['atas', 'resumo-de-texto', 'estudos', 'desenvolvimento-local'],
    useCases: ['Rodar resumos localmente sem envio de dados para terceiros'],
    limits: { hardwareMinimo: '16 GB RAM (exemplo fictício)' },
    knownLimitations: ['Qualidade depende do hardware local disponível.'],
    example: 'Execute localmente via API compatível em 127.0.0.1.',
    pricingDetails: { inputPerMillionBrl: 0, outputPerMillionBrl: 0 },
    bodyMarkdown: 'Ficha ilustrativa de modelo aberto para uso local.',
    lastVerifiedAt: '2026-01-12T00:00:00.000Z',
    isFictional: true,
    editorialOriginNote: 'Ficha de demonstração fictícia curada pela equipe editorial da Orbyze.',
  },
  {
    id: 'cnt_tol_demo_4',
    slug: 'assistente-sem-gratuidade-informada-demo',
    name: 'Assistente Corporativo (Demo)',
    summary:
      '[Demo fictício] Ferramenta para atas e documentos sem informação pública de plano gratuito.',
    topic: 'estudos',
    vendor: 'Pesquisa Demo Labs',
    websiteUrl: 'https://exemplo.orbyze.invalid/tools/assistente-corporativo',
    pricingModel: 'sob-consulta',
    freeTier: 'unknown',
    interfacePortuguese: 'yes',
    inputPortuguese: 'yes',
    availableInBrazil: 'yes',
    openSource: 'no',
    localExecution: 'no',
    apiAvailable: 'yes',
    exportAvailable: 'no',
    exportFormats: [],
    tasks: ['atas', 'estudos', 'busca-por-fontes'],
    useCases: ['Consultar apostilas e atas com citação de trechos'],
    limits: { planoGratuito: 'Não informado na documentação pública' },
    knownLimitations: ['Plano gratuito não informado; exportação não disponível.'],
    example: 'Envie um documento e peça respostas com citação de página.',
    pricingDetails: { freeTier: 'unknown' },
    bodyMarkdown: 'Ficha ilustrativa com plano gratuito desconhecido.',
    lastVerifiedAt: '2026-01-10T00:00:00.000Z',
    isFictional: true,
    editorialOriginNote: 'Ficha de demonstração fictícia curada pela equipe editorial da Orbyze.',
  },
];

export class InMemoryToolCatalogReader implements ToolCatalogReader {
  private readonly items: ToolDetailEntity[];

  constructor(items: readonly ToolDetailEntity[] = IN_MEMORY_DEMO_TOOLS) {
    this.items = [...items];
  }

  async listAllPublished(): Promise<ToolDetailEntity[]> {
    return [...this.items];
  }

  async findPublishedBySlug(slug: string): Promise<ToolDetailEntity | null> {
    return this.items.find((item) => item.slug === slug) ?? null;
  }

  async findPublishedBySlugs(slugs: readonly string[]): Promise<ToolDetailEntity[]> {
    const set = new Set(slugs);
    return this.items.filter((item) => set.has(item.slug));
  }
}

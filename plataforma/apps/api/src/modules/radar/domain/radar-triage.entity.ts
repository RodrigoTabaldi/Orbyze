import crypto from 'node:crypto';
import type { RadarSource } from './radar-source.entity.js';

export const RADAR_TRIAGE_DECISIONS = [
  'PENDING',
  'READY_FOR_REVIEW',
  'NEEDS_INVESTIGATION',
  'DISCARDED',
  'DUPLICATE',
] as const;
export type RadarTriageDecision = (typeof RADAR_TRIAGE_DECISIONS)[number];

export const RADAR_METADATA_SUFFICIENCY = ['SUFFICIENT', 'METADATA_ONLY', 'INSUFFICIENT'] as const;
export type RadarMetadataSufficiency = (typeof RADAR_METADATA_SUFFICIENCY)[number];

export const RADAR_AI_PREP_STATUSES = [
  'NOT_REQUESTED',
  'GENERATED',
  'FALLBACK_DISABLED',
  'FALLBACK_ERROR',
  'BLOCKED_BY_RIGHTS',
  'INSUFFICIENT_EVIDENCE',
  'INVALID_OUTPUT',
] as const;
export type RadarAiPrepStatus = (typeof RADAR_AI_PREP_STATUSES)[number];

export const RADAR_TRIAGE_AUDIT_ACTIONS = [
  'TRIAGED',
  'CLUSTER_CREATED',
  'ITEM_MOVED_CLUSTER',
  'ITEM_SPLIT_CLUSTER',
  'CLUSTERS_MERGED',
  'DECISION_OVERRIDDEN',
  'AI_DRAFT_GENERATED',
  'AI_DRAFT_REJECTED',
  'CONFIG_UPDATED',
] as const;
export type RadarTriageAuditAction = (typeof RADAR_TRIAGE_AUDIT_ACTIONS)[number];

export interface RadarScoringConfig {
  readonly id: string;
  readonly version: string;
  readonly isActive: boolean;
  readonly relevanceWeight: number;
  readonly impactWeight: number;
  readonly recencyWeight: number;
  readonly reportingQualityWeight: number;
  readonly audienceInterestWeight: number;
  readonly minScoreThreshold: number;
  readonly recencyWindowHours: number;
  readonly clusterWindowHours: number;
  readonly clusterSimilarityThreshold: number;
  readonly createdByUserId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const DEFAULT_RADAR_SCORING_CONFIG: RadarScoringConfig = {
  id: 'default-v1',
  version: 'v1.0.0',
  isActive: true,
  relevanceWeight: 30,
  impactWeight: 25,
  recencyWeight: 20,
  reportingQualityWeight: 15,
  audienceInterestWeight: 10,
  minScoreThreshold: 45,
  recencyWindowHours: 168,
  clusterWindowHours: 72,
  clusterSimilarityThreshold: 0.45,
  createdByUserId: null,
  createdAt: '2026-12-29T00:00:00.000Z',
  updatedAt: '2026-12-29T00:00:00.000Z',
};

export interface RadarScoreComponent {
  readonly rawScore: number;
  readonly weight: number;
  readonly weightedScore: number;
  readonly reason: string;
}

export interface RadarScoreBreakdown {
  readonly rulesVersion: string;
  readonly relevance: RadarScoreComponent;
  readonly impact: RadarScoreComponent;
  readonly recency: RadarScoreComponent;
  readonly reportingQuality: RadarScoreComponent;
  readonly audienceInterest: RadarScoreComponent;
  readonly missingDataFlags: readonly string[];
}

export interface RadarAiClaim {
  readonly statement: string;
  readonly sourceUrl: string;
}

export interface RadarAiDraft {
  readonly title: string;
  readonly summary: string;
  readonly topic: string;
  readonly context: string;
  readonly limitations: string;
  readonly sourceLinks: readonly string[];
  readonly uncertaintyFlags: readonly string[];
  readonly insufficientEvidence: boolean;
  readonly claims: readonly RadarAiClaim[];
}

export interface RadarEventCluster {
  readonly id: string;
  readonly clusterKey: string;
  readonly canonicalTitle: string;
  readonly normalizedTitle: string;
  readonly primaryTopic: string | null;
  readonly leadItemId: string | null;
  readonly itemCount: number;
  readonly distinctSourceCount: number;
  readonly highestScore: number;
  readonly isManuallyAdjusted: boolean;
  readonly firstSeenAt: string;
  readonly lastSeenAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RadarItemTriage {
  readonly id: string;
  readonly collectedItemId: string;
  readonly clusterId: string;
  readonly rulesVersion: string;
  readonly normalizedTitle: string;
  readonly normalizedUrl: string;
  readonly titleTokens: readonly string[];
  readonly classifiedTopic: string;
  readonly metadataSufficiency: RadarMetadataSufficiency;
  readonly missingDataFlags: readonly string[];
  readonly isDuplicate: boolean;
  readonly duplicateOfItemId: string | null;
  readonly decision: RadarTriageDecision;
  readonly decisionReason: string | null;
  readonly totalScore: number;
  readonly relevanceScore: number;
  readonly impactScore: number;
  readonly recencyScore: number;
  readonly reportingQualityScore: number;
  readonly audienceInterestScore: number;
  readonly scoreBreakdownJson: RadarScoreBreakdown;
  readonly scoreRationale: string;
  readonly tieBreakerKey: string;
  readonly aiStatus: RadarAiPrepStatus;
  readonly aiModelVersion: string | null;
  readonly aiPromptVersion: string | null;
  readonly aiEstimatedCostCents: number;
  readonly aiDraftJson: RadarAiDraft | null;
  readonly aiLimitationReason: string | null;
  readonly isManuallyOverridden: boolean;
  readonly triagedAt: string;
  readonly updatedAt: string;
}

export interface RadarTriageAuditEvent {
  readonly id: string;
  readonly triageId: string | null;
  readonly clusterId: string | null;
  readonly actorUserId: string | null;
  readonly action: RadarTriageAuditAction;
  readonly reason: string | null;
  readonly requestId: string | null;
  readonly beforeJson: Record<string, unknown>;
  readonly afterJson: Record<string, unknown>;
  readonly createdAt: string;
}

const STOPWORDS = new Set([
  'a',
  'ao',
  'aos',
  'as',
  'com',
  'como',
  'da',
  'das',
  'de',
  'do',
  'dos',
  'e',
  'em',
  'na',
  'nas',
  'no',
  'nos',
  'o',
  'os',
  'ou',
  'para',
  'por',
  'que',
  'se',
  'sem',
  'sobre',
  'um',
  'uma',
  'uns',
  'umas',
  'the',
  'an',
  'and',
  'or',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'by',
  'from',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'it',
  'its',
  'this',
  'that',
  'new',
  'how',
  'why',
]);

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'source',
]);

export function normalizeTriageTitle(rawTitle: string): {
  readonly normalizedTitle: string;
  readonly tokens: string[];
} {
  // Remove sufixos comuns de veículos (" - OpenAI", " | TechCrunch") no fim do título.
  const withoutSuffix = rawTitle.replace(/\s+(?:[-|–—])\s+[^-|–—]{2,40}$/u, '').trim();
  const normalizedTitle = withoutSuffix
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of normalizedTitle.split(' ')) {
    if (part.length >= 3 && !STOPWORDS.has(part) && !seen.has(part)) {
      seen.add(part);
      tokens.push(part);
    }
  }

  return { normalizedTitle, tokens };
}

export function normalizeTriageUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase();
    parsed.hash = '';
    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    parsed.searchParams.sort();
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function computeTitleTokenSimilarity(
  tokensA: readonly string[],
  tokensB: readonly string[],
): number {
  if (tokensA.length === 0 || tokensB.length === 0) {
    return 0;
  }
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection += 1;
    }
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(4));
}

export function buildClusterKey(normalizedTitle: string, topic: string): string {
  return crypto
    .createHash('sha256')
    .update(`${topic}::${normalizedTitle}`)
    .digest('hex')
    .slice(0, 24);
}

export function assessMetadataSufficiency(input: {
  readonly title: string;
  readonly publishedAtSource: string | null;
  readonly rawMetadataJson: Record<string, unknown>;
}): {
  readonly sufficiency: RadarMetadataSufficiency;
  readonly missingDataFlags: string[];
  readonly excerptText: string;
} {
  const candidates = [
    input.rawMetadataJson.summary,
    input.rawMetadataJson.description,
    input.rawMetadataJson.excerpt,
    input.rawMetadataJson.contentSnippet,
  ];
  const rawExcerpt = candidates.find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0,
  );
  const excerptText = rawExcerpt ? rawExcerpt.replace(/\s+/g, ' ').trim() : '';

  const missingDataFlags: string[] = [];
  if (!input.publishedAtSource) {
    missingDataFlags.push('MISSING_PUBLISHED_AT');
  }
  if (excerptText.length < 30) {
    missingDataFlags.push('MISSING_EXCERPT');
  }
  const author = input.rawMetadataJson.author;
  if (typeof author !== 'string' || author.trim().length === 0) {
    missingDataFlags.push('MISSING_AUTHOR');
  }

  let sufficiency: RadarMetadataSufficiency;
  if (excerptText.length >= 80 && input.publishedAtSource) {
    sufficiency = 'SUFFICIENT';
  } else if (excerptText.length >= 30) {
    sufficiency = 'METADATA_ONLY';
  } else {
    sufficiency = 'INSUFFICIENT';
    missingDataFlags.push('INSUFFICIENT_METADATA');
  }

  return {
    sufficiency,
    missingDataFlags,
    excerptText,
  };
}

const TOPIC_KEYWORDS: ReadonlyArray<{
  readonly topic: string;
  readonly keywords: readonly string[];
}> = [
  {
    topic: 'modelos',
    keywords: [
      'llm',
      'modelo',
      'model',
      'gpt',
      'claude',
      'gemini',
      'llama',
      'mistral',
      'weights',
      'benchmark',
      'reasoning',
    ],
  },
  {
    topic: 'agentes',
    keywords: [
      'agent',
      'agente',
      'agentes',
      'mcp',
      'workflow',
      'autonomo',
      'tool use',
      'multiagent',
    ],
  },
  {
    topic: 'codigo',
    keywords: [
      'code',
      'coding',
      'codigo',
      'ide',
      'copilot',
      'sdk',
      'compiler',
      'developer',
      'github',
    ],
  },
  {
    topic: 'imagem-video',
    keywords: [
      'image',
      'imagem',
      'video',
      'audio',
      'voice',
      'voz',
      'diffusion',
      'sora',
      'multimodal',
    ],
  },
  {
    topic: 'regulacao',
    keywords: [
      'regulation',
      'regulacao',
      'lei',
      'law',
      'policy',
      'politica',
      'copyright',
      'lgpd',
      'eu ai act',
      'seguranca',
      'safety',
    ],
  },
  {
    topic: 'pesquisa',
    keywords: [
      'paper',
      'arxiv',
      'research',
      'pesquisa',
      'estudo',
      'cientifico',
      'dataset',
      'alignment',
    ],
  },
  {
    topic: 'mercado-brasil',
    keywords: ['brasil', 'brazil', 'latam', 'portugues', 'pbia', 'startup', 'investimento'],
  },
];

export function classifyTopicDeterministically(input: {
  readonly normalizedTitle: string;
  readonly excerptText: string;
  readonly sourceTopics: readonly string[];
}): string {
  const haystack = `${input.normalizedTitle} ${input.excerptText.toLowerCase()}`;
  let bestTopic: string | null = null;
  let bestHits = 0;

  for (const entry of TOPIC_KEYWORDS) {
    let hits = 0;
    for (const kw of entry.keywords) {
      if (haystack.includes(kw)) {
        hits += 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestTopic = entry.topic;
    }
  }

  if (bestTopic) {
    return bestTopic;
  }
  const firstSourceTopic = input.sourceTopics.find((t) => t.trim().length > 0);
  return firstSourceTopic ? firstSourceTopic.trim().toLowerCase() : 'ia-geral';
}

export function validateScoringConfigWeights(config: {
  readonly relevanceWeight: number;
  readonly impactWeight: number;
  readonly recencyWeight: number;
  readonly reportingQualityWeight: number;
  readonly audienceInterestWeight: number;
  readonly minScoreThreshold: number;
  readonly recencyWindowHours: number;
  readonly clusterWindowHours: number;
  readonly clusterSimilarityThreshold: number;
}): { readonly valid: true } | { readonly valid: false; readonly message: string } {
  const weights = [
    config.relevanceWeight,
    config.impactWeight,
    config.recencyWeight,
    config.reportingQualityWeight,
    config.audienceInterestWeight,
  ];
  if (weights.some((w) => !Number.isInteger(w) || w < 0 || w > 100)) {
    return { valid: false, message: 'Cada peso de pontuação deve ser um inteiro entre 0 e 100.' };
  }
  const total = weights.reduce((acc, w) => acc + w, 0);
  if (total !== 100) {
    return {
      valid: false,
      message: `A soma dos pesos deve ser exatamente 100% (atual: ${total}%).`,
    };
  }
  if (config.minScoreThreshold < 0 || config.minScoreThreshold > 100) {
    return { valid: false, message: 'O corte mínimo deve estar entre 0 e 100.' };
  }
  if (config.recencyWindowHours < 1 || config.recencyWindowHours > 24 * 60) {
    return { valid: false, message: 'A janela de atualidade deve estar entre 1 e 1440 horas.' };
  }
  if (config.clusterWindowHours < 1 || config.clusterWindowHours > 24 * 30) {
    return { valid: false, message: 'A janela de agrupamento deve estar entre 1 e 720 horas.' };
  }
  if (config.clusterSimilarityThreshold <= 0 || config.clusterSimilarityThreshold > 1) {
    return { valid: false, message: 'O limiar de similaridade deve estar entre 0 e 1.' };
  }
  return { valid: true };
}

const AI_CORE_PATTERNS: readonly RegExp[] = [
  /\bia\b/,
  /\bai\b/,
  /\binteligencia artificial\b/,
  /\bartificial intelligence\b/,
  /\bllms?\b/,
  /\blarge language models?\b/,
  /\bmodelos? de linguagem\b/,
  /\bgpt(?:-[a-z0-9.]+)?\b/,
  /\bchatgpt\b/,
  /\bclaude\b/,
  /\banthropic\b/,
  /\bgemini\b/,
  /\bdeepseek\b/,
  /\bllama\b/,
  /\bmistral\b/,
  /\bqwen\b/,
  /\bgrok\b/,
  /\bsora\b/,
  /\bopenai\b/,
  /\bdeepmind\b/,
  /\bhugging\s?face\b/,
  /\bmachine learning\b/,
  /\baprendizado de maquina\b/,
  /\bdeep learning\b/,
  /\bneural networks?\b/,
  /\bredes? neurais?\b/,
  /\bneural\b/,
  /\btransformers?\b/,
  /\bgenerative ai\b/,
  /\bia generativa\b/,
  /\bgenerativ[ao]\b/,
  /\bai agents?\b/,
  /\bagentes? (?:de ia|autonomos?)\b/,
  /\bmcp\b/,
  /\bmodel context protocol\b/,
  /\brag\b/,
  /\bembeddings?\b/,
  /\bfine[- ]tuning\b/,
  /\bopen[- ]weights\b/,
  /\bpesos abertos\b/,
  /\bai alignment\b/,
  /\bai safety\b/,
  /\bseguranca em ia\b/,
  /\bcomputer vision\b/,
  /\bvisao computacional\b/,
  /\bdiffusion\b/,
  /\bmultimodal\b/,
  /\binferenc(?:e|ia)\b/,
  /\bprompts?\b/,
  /\bcopilot\b/,
  /\bbenchmarks?\b/,
  /\barxiv\b/,
];

const TECH_CORE_PATTERNS: readonly RegExp[] = [
  /\btecnologia\b/,
  /\btechnology\b/,
  /\btech\b/,
  /\bsoftware\b/,
  /\bhardware\b/,
  /\bcomputacao\b/,
  /\bcomputing\b/,
  /\bcomputador(?:es)?\b/,
  /\bcloud\b/,
  /\bnuvem\b/,
  /\bciberseguranca\b/,
  /\bcybersecurity\b/,
  /\bvulnerabilidade\b/,
  /\bvulnerability\b/,
  /\bmalware\b/,
  /\bransomware\b/,
  /\bapis?\b/,
  /\bsdks?\b/,
  /\bopen[- ]source\b/,
  /\bcodigo aberto\b/,
  /\bprogramacao\b/,
  /\bprogramming\b/,
  /\bdesenvolvedor(?:es)?\b/,
  /\bdevelopers?\b/,
  /\bgithub\b/,
  /\blinux\b/,
  /\bkubernetes\b/,
  /\bdocker\b/,
  /\bpython\b/,
  /\brust\b/,
  /\btypescript\b/,
  /\bjavascript\b/,
  /\bsemicondutor(?:es)?\b/,
  /\bsemiconductors?\b/,
  /\bchips?\b/,
  /\bgpus?\b/,
  /\btpus?\b/,
  /\bnpus?\b/,
  /\bnvidia\b/,
  /\bamd\b/,
  /\bintel\b/,
  /\bdata ?centers?\b/,
  /\brobotica\b/,
  /\brobotics?\b/,
  /\brobos?\b/,
  /\brobots?\b/,
  /\bautomacao\b/,
  /\bautomation\b/,
  /\balgoritmos?\b/,
  /\balgorithms?\b/,
  /\bbig data\b/,
  /\bbanco de dados\b/,
  /\bdatabases?\b/,
  /\bbrowsers?\b/,
  /\bnavegador(?:es)?\b/,
  /\bsmartphones?\b/,
  /\bquantum\b/,
  /\bquantica\b/,
  /\bstartups?\b/,
  /\bsaas\b/,
  /\bcriptografia\b/,
  /\bencryption\b/,
];

function normalizeForKeywordMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function assessTechAndAiRelevance(
  normalizedTitle: string,
  excerptText: string,
): {
  readonly isTechOrAiRelevant: boolean;
  readonly aiHits: number;
  readonly techHits: number;
} {
  const haystack =
    `${normalizeForKeywordMatch(normalizedTitle)} ${normalizeForKeywordMatch(excerptText)}`.trim();
  if (!haystack) {
    return { isTechOrAiRelevant: false, aiHits: 0, techHits: 0 };
  }

  let aiHits = 0;
  for (const pattern of AI_CORE_PATTERNS) {
    if (pattern.test(haystack)) {
      aiHits += 1;
    }
  }

  let techHits = 0;
  for (const pattern of TECH_CORE_PATTERNS) {
    if (pattern.test(haystack)) {
      techHits += 1;
    }
  }

  return {
    isTechOrAiRelevant: aiHits > 0 || techHits > 0,
    aiHits,
    techHits,
  };
}

const IMPACT_TERMS = [
  'lancamento',
  'launch',
  'release',
  'open source',
  'open weights',
  'regulacao',
  'regulation',
  'lei',
  'security',
  'vulnerabilidade',
  'benchmark',
  'breakthrough',
  'parceria',
  'acquisition',
  'api',
  'preco',
  'pricing',
  'disponivel',
  'available',
];

export function evaluateExplainableScore(input: {
  readonly normalizedTitle: string;
  readonly excerptText: string;
  readonly canonicalUrl: string;
  readonly publishedAtSource: string | null;
  readonly firstCollectedAt: string;
  readonly source: Pick<
    RadarSource,
    'sourceType' | 'independence' | 'category' | 'language' | 'topics'
  >;
  readonly sufficiency: RadarMetadataSufficiency;
  readonly missingDataFlags: readonly string[];
  readonly distinctSourceCountInCluster: number;
  readonly config: RadarScoringConfig;
  readonly now: Date;
}): {
  readonly totalScore: number;
  readonly relevanceScore: number;
  readonly impactScore: number;
  readonly recencyScore: number;
  readonly reportingQualityScore: number;
  readonly audienceInterestScore: number;
  readonly breakdown: RadarScoreBreakdown;
  readonly rationale: string;
  readonly tieBreakerKey: string;
  readonly isTechOrAiRelevant: boolean;
} {
  const haystack = `${input.normalizedTitle} ${input.excerptText.toLowerCase()}`;

  // 1. Relevância para IA e Tecnologia (0..100) — exige sinal real no título/resumo
  const { isTechOrAiRelevant, aiHits, techHits } = assessTechAndAiRelevance(
    input.normalizedTitle,
    input.excerptText,
  );
  const topicBoost = input.source.topics.length > 0 ? 10 : 0;
  let relevanceRaw = 0;
  if (aiHits > 0) {
    relevanceRaw = Math.min(100, 45 + aiHits * 15 + topicBoost);
  } else if (techHits > 0) {
    relevanceRaw = Math.min(80, 25 + techHits * 12 + topicBoost);
  }

  // 2. Impacto (0..100)
  let impactHits = 0;
  for (const term of IMPACT_TERMS) {
    if (haystack.includes(term)) {
      impactHits += 1;
    }
  }
  const corroborationBoost = Math.min(30, Math.max(0, input.distinctSourceCountInCluster - 1) * 15);
  const impactRaw = Math.min(100, 25 + impactHits * 15 + corroborationBoost);

  // 3. Atualidade (0..100) — conservador quando data ausente
  let recencyRaw = 25;
  let recencyReason = 'Data na fonte ausente; pontuação conservadora aplicada.';
  const referenceDate = input.publishedAtSource ? new Date(input.publishedAtSource) : null;
  if (referenceDate && !Number.isNaN(referenceDate.getTime())) {
    const ageHours = Math.max(0, (input.now.getTime() - referenceDate.getTime()) / 3_600_000);
    if (ageHours <= input.config.recencyWindowHours) {
      recencyRaw = Math.round(100 - (ageHours / input.config.recencyWindowHours) * 70);
      recencyReason = `Publicado há ${Math.round(ageHours)}h dentro da janela de ${input.config.recencyWindowHours}h.`;
    } else {
      recencyRaw = 10;
      recencyReason = `Publicado há ${Math.round(ageHours)}h, fora da janela de ${input.config.recencyWindowHours}h.`;
    }
  }

  // 4. Qualidade da apuração (0..100) — conservador com metadados insuficientes ou anúncio primário sem corroboração
  let qualityBase = 55;
  if (
    input.source.sourceType === 'INDEPENDENT_REPORTING' ||
    input.source.sourceType === 'SCIENTIFIC_PUBLICATION'
  ) {
    qualityBase = 80;
  } else if (input.source.sourceType === 'PUBLIC_INSTITUTION') {
    qualityBase = 75;
  } else if (input.source.sourceType === 'PRIMARY_ANNOUNCEMENT') {
    qualityBase = input.distinctSourceCountInCluster > 1 ? 75 : 55;
  }
  const sufficiencyPenalty =
    input.sufficiency === 'INSUFFICIENT' ? 30 : input.sufficiency === 'METADATA_ONLY' ? 10 : 0;
  const qualityRaw = Math.max(10, Math.min(100, qualityBase - sufficiencyPenalty));
  const qualityReason =
    `Fonte ${input.source.sourceType} (${input.source.independence}); suficiência ${input.sufficiency}` +
    (input.distinctSourceCountInCluster > 1
      ? `, corroborada por ${input.distinctSourceCountInCluster} fontes.`
      : '.');

  // 5. Interesse do público e contexto brasileiro (0..100)
  const isPortuguese = input.source.language.toLowerCase().startsWith('pt');
  const isBrazilian = input.source.category === 'BRAZILIAN_COVERAGE';
  const audienceRaw = Math.min(
    100,
    45 +
      (isPortuguese ? 25 : 0) +
      (isBrazilian ? 20 : 0) +
      (input.sufficiency === 'SUFFICIENT' ? 10 : 0),
  );

  const weighted = (raw: number, weight: number) => Number(((raw * weight) / 100).toFixed(2));
  const relevanceWeighted = weighted(relevanceRaw, input.config.relevanceWeight);
  const impactWeighted = weighted(impactRaw, input.config.impactWeight);
  const recencyWeighted = weighted(recencyRaw, input.config.recencyWeight);
  const qualityWeighted = weighted(qualityRaw, input.config.reportingQualityWeight);
  const audienceWeighted = weighted(audienceRaw, input.config.audienceInterestWeight);

  const totalScore = Number(
    (
      relevanceWeighted +
      impactWeighted +
      recencyWeighted +
      qualityWeighted +
      audienceWeighted
    ).toFixed(2),
  );

  const breakdown: RadarScoreBreakdown = {
    rulesVersion: input.config.version,
    relevance: {
      rawScore: relevanceRaw,
      weight: input.config.relevanceWeight,
      weightedScore: relevanceWeighted,
      reason: isTechOrAiRelevant
        ? `${aiHits} sinal(is) de IA e ${techHits} sinal(is) de tecnologia identificados; tópicos da fonte: ${input.source.topics.length}.`
        : 'Nenhum sinal de tecnologia ou inteligência artificial identificado no título ou resumo.',
    },
    impact: {
      rawScore: impactRaw,
      weight: input.config.impactWeight,
      weightedScore: impactWeighted,
      reason: `${impactHits} sinal(is) de impacto; ${input.distinctSourceCountInCluster} fonte(s) no agrupamento.`,
    },
    recency: {
      rawScore: recencyRaw,
      weight: input.config.recencyWeight,
      weightedScore: recencyWeighted,
      reason: recencyReason,
    },
    reportingQuality: {
      rawScore: qualityRaw,
      weight: input.config.reportingQualityWeight,
      weightedScore: qualityWeighted,
      reason: qualityReason,
    },
    audienceInterest: {
      rawScore: audienceRaw,
      weight: input.config.audienceInterestWeight,
      weightedScore: audienceWeighted,
      reason: `Idioma ${input.source.language}; categoria ${input.source.category}.`,
    },
    missingDataFlags: input.missingDataFlags,
  };

  const epochSec = Math.floor(
    new Date(input.publishedAtSource ?? input.firstCollectedAt).getTime() / 1000,
  );
  const invScore = String(Math.max(0, 10000 - Math.round(totalScore * 100))).padStart(5, '0');
  const invEpoch = String(Math.max(0, 999999999999 - Math.max(0, epochSec))).padStart(12, '0');
  const invQuality = String(Math.max(0, 10000 - Math.round(qualityRaw * 100))).padStart(5, '0');
  const tieBreakerKey = `${invScore}:${invEpoch}:${invQuality}:${input.canonicalUrl}`;

  const rationale = [
    `Pontuação ${totalScore}/100 (regras ${input.config.version}).`,
    `Relevância=${relevanceRaw}, Impacto=${impactRaw}, Atualidade=${recencyRaw}, Apuração=${qualityRaw}, Público=${audienceRaw}.`,
    input.missingDataFlags.length > 0
      ? `Dados ausentes: ${input.missingDataFlags.join(', ')}.`
      : 'Metadados essenciais presentes.',
  ].join(' ');

  return {
    totalScore,
    relevanceScore: relevanceRaw,
    impactScore: impactRaw,
    recencyScore: recencyRaw,
    reportingQualityScore: qualityRaw,
    audienceInterestScore: audienceRaw,
    breakdown,
    rationale,
    tieBreakerKey,
    isTechOrAiRelevant,
  };
}

export function validateAiDraftOutput(
  draft: unknown,
  allowedSourceUrls: readonly string[],
):
  | { readonly valid: true; readonly draft: RadarAiDraft }
  | { readonly valid: false; readonly reason: string } {
  if (!draft || typeof draft !== 'object') {
    return { valid: false, reason: 'Rascunho de IA ausente ou inválido.' };
  }
  const obj = draft as Record<string, unknown>;
  const allowedNormalized = new Set(allowedSourceUrls.map((u) => normalizeTriageUrl(u)));

  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
  const topic = typeof obj.topic === 'string' ? obj.topic.trim() : '';
  const context = typeof obj.context === 'string' ? obj.context.trim() : '';
  const limitations = typeof obj.limitations === 'string' ? obj.limitations.trim() : '';
  const insufficientEvidence = obj.insufficientEvidence === true;

  if (title.length < 5 || title.length > 240) {
    return { valid: false, reason: 'Título do rascunho fora dos limites (5..240).' };
  }
  if (summary.length < 10 || summary.length > 800) {
    return { valid: false, reason: 'Síntese do rascunho fora dos limites (10..800).' };
  }
  if (topic.length < 2 || topic.length > 80) {
    return { valid: false, reason: 'Tema do rascunho inválido.' };
  }
  if (context.length < 10 || context.length > 2000) {
    return { valid: false, reason: 'Contexto do rascunho fora dos limites (10..2000).' };
  }
  if (limitations.length < 5 || limitations.length > 1000) {
    return { valid: false, reason: 'Limitações do rascunho fora dos limites (5..1000).' };
  }

  const rawLinks = Array.isArray(obj.sourceLinks) ? obj.sourceLinks : [];
  const sourceLinks: string[] = [];
  for (const link of rawLinks) {
    if (typeof link !== 'string') {
      return { valid: false, reason: 'Link de fonte não é string.' };
    }
    const normalized = normalizeTriageUrl(link);
    if (!/^https?:\/\//i.test(normalized) || !allowedNormalized.has(normalized)) {
      return { valid: false, reason: `Link de fonte não autorizado ou inventado: ${link}` };
    }
    sourceLinks.push(link.trim());
  }
  if (sourceLinks.length === 0) {
    return { valid: false, reason: 'Rascunho deve conter ao menos um link de fonte verificado.' };
  }

  const uncertaintyFlags = Array.isArray(obj.uncertaintyFlags)
    ? obj.uncertaintyFlags
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .slice(0, 10)
    : [];

  const rawClaims = Array.isArray(obj.claims) ? obj.claims : [];
  const claims: RadarAiClaim[] = [];
  for (const claim of rawClaims) {
    if (!claim || typeof claim !== 'object') {
      return { valid: false, reason: 'Afirmação em formato inválido.' };
    }
    const c = claim as Record<string, unknown>;
    const statement = typeof c.statement === 'string' ? c.statement.trim() : '';
    const sourceUrl = typeof c.sourceUrl === 'string' ? c.sourceUrl.trim() : '';
    const normalizedClaimUrl = normalizeTriageUrl(sourceUrl);
    if (statement.length < 5 || statement.length > 500) {
      return { valid: false, reason: 'Afirmação fora dos limites (5..500).' };
    }
    if (!/^https?:\/\//i.test(normalizedClaimUrl) || !allowedNormalized.has(normalizedClaimUrl)) {
      return { valid: false, reason: `Afirmação associada a URL não autorizada: ${sourceUrl}` };
    }
    claims.push({ statement, sourceUrl });
  }

  if (!insufficientEvidence && claims.length === 0) {
    return { valid: false, reason: 'Rascunho factual sem afirmações associadas a fontes.' };
  }

  return {
    valid: true,
    draft: {
      title,
      summary,
      topic,
      context,
      limitations,
      sourceLinks,
      uncertaintyFlags,
      insufficientEvidence,
      claims,
    },
  };
}

import crypto from 'node:crypto';

export const TUTOR_MAX_QUESTION_CHARS = 500;
export const TUTOR_MAX_CHUNK_TOKENS = 350;
export const TUTOR_CHUNK_OVERLAP_TOKENS = 40;
export const TUTOR_MAX_CONTEXT_CHUNKS = 3;

export interface LessonChunkCandidate {
  readonly chunkId: string;
  readonly contentId: string;
  readonly revisionId: string;
  readonly lessonId: string;
  readonly position: number;
  readonly anchor: string;
  readonly url: string;
  readonly text: string;
  readonly checksum: string;
}

export interface TutorSourceLink {
  readonly lessonId: string;
  readonly revision: string;
  readonly anchor: string;
  readonly url: string;
  readonly excerpt: string;
}

export interface TutorHintResult {
  readonly mode: 'local' | 'grounded';
  readonly reason: string | null;
  readonly hint: string;
  readonly sources: readonly TutorSourceLink[];
  readonly level: 1 | 2;
  readonly latencyMs: number;
}

export interface TutorTelemetrySnapshot {
  readonly totalRequests: number;
  readonly localCount: number;
  readonly groundedCount: number;
  readonly insufficientEvidenceCount: number;
  readonly budgetRejectedCount: number;
  readonly citationValidationFailedCount: number;
  readonly providerErrorCount: number;
  readonly avgLatencyMs: number;
  readonly totalEstimatedCostCents: number;
  readonly providerEnabled: boolean;
  readonly dailyBudgetCents: number;
  readonly remainingBudgetCents: number;
}

export interface TutorContextExercise {
  readonly id: string;
  readonly slug: string;
  readonly key: string | null;
  readonly title: string;
  readonly promptMarkdown: string;
  readonly sourceExcerpt: string | null;
  readonly hintText: string | null;
}

export interface TutorPublishedContext {
  readonly guideContentId: string;
  readonly guideSlug: string;
  readonly revisionId: string;
  readonly lessonId: string;
  readonly lessonPosition: number;
  readonly lessonTitle: string;
  readonly lessonBodyMarkdown: string;
  readonly lessonUrl: string;
  readonly exercise: TutorContextExercise | null;
  readonly chunks: readonly LessonChunkCandidate[];
}

export function slugifyAnchor(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'secao';
}

export function computeChunkChecksum(input: {
  revisionId: string;
  lessonId: string;
  anchor: string;
  text: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(`${input.revisionId}\n${input.lessonId}\n${input.anchor}\n${input.text}`)
    .digest('hex');
}

function tokenizeWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

/**
 * Divide o conteúdo de uma aula por títulos e parágrafos, preservando âncoras e frases,
 * respeitando limite máximo de 350 tokens e sobreposição de até 40 tokens.
 */
export function chunkLessonMarkdown(params: {
  contentId: string;
  revisionId: string;
  lessonId: string;
  baseUrl: string;
  title: string;
  bodyMarkdown: string;
  maxTokens?: number;
  overlapTokens?: number;
}): LessonChunkCandidate[] {
  const maxTokens = params.maxTokens ?? TUTOR_MAX_CHUNK_TOKENS;
  const overlapTokens = Math.min(params.overlapTokens ?? TUTOR_CHUNK_OVERLAP_TOKENS, maxTokens - 1);

  const lines = params.bodyMarkdown.split(/\r?\n/);
  const sections: Array<{ anchor: string; paragraphs: string[] }> = [];
  let currentAnchor = slugifyAnchor(params.title);
  let currentParagraphs: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch && headingMatch[1]) {
      if (currentParagraphs.length > 0) {
        sections.push({ anchor: currentAnchor, paragraphs: currentParagraphs });
        currentParagraphs = [];
      }
      currentAnchor = slugifyAnchor(headingMatch[1]);
    } else {
      currentParagraphs.push(line);
    }
  }
  if (currentParagraphs.length > 0) {
    sections.push({ anchor: currentAnchor, paragraphs: currentParagraphs });
  }

  if (sections.length === 0) {
    const fallbackText = params.title.trim();
    return [
      {
        chunkId: `chk_${params.lessonId}_0`,
        contentId: params.contentId,
        revisionId: params.revisionId,
        lessonId: params.lessonId,
        position: 0,
        anchor: currentAnchor,
        url: `${params.baseUrl}#${currentAnchor}`,
        text: fallbackText,
        checksum: computeChunkChecksum({
          revisionId: params.revisionId,
          lessonId: params.lessonId,
          anchor: currentAnchor,
          text: fallbackText,
        }),
      },
    ];
  }

  const candidates: LessonChunkCandidate[] = [];
  let position = 0;

  for (const section of sections) {
    const fullText = section.paragraphs.join('\n');
    const words = tokenizeWords(fullText);
    if (words.length <= maxTokens) {
      candidates.push({
        chunkId: `chk_${params.lessonId}_${position}`,
        contentId: params.contentId,
        revisionId: params.revisionId,
        lessonId: params.lessonId,
        position,
        anchor: section.anchor,
        url: `${params.baseUrl}#${section.anchor}`,
        text: fullText,
        checksum: computeChunkChecksum({
          revisionId: params.revisionId,
          lessonId: params.lessonId,
          anchor: section.anchor,
          text: fullText,
        }),
      });
      position += 1;
      continue;
    }

    let start = 0;
    while (start < words.length) {
      const slice = words.slice(start, start + maxTokens).join(' ');
      candidates.push({
        chunkId: `chk_${params.lessonId}_${position}`,
        contentId: params.contentId,
        revisionId: params.revisionId,
        lessonId: params.lessonId,
        position,
        anchor: section.anchor,
        url: `${params.baseUrl}#${section.anchor}`,
        text: slice,
        checksum: computeChunkChecksum({
          revisionId: params.revisionId,
          lessonId: params.lessonId,
          anchor: section.anchor,
          text: slice,
        }),
      });
      position += 1;
      if (start + maxTokens >= words.length) {
        break;
      }
      start = Math.max(start + 1, start + maxTokens - overlapTokens);
    }
  }

  return candidates;
}

const STOPWORDS_PT = new Set([
  'a',
  'as',
  'o',
  'os',
  'um',
  'uma',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'para',
  'por',
  'com',
  'sem',
  'que',
  'qual',
  'quais',
  'quem',
  'onde',
  'como',
  'quando',
  'se',
  'ha',
  'existe',
  'tem',
  'esta',
  'esse',
  'essa',
  'este',
  'esta',
  'sobre',
  'entre',
  'ate',
  'ao',
  'aos',
  'e',
  'ou',
]);

function normalizeSearchTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOPWORDS_PT.has(token));
}

export function selectTopContextChunks(params: {
  chunks: readonly LessonChunkCandidate[];
  queryText: string;
  limit?: number;
}): LessonChunkCandidate[] {
  const limit = params.limit ?? TUTOR_MAX_CONTEXT_CHUNKS;
  const queryTokens = new Set(normalizeSearchTokens(params.queryText));

  if (queryTokens.size === 0) {
    return params.chunks.slice(0, limit);
  }

  const scored = params.chunks.map((chunk) => {
    const chunkTokens = normalizeSearchTokens(chunk.text);
    let score = 0;
    for (const token of chunkTokens) {
      if (queryTokens.has(token)) {
        score += 1;
      }
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score || a.chunk.position - b.chunk.position);
  return scored.slice(0, limit).map((item) => item.chunk);
}

const LEVEL_2_EVIDENCE_QUESTIONS: Record<string, string> = {
  'trabalho:1': 'Quem aparece na frase que menciona sexta-feira?',
  'trabalho-prazo-inventado-ata': 'Quem aparece na frase que menciona sexta-feira?',
  'trabalho:2': 'Qual nome de participante aparece ligado à ação de enviar a minuta?',
  'trabalho-quem-envia-minuta':
    'Qual nome de participante aparece ligado à ação de enviar a minuta?',
  'estudos:1': 'Qual número de horário aparece imediatamente após o verbo "abre"?',
  'estudos-abertura-biblioteca':
    'Qual número de horário aparece imediatamente após o verbo "abre"?',
  'estudos:2': 'O aviso sobre o plantão de julho menciona algum horário ou período do dia?',
  'estudos-plantao-sem-horario':
    'O aviso sobre o plantão de julho menciona algum horário ou período do dia?',
  'desenvolvimento:1': 'Qual aba ou seção do painel aparece literalmente na frase sobre histórico?',
  'desenvolvimento-onde-buscar-historico':
    'Qual aba ou seção do painel aparece literalmente na frase sobre histórico?',
  'desenvolvimento:2': 'O trecho do manual cita algum formato além de CSV?',
  'desenvolvimento-relatorios-pdf-ausente': 'O trecho do manual cita algum formato além de CSV?',
};

export function selectLocalTutorHint(params: {
  context: TutorPublishedContext;
  level: 1 | 2;
  question: string;
}): Omit<TutorHintResult, 'latencyMs'> {
  const { context, level, question } = params;
  const trimmedQuestion = question.trim();
  const topChunks = selectTopContextChunks({
    chunks: context.chunks,
    queryText: `${trimmedQuestion} ${context.exercise?.promptMarkdown ?? ''}`,
    limit: TUTOR_MAX_CONTEXT_CHUNKS,
  });

  if (topChunks.length === 0) {
    return {
      mode: 'local',
      reason: 'insufficient_evidence',
      hint: 'Não encontrei evidência publicada nesta aula para responder com segurança.',
      sources: [],
      level,
    };
  }

  // Se a pessoa fez uma pergunta específica, verifica se há evidência mínima nos trechos + fonte do exercício
  if (trimmedQuestion.length > 0) {
    const questionTokens = normalizeSearchTokens(trimmedQuestion);
    const searchableCorpus = [
      ...topChunks.map((c) => c.text),
      context.exercise?.sourceExcerpt ?? '',
      context.exercise?.promptMarkdown ?? '',
    ].join(' ');
    const corpusTokens = new Set(normalizeSearchTokens(searchableCorpus));
    const hasOverlap = questionTokens.some((token) => corpusTokens.has(token));

    if (questionTokens.length > 0 && !hasOverlap) {
      return {
        mode: 'local',
        reason: 'insufficient_evidence',
        hint: 'Não encontrei evidência suficiente no material publicado desta aula para responder a essa pergunta.',
        sources: [],
        level,
      };
    }
  }

  const primaryChunk = topChunks[0]!;
  const excerpt =
    context.exercise?.sourceExcerpt?.trim() ||
    primaryChunk.text.slice(0, 220) + (primaryChunk.text.length > 220 ? '...' : '');

  const sources: TutorSourceLink[] = topChunks.slice(0, 1).map((chunk) => ({
    lessonId: chunk.lessonId,
    revision: chunk.revisionId,
    anchor: chunk.anchor,
    url: chunk.url,
    excerpt,
  }));

  if (level === 2) {
    const exerciseKey = context.exercise?.key ?? '';
    const exerciseSlug = context.exercise?.slug ?? '';
    const guidedQuestion =
      LEVEL_2_EVIDENCE_QUESTIONS[exerciseKey] ??
      LEVEL_2_EVIDENCE_QUESTIONS[exerciseSlug] ??
      'Qual trecho literal da fonte confirma ou deixa em aberto o que está sendo perguntado?';

    return {
      mode: 'local',
      reason: null,
      hint: guidedQuestion,
      sources,
      level: 2,
    };
  }

  const hint =
    context.exercise?.hintText?.trim() ||
    `Confira a seção "${context.lessonTitle}" e compare cada termo com o trecho citado.`;

  return {
    mode: 'local',
    reason: null,
    hint,
    sources,
    level: 1,
  };
}

export function validateTutorCitations(
  sentChunks: readonly LessonChunkCandidate[],
  citations: ReadonlyArray<{ chunkId: string; quotedText: string }>,
): { valid: boolean; matchedChunks: LessonChunkCandidate[] } {
  if (citations.length === 0) {
    return { valid: false, matchedChunks: [] };
  }

  const byId = new Map(sentChunks.map((c) => [c.chunkId, c]));
  const matchedChunks: LessonChunkCandidate[] = [];

  for (const citation of citations) {
    const target = byId.get(citation.chunkId);
    if (!target) {
      return { valid: false, matchedChunks: [] };
    }
    const normalizedTarget = target.text.replace(/\s+/g, ' ').trim().toLowerCase();
    const normalizedQuote = citation.quotedText.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!normalizedQuote || !normalizedTarget.includes(normalizedQuote)) {
      return { valid: false, matchedChunks: [] };
    }
    matchedChunks.push(target);
  }

  return { valid: true, matchedChunks };
}

/**
 * Reserva atômica de orçamento diário em centavos antes de acionar o provedor externo.
 * Garante que chamadas simultâneas nunca ultrapassem o saldo disponível (T3).
 */
export class TutorBudgetGuard {
  private currentDayUtc: string;
  private spentCents = 0;

  constructor(private readonly dailyBudgetCents: number) {
    this.currentDayUtc = new Date().toISOString().slice(0, 10);
  }

  private rollDayIfNeeded(now: Date = new Date()): void {
    const day = now.toISOString().slice(0, 10);
    if (day !== this.currentDayUtc) {
      this.currentDayUtc = day;
      this.spentCents = 0;
    }
  }

  tryReserve(costCents: number, now: Date = new Date()): boolean {
    this.rollDayIfNeeded(now);
    if (this.dailyBudgetCents <= 0 || costCents <= 0) {
      return false;
    }
    if (this.spentCents + costCents > this.dailyBudgetCents) {
      return false;
    }
    this.spentCents += costCents;
    return true;
  }

  refund(costCents: number): void {
    this.spentCents = Math.max(0, this.spentCents - Math.max(0, costCents));
  }

  getRemainingCents(now: Date = new Date()): number {
    this.rollDayIfNeeded(now);
    return Math.max(0, this.dailyBudgetCents - this.spentCents);
  }
}

export class TutorTelemetryTracker {
  private totalRequests = 0;
  private localCount = 0;
  private groundedCount = 0;
  private insufficientEvidenceCount = 0;
  private budgetRejectedCount = 0;
  private citationValidationFailedCount = 0;
  private providerErrorCount = 0;
  private totalLatencyMs = 0;
  private totalEstimatedCostCents = 0;

  record(params: {
    mode: 'local' | 'grounded';
    reason: string | null;
    latencyMs: number;
    costCents: number;
  }): void {
    this.totalRequests += 1;
    this.totalLatencyMs += Math.max(0, params.latencyMs);
    this.totalEstimatedCostCents += Math.max(0, params.costCents);

    if (params.mode === 'grounded') {
      this.groundedCount += 1;
    } else {
      this.localCount += 1;
    }

    if (params.reason === 'insufficient_evidence') {
      this.insufficientEvidenceCount += 1;
    } else if (params.reason === 'budget_exhausted') {
      this.budgetRejectedCount += 1;
    } else if (params.reason === 'invalid_citation') {
      this.citationValidationFailedCount += 1;
    } else if (params.reason === 'provider_error') {
      this.providerErrorCount += 1;
    }
  }

  snapshot(config: {
    providerEnabled: boolean;
    dailyBudgetCents: number;
    remainingBudgetCents: number;
  }): TutorTelemetrySnapshot {
    return {
      totalRequests: this.totalRequests,
      localCount: this.localCount,
      groundedCount: this.groundedCount,
      insufficientEvidenceCount: this.insufficientEvidenceCount,
      budgetRejectedCount: this.budgetRejectedCount,
      citationValidationFailedCount: this.citationValidationFailedCount,
      providerErrorCount: this.providerErrorCount,
      avgLatencyMs:
        this.totalRequests > 0
          ? Math.round((this.totalLatencyMs / this.totalRequests) * 100) / 100
          : 0,
      totalEstimatedCostCents: this.totalEstimatedCostCents,
      providerEnabled: config.providerEnabled,
      dailyBudgetCents: config.dailyBudgetCents,
      remainingBudgetCents: config.remainingBudgetCents,
    };
  }
}

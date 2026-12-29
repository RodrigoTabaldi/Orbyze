import { evaluateAuthorization } from '../src/modules/identity/domain/authorization-policy.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import type { RadarCollectedItem } from '../src/modules/radar/domain/radar-collection.entity.js';
import type { RadarSource } from '../src/modules/radar/domain/radar-source.entity.js';
import {
  DEFAULT_RADAR_SCORING_CONFIG,
  evaluateExplainableScore,
  normalizeTriageTitle,
  normalizeTriageUrl,
  validateAiDraftOutput,
  validateScoringConfigWeights,
} from '../src/modules/radar/domain/radar-triage.entity.js';
import type { RadarTriageAiClient } from '../src/modules/radar/application/radar-triage.port.js';
import { RadarTriageUseCases } from '../src/modules/radar/application/radar-triage.use-cases.js';
import { InMemoryRadarTriageRepository } from '../src/modules/radar/infrastructure/in-memory-radar-triage.repository.js';

function makeSource(overrides: Partial<RadarSource> = {}): RadarSource {
  return {
    id: 'src-1',
    slug: 'fonte-1',
    name: 'Fonte Independente IA',
    organization: 'Org Teste',
    category: 'INDEPENDENT_MEDIA',
    language: 'pt-BR',
    topics: ['modelos'],
    approvedDomains: ['fonte.example.com'],
    approvedEndpoints: ['https://fonte.example.com/feed.xml'],
    sourceType: 'INDEPENDENT_REPORTING',
    independence: 'INDEPENDENT',
    fetchFormat: 'RSS',
    fetchIntervalMinutes: 60,
    maxItemsPerRun: 20,
    maxRequestsPerHour: 4,
    status: 'APPROVED',
    isDemo: false,
    ownerUserId: 'editor-1',
    rightsReviewedAt: '2026-12-28T00:00:00.000Z',
    rightsReviewedById: 'editor-1',
    rightsVerificationRef: 'doc-1',
    rightsNotes: null,
    rights: {
      allowCollect: 'ALLOWED',
      allowStore: 'ALLOWED',
      allowSendToAi: 'ALLOWED',
      allowSummarize: 'ALLOWED',
      allowTranslate: 'DENIED',
      allowExcerptDisplay: 'ALLOWED',
      allowImageUse: 'DENIED',
    },
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

function makeItem(overrides: Partial<RadarCollectedItem> = {}): RadarCollectedItem {
  return {
    id: 'item-1',
    sourceId: 'src-1',
    firstRunId: 'run-1',
    lastRunId: 'run-1',
    externalId: 'ext-1',
    canonicalUrl: 'https://fonte.example.com/noticia-1',
    identityHash: 'hash-1',
    title: 'Novo modelo aberto de IA melhora raciocínio em benchmarks',
    publishedAtSource: '2026-12-28T20:00:00.000Z',
    status: 'COLLECTED',
    isPublished: false,
    rawMetadataJson: {
      summary:
        'Pesquisadores lançaram um novo modelo de inteligência artificial com pesos abertos e documentação completa para auditoria.',
      author: 'Equipe Editorial',
    },
    firstCollectedAt: '2026-12-28T21:00:00.000Z',
    lastSeenAt: '2026-12-28T21:00:00.000Z',
    ...overrides,
  };
}

describe('Radar Triage — Domínio, Triagem, Agrupamento, Pontuação e IA', () => {
  it('exige autenticação, e-mail verificado e papel editorial para triagem', () => {
    const member: AuthenticatedAccount = {
      id: 'u-1',
      email: 'm@orbyze.local',
      displayName: 'Membro',
      emailVerified: true,
      roles: ['member'],
    };
    const unverifiedEditor: AuthenticatedAccount = {
      ...member,
      roles: ['editor'],
      emailVerified: false,
    };
    const verifiedEditor: AuthenticatedAccount = {
      ...unverifiedEditor,
      emailVerified: true,
    };

    expect(evaluateAuthorization(null, 'radar_triage:read').allowed).toBe(false);
    expect(evaluateAuthorization(member, 'radar_triage:write').allowed).toBe(false);
    expect(evaluateAuthorization(unverifiedEditor, 'radar_triage:write')).toEqual(
      expect.objectContaining({ allowed: false, code: 'EMAIL_NOT_VERIFIED' }),
    );
    expect(evaluateAuthorization(verifiedEditor, 'radar_triage:read')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedEditor, 'radar_triage:write')).toEqual({ allowed: true });
  });

  it('normaliza URLs removendo parâmetros de rastreamento e normaliza títulos', () => {
    expect(normalizeTriageUrl('https://Fonte.Example.com/post/?utm_source=x&b=2&a=1#topo')).toBe(
      'https://fonte.example.com/post?a=1&b=2',
    );

    const norm = normalizeTriageTitle('Novo Modelo Aberto de IA! - TechCrunch');
    expect(norm.normalizedTitle).toBe('novo modelo aberto de ia');
    expect(norm.tokens).toContain('modelo');
    expect(norm.tokens).toContain('aberto');
  });

  it('valida pesos configuráveis somando exatamente 100%', () => {
    expect(
      validateScoringConfigWeights({
        relevanceWeight: 40,
        impactWeight: 25,
        recencyWeight: 20,
        reportingQualityWeight: 15,
        audienceInterestWeight: 10,
        minScoreThreshold: 45,
        recencyWindowHours: 168,
        clusterWindowHours: 72,
        clusterSimilarityThreshold: 0.45,
      }).valid,
    ).toBe(false);
  });

  it('reproduz pontuação de forma determinística e aplica desempate determinístico', () => {
    const now = new Date('2026-12-29T00:00:00.000Z');
    const source = makeSource();
    const first = evaluateExplainableScore({
      normalizedTitle: 'novo modelo aberto ia',
      excerptText: 'Resumo detalhado sobre lançamento de modelo open weights.',
      canonicalUrl: 'https://fonte.example.com/b',
      publishedAtSource: '2026-12-28T20:00:00.000Z',
      firstCollectedAt: '2026-12-28T21:00:00.000Z',
      source,
      sufficiency: 'SUFFICIENT',
      missingDataFlags: [],
      distinctSourceCountInCluster: 1,
      config: DEFAULT_RADAR_SCORING_CONFIG,
      now,
    });
    const second = evaluateExplainableScore({
      normalizedTitle: 'novo modelo aberto ia',
      excerptText: 'Resumo detalhado sobre lançamento de modelo open weights.',
      canonicalUrl: 'https://fonte.example.com/a',
      publishedAtSource: '2026-12-28T20:00:00.000Z',
      firstCollectedAt: '2026-12-28T21:00:00.000Z',
      source,
      sufficiency: 'SUFFICIENT',
      missingDataFlags: [],
      distinctSourceCountInCluster: 1,
      config: DEFAULT_RADAR_SCORING_CONFIG,
      now,
    });

    expect(first.totalScore).toBe(second.totalScore);
    expect(second.tieBreakerKey.localeCompare(first.tieBreakerKey)).toBeLessThan(0);
  });

  it('detecta duplicatas por URL normalizada e agrupa acontecimentos semelhantes entre fontes', async () => {
    const repo = new InMemoryRadarTriageRepository();
    repo.seedSource(makeSource({ id: 'src-1', name: 'Fonte A' }));
    repo.seedSource(makeSource({ id: 'src-2', name: 'Fonte B', slug: 'fonte-2' }));

    repo.seedCollectedItem(
      makeItem({
        id: 'item-1',
        sourceId: 'src-1',
        canonicalUrl: 'https://fonte.example.com/modelo-x',
        title: 'Anthropic lança Claude 4 com foco em agentes autônomos',
      }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-dup',
        sourceId: 'src-2',
        canonicalUrl: 'https://fonte.example.com/modelo-x?utm_source=newsletter',
        title: 'Cópia exata com tracking',
      }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-cluster',
        sourceId: 'src-2',
        canonicalUrl: 'https://outra.example.com/claude-4-agentes',
        title: 'Claude 4 chega com melhorias para agentes autônomos da Anthropic',
      }),
    );

    const useCases = new RadarTriageUseCases(repo);
    const summary = await useCases.triageCollectedItems({
      now: new Date('2026-12-29T00:00:00.000Z'),
      enableAi: false,
    });

    expect(summary.processedCount).toBe(3);
    expect(summary.duplicateCount).toBe(1);

    const dup = await useCases.getTriageByItemId('item-dup');
    const clustered = await useCases.getTriageByItemId('item-cluster');
    const lead = await useCases.getTriageByItemId('item-1');

    expect(dup.triage.decision).toBe('DUPLICATE');
    expect(dup.triage.duplicateOfItemId).toBe('item-1');
    expect(clustered.triage.clusterId).toBe(lead.triage.clusterId);
    expect(clustered.triage.isDuplicate).toBe(false);
    // Nunca publica automaticamente
    expect(repo.getCollectedItem('item-1')?.isPublished).toBe(false);
    expect(repo.getCollectedItem('item-cluster')?.isPublished).toBe(false);
  });

  it('permite corrigir falsos agrupamentos (split/move/merge) e sobrescrever decisões com auditoria', async () => {
    const repo = new InMemoryRadarTriageRepository();
    repo.seedSource(makeSource({ id: 'src-1' }));
    repo.seedCollectedItem(
      makeItem({
        id: 'item-a',
        canonicalUrl: 'https://fonte.example.com/a',
        title: 'Lançamento modelo aberto de agentes IA',
      }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-b',
        canonicalUrl: 'https://fonte.example.com/b',
        title: 'Novo lançamento de modelo aberto para agentes de IA',
      }),
    );

    const useCases = new RadarTriageUseCases(repo);
    await useCases.triageCollectedItems({ enableAi: false });

    const split = await useCases.splitItemToNewCluster(
      'item-b',
      'Falso positivo: trata-se de outro projeto.',
      { userId: 'editor-1', requestId: 'req-1' },
    );
    const itemA = await useCases.getTriageByItemId('item-a');
    expect(split.triage.clusterId).not.toBe(itemA.triage.clusterId);

    const overridden = await useCases.overrideDecision(
      'item-b',
      'NEEDS_INVESTIGATION',
      'Aguardando confirmação independente.',
      { userId: 'editor-1', requestId: 'req-2' },
    );
    expect(overridden.triage.decision).toBe('NEEDS_INVESTIGATION');
    expect(overridden.triage.isManuallyOverridden).toBe(true);

    const audit = await useCases.listAuditEvents({ triageId: overridden.triage.id });
    expect(audit.map((a) => a.action)).toEqual(
      expect.arrayContaining(['ITEM_SPLIT_CLUSTER', 'DECISION_OVERRIDDEN', 'TRIAGED']),
    );
  });

  it('trata metadados insuficientes de forma conservadora e bloqueia IA quando direitos não permitem', async () => {
    const repo = new InMemoryRadarTriageRepository();
    repo.seedSource(
      makeSource({
        id: 'src-blocked',
        rights: {
          allowCollect: 'ALLOWED',
          allowStore: 'ALLOWED',
          allowSendToAi: 'UNKNOWN',
          allowSummarize: 'ALLOWED',
          allowTranslate: 'DENIED',
          allowExcerptDisplay: 'ALLOWED',
          allowImageUse: 'DENIED',
        },
      }),
    );
    repo.seedSource(makeSource({ id: 'src-allowed', slug: 'allowed' }));

    repo.seedCollectedItem(
      makeItem({
        id: 'item-rights-blocked',
        sourceId: 'src-blocked',
        canonicalUrl: 'https://fonte.example.com/blocked',
      }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-insufficient',
        sourceId: 'src-allowed',
        canonicalUrl: 'https://fonte.example.com/insufficient',
        publishedAtSource: null,
        rawMetadataJson: {},
      }),
    );

    let aiCalled = false;
    const mockAiClient: RadarTriageAiClient = {
      async generateDraft() {
        aiCalled = true;
        return {
          status: 'fallback',
          reason: 'provider_disabled',
          draft: null,
          modelVersion: null,
          promptVersion: 'v1',
          estimatedCostCents: 0,
        };
      },
    };

    const useCases = new RadarTriageUseCases(repo, mockAiClient);
    const summary = await useCases.triageCollectedItems({ enableAi: true });

    expect(aiCalled).toBe(false);
    expect(summary.aiBlockedByRightsCount).toBe(1);

    const blocked = await useCases.getTriageByItemId('item-rights-blocked');
    expect(blocked.triage.aiStatus).toBe('BLOCKED_BY_RIGHTS');

    const insufficient = await useCases.getTriageByItemId('item-insufficient');
    expect(insufficient.triage.metadataSufficiency).toBe('INSUFFICIENT');
    expect(insufficient.triage.decision).toBe('NEEDS_INVESTIGATION');
    expect(insufficient.triage.missingDataFlags).toContain('MISSING_PUBLISHED_AT');
    expect(insufficient.triage.missingDataFlags).toContain('INSUFFICIENT_METADATA');
    expect(insufficient.triage.aiStatus).toBe('INSUFFICIENT_EVIDENCE');
  });

  it('rejeita saída inválida da IA com URL inventada e sobrevive a falha de provedor', async () => {
    const repo = new InMemoryRadarTriageRepository();
    repo.seedSource(makeSource({ id: 'src-1' }));
    repo.seedCollectedItem(
      makeItem({ id: 'item-bad-ai', canonicalUrl: 'https://fonte.example.com/real' }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-err-ai',
        canonicalUrl: 'https://fonte.example.com/real-2',
        title: 'Regulação europeia de IA entra em vigor com novas regras de auditoria',
      }),
    );

    const badDraftCheck = validateAiDraftOutput(
      {
        title: 'Título válido',
        summary: 'Resumo válido em português.',
        topic: 'modelos',
        context: 'Contexto válido em português.',
        limitations: 'Limitações válidas.',
        sourceLinks: ['https://url-inventada.example.com/fake'],
        uncertaintyFlags: [],
        insufficientEvidence: false,
        claims: [
          {
            statement: 'Afirmação sem fonte válida',
            sourceUrl: 'https://url-inventada.example.com/fake',
          },
        ],
      },
      ['https://fonte.example.com/real'],
    );
    expect(badDraftCheck.valid).toBe(false);

    let callIndex = 0;
    const mockAiClient: RadarTriageAiClient = {
      async generateDraft() {
        callIndex += 1;
        if (callIndex === 1) {
          return {
            status: 'generated',
            reason: null,
            modelVersion: 'stub-1',
            promptVersion: 'radar-triage-ptbr-v1',
            estimatedCostCents: 1,
            draft: {
              title: 'Título de teste',
              summary: 'Resumo suficientemente longo para validação.',
              topic: 'modelos',
              context: 'Contexto suficientemente longo para validação.',
              limitations: 'Limitações registradas.',
              sourceLinks: ['https://hallucinated.example.com/x'],
              uncertaintyFlags: [],
              insufficientEvidence: false,
              claims: [
                {
                  statement: 'Afirmação com URL inventada.',
                  sourceUrl: 'https://hallucinated.example.com/x',
                },
              ],
            },
          };
        }
        return {
          status: 'fallback',
          reason: 'provider_error',
          draft: null,
          modelVersion: null,
          promptVersion: 'radar-triage-ptbr-v1',
          estimatedCostCents: 0,
        };
      },
    };

    const useCases = new RadarTriageUseCases(repo, mockAiClient);
    const summary = await useCases.triageCollectedItems({ enableAi: true });
    expect(summary.processedCount).toBe(2);
    expect(summary.aiFallbackCount).toBe(2);

    const invalidItem = await useCases.getTriageByItemId('item-bad-ai');
    expect(invalidItem.triage.aiStatus).toBe('INVALID_OUTPUT');
    expect(invalidItem.triage.aiDraftJson).toBeNull();

    const errItem = await useCases.getTriageByItemId('item-err-ai');
    expect(errItem.triage.aiStatus).toBe('FALLBACK_ERROR');
  });

  it('descarta notícias fora da área de tecnologia e IA mesmo com palavras contendo "ia" ou "ai"', async () => {
    const repo = new InMemoryRadarTriageRepository();
    repo.seedSource(makeSource({ id: 'src-geral', topics: ['brasil', 'ciencia'] }));
    repo.seedCollectedItem(
      makeItem({
        id: 'item-offtopic',
        sourceId: 'src-geral',
        canonicalUrl: 'https://fonte.example.com/economia-familia',
        title: 'Economia brasileira melhora no dia a dia da família',
        rawMetadataJson: {
          summary:
            'Reportagem detalhada sobre variação de preços, agricultura e políticas sociais no Brasil em mais um mês.',
          author: 'Redação',
        },
      }),
    );
    repo.seedCollectedItem(
      makeItem({
        id: 'item-tech',
        sourceId: 'src-geral',
        canonicalUrl: 'https://fonte.example.com/novo-chip-ia',
        title: 'Novo chip acelerador de IA promete reduzir custo de inferência em nuvem',
        rawMetadataJson: {
          summary:
            'Fabricante apresentou arquitetura de semicondutores voltada a modelos de linguagem e data centers.',
          author: 'Redação',
        },
      }),
    );

    const useCases = new RadarTriageUseCases(repo);
    const summary = await useCases.triageCollectedItems({ enableAi: false });
    expect(summary.processedCount).toBe(2);
    expect(summary.discardedCount).toBe(1);
    expect(summary.readyForReviewCount).toBe(1);

    const offtopic = await useCases.getTriageByItemId('item-offtopic');
    expect(offtopic.triage.decision).toBe('DISCARDED');
    expect(offtopic.triage.relevanceScore).toBe(0);

    const tech = await useCases.getTriageByItemId('item-tech');
    expect(tech.triage.decision).toBe('READY_FOR_REVIEW');
    expect(tech.triage.relevanceScore).toBeGreaterThan(0);
  });
});

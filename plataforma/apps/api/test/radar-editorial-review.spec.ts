import { evaluateAuthorization } from '../src/modules/identity/domain/authorization-policy.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import type {
  RadarEditorialContentPort,
  RadarLinkedContentState,
} from '../src/modules/radar/application/radar-editorial-review.port.js';
import { RadarEditorialReviewUseCases } from '../src/modules/radar/application/radar-editorial-review.use-cases.js';
import type { RadarEditorialPitch } from '../src/modules/radar/domain/radar-editorial-review.entity.js';
import { InMemoryRadarEditorialReviewRepository } from '../src/modules/radar/infrastructure/in-memory-radar-editorial-review.repository.js';

function makePitch(overrides: Partial<RadarEditorialPitch> = {}): RadarEditorialPitch {
  return {
    id: 'rpitch_test_1',
    collectedItemId: 'rci_test_1',
    sourceId: 'rsrc_test_1',
    contentId: null,
    contentSlug: null,
    contentStatus: null,
    contentVersion: null,
    status: 'PENDING_REVIEW',
    version: 1,
    title: 'Novo benchmark aberto para agentes de código em português',
    slug: 'novo-benchmark-aberto-agentes-pt',
    summary: 'Estudo compara desempenho de modelos abertos em tarefas reais de programação.',
    topicSlug: 'agentes',
    bodyMarkdown:
      'Pesquisadores divulgaram um conjunto de testes reproduzíveis com métricas verificáveis e limitações documentadas.',
    evidences: [
      {
        label: 'Nota técnica oficial',
        url: 'https://exemplo.org/nota-tecnica',
        accessedAt: '2026-12-28T10:00:00.000Z',
      },
    ],
    editorialNotes: null,
    decisionReason: null,
    aiUsed: false,
    aiModelVersion: null,
    aiPromptVersion: null,
    humanReviewed: false,
    reviewedByUserId: null,
    reviewedAt: null,
    publishedAt: null,
    withdrawnAt: null,
    createdAt: '2026-12-28T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
    collectedItem: {
      id: 'rci_test_1',
      title: 'Novo benchmark aberto',
      canonicalUrl: 'https://exemplo.org/nota-tecnica',
      externalId: 'ext-1',
      publishedAtSource: '2026-12-28T09:00:00.000Z',
      status: 'READY_FOR_TRIAGE',
      firstCollectedAt: '2026-12-28T10:00:00.000Z',
      lastSeenAt: '2026-12-28T10:00:00.000Z',
    },
    sourceRights: {
      sourceId: 'rsrc_test_1',
      sourceSlug: 'fonte-exemplo',
      sourceName: 'Instituto Exemplo',
      organization: 'Instituto Exemplo',
      sourceStatus: 'APPROVED',
      isDemo: false,
      allowCollect: 'ALLOWED',
      allowStore: 'ALLOWED',
      allowSendToAi: 'ALLOWED',
      allowSummarize: 'ALLOWED',
      allowTranslate: 'ALLOWED',
      allowExcerptDisplay: 'ALLOWED',
      allowImageUse: 'DENIED',
      rightsVerificationRef: 'DOC-2026-01',
      rightsReviewedAt: '2026-12-28T08:00:00.000Z',
    },
    triage: {
      triageId: 'rtriage_1',
      clusterId: 'rcluster_1',
      clusterKey: 'benchmark-agentes-pt',
      clusterTitle: 'Benchmark aberto para agentes',
      clusterItemCount: 2,
      clusterDistinctSourceCount: 2,
      rulesVersion: 'v1',
      decision: 'READY_FOR_REVIEW',
      metadataSufficiency: 'SUFFICIENT',
      missingDataFlags: [],
      totalScore: 82.5,
      relevanceScore: 26,
      impactScore: 21,
      recencyScore: 18,
      reportingQualityScore: 11,
      audienceInterestScore: 6.5,
      scoreBreakdownJson: {},
      scoreRationale: 'Fonte primária verificável e impacto prático.',
      aiStatus: 'NOT_REQUESTED',
      aiModelVersion: null,
      aiPromptVersion: null,
      aiDraftJson: null,
      aiLimitationReason: null,
    },
    ...overrides,
  };
}

class StubEditorialContentPort implements RadarEditorialContentPort {
  public publishedCalls = 0;
  public archivedCalls = 0;
  public state: RadarLinkedContentState | null = null;

  async getContentState(contentId: string): Promise<RadarLinkedContentState | null> {
    if (this.state && this.state.contentId === contentId) {
      return this.state;
    }
    return null;
  }

  async upsertArticleDraft(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly imageUrl?: string | null;
    readonly imageAlt?: string | null;
    readonly imageAuthorized?: boolean;
  }): Promise<RadarLinkedContentState> {
    this.lastImageInput = {
      imageUrl: input.imageUrl ?? null,
      imageAlt: input.imageAlt ?? null,
      imageAuthorized: Boolean(input.imageAuthorized),
    };
    this.state = {
      contentId: input.existingContentId ?? 'cnt_radar_1',
      slug: input.slug,
      status: this.state?.status ?? 'DRAFT',
      currentVersion: (this.state?.currentVersion ?? 0) + 1,
      draftRevisionId: 'rev_draft_1',
      publishedRevisionId: this.state?.publishedRevisionId ?? null,
      workingState: 'DRAFT',
    };
    return this.state;
  }

  public lastImageInput: {
    imageUrl: string | null;
    imageAlt: string | null;
    imageAuthorized: boolean;
  } | null = null;

  async publishArticle(input: {
    readonly existingContentId: string | null;
    readonly slug: string;
    readonly imageUrl?: string | null;
    readonly imageAlt?: string | null;
    readonly imageAuthorized?: boolean;
  }): Promise<{ contentId: string; slug: string; version: number; eventId: string }> {
    this.publishedCalls += 1;
    this.lastImageInput = {
      imageUrl: input.imageUrl ?? null,
      imageAlt: input.imageAlt ?? null,
      imageAuthorized: Boolean(input.imageAuthorized),
    };
    const version = (this.state?.currentVersion ?? 0) + 1;
    this.state = {
      contentId: input.existingContentId ?? 'cnt_radar_1',
      slug: input.slug,
      status: 'PUBLISHED',
      currentVersion: version,
      draftRevisionId: null,
      publishedRevisionId: `rev_pub_${version}`,
      workingState: 'PUBLISHED',
    };
    return {
      contentId: this.state.contentId,
      slug: this.state.slug,
      version,
      eventId: `evt_pub_${version}`,
    };
  }

  async archiveArticle(input: {
    readonly contentId: string;
  }): Promise<{ contentId: string; slug: string; eventId: string }> {
    this.archivedCalls += 1;
    this.state = {
      contentId: input.contentId,
      slug: this.state?.slug ?? 'novo-benchmark-aberto-agentes-pt',
      status: 'ARCHIVED',
      currentVersion: this.state?.currentVersion ?? 1,
      draftRevisionId: null,
      publishedRevisionId: null,
      workingState: 'ARCHIVED',
    };
    return {
      contentId: input.contentId,
      slug: this.state.slug,
      eventId: 'evt_arch_1',
    };
  }
}

describe('Radar — Revisão editorial de pautas e publicação segura (unit)', () => {
  const actor = {
    userId: 'usr_editor_1',
    displayName: 'Editora Radar',
    requestId: 'req-1',
  };

  it('exige papel editor e e-mail verificado para ler, editar, publicar e retirar', () => {
    const member: AuthenticatedAccount = {
      id: 'usr_m1',
      displayName: 'Membro',
      email: 'm@orbyze.invalid',
      emailVerified: true,
      roles: ['member'],
    };
    const editor: AuthenticatedAccount = {
      id: 'usr_e1',
      displayName: 'Editora',
      email: 'e@orbyze.invalid',
      emailVerified: true,
      roles: ['member', 'editor'],
    };

    expect(evaluateAuthorization(member, 'editorial:read').allowed).toBe(false);
    expect(evaluateAuthorization(member, 'editorial:publish').allowed).toBe(false);
    expect(evaluateAuthorization(editor, 'editorial:read').allowed).toBe(true);
    expect(evaluateAuthorization(editor, 'editorial:write').allowed).toBe(true);
    expect(evaluateAuthorization(editor, 'editorial:publish').allowed).toBe(true);
    expect(evaluateAuthorization(editor, 'editorial:archive').allowed).toBe(true);
  });

  it('bloqueia aprovação e publicação quando faltam direitos na fonte ou dados suficientes', async () => {
    const repo = new InMemoryRadarEditorialReviewRepository();
    const contentPort = new StubEditorialContentPort();
    const useCases = new RadarEditorialReviewUseCases(repo, contentPort);

    repo.seedPitch(
      makePitch({
        id: 'rpitch_blocked_rights',
        sourceRights: {
          ...makePitch().sourceRights,
          allowStore: 'UNKNOWN',
        },
      }),
    );

    await expect(
      useCases.publishPitch('rpitch_blocked_rights', { humanApproved: true }, actor),
    ).rejects.toThrow(/allowStore/);

    repo.seedPitch(
      makePitch({
        id: 'rpitch_insufficient',
        triage: {
          ...makePitch().triage,
          metadataSufficiency: 'INSUFFICIENT',
        },
      }),
    );

    await expect(useCases.approvePitch('rpitch_insufficient', {}, actor)).rejects.toThrow(
      /INSUFFICIENT/,
    );
    expect(contentPort.publishedCalls).toBe(0);
  });

  it('exige confirmação humana explícita e suporta publicação, correção e retirada com histórico', async () => {
    const repo = new InMemoryRadarEditorialReviewRepository();
    const contentPort = new StubEditorialContentPort();
    const useCases = new RadarEditorialReviewUseCases(repo, contentPort);

    repo.seedPitch(
      makePitch({
        aiUsed: true,
        aiModelVersion: 'gemini-test-1',
        aiPromptVersion: 'radar-prep-v1',
      }),
    );

    await expect(
      useCases.publishPitch('rpitch_test_1', { humanApproved: false }, actor),
    ).rejects.toThrow(/humanApproved/);

    const published = await useCases.publishPitch(
      'rpitch_test_1',
      { expectedVersion: 1, humanApproved: true, reason: 'Fontes e direitos conferidos.' },
      actor,
    );
    expect(published.pitch.status).toBe('PUBLISHED');
    expect(published.pitch.humanReviewed).toBe(true);
    expect(published.pitch.aiUsed).toBe(true);
    expect(published.pitch.aiModelVersion).toBe('gemini-test-1');
    expect(contentPort.publishedCalls).toBe(1);

    const corrected = await useCases.correctPublishedPitch(
      'rpitch_test_1',
      {
        expectedVersion: published.pitch.version,
        title: 'Novo benchmark aberto para agentes de código em português (atualizado)',
        reason: 'Inclusão de errata sobre versão do dataset.',
      },
      actor,
    );
    expect(corrected.pitch.status).toBe('PUBLISHED');
    expect(contentPort.publishedCalls).toBe(2);

    const withdrawn = await useCases.withdrawPitch(
      'rpitch_test_1',
      {
        expectedVersion: corrected.pitch.version,
        reason: 'Fonte primária retirou a nota técnica por erro metodológico.',
      },
      actor,
    );
    expect(withdrawn.pitch.status).toBe('WITHDRAWN');
    expect(contentPort.archivedCalls).toBe(1);
    expect(withdrawn.auditEvents.map((e) => e.action)).toEqual([
      'WITHDRAWN',
      'CORRECTED',
      'PUBLISHED',
    ]);
  });

  it('detecta conflito de concorrência por expectedVersion desatualizado', async () => {
    const repo = new InMemoryRadarEditorialReviewRepository();
    const contentPort = new StubEditorialContentPort();
    const useCases = new RadarEditorialReviewUseCases(repo, contentPort);

    repo.seedPitch(makePitch({ version: 2 }));

    await expect(
      useCases.saveDraft('rpitch_test_1', { expectedVersion: 1, title: 'Outro título' }, actor),
    ).rejects.toThrow(/outro editor/i);
  });

  it('oculta pautas descartadas na listagem padrão e propaga imagem autorizada ao publicar', async () => {
    const repo = new InMemoryRadarEditorialReviewRepository();
    const contentPort = new StubEditorialContentPort();
    const useCases = new RadarEditorialReviewUseCases(repo, contentPort);

    repo.seedPitch(
      makePitch({
        id: 'rpitch_discarded',
        collectedItemId: 'rci_discarded',
        triage: {
          ...makePitch().triage,
          decision: 'DISCARDED',
        },
      }),
    );
    repo.seedPitch(
      makePitch({
        id: 'rpitch_with_image',
        collectedItemId: 'rci_with_image',
        collectedItem: {
          ...makePitch().collectedItem,
          id: 'rci_with_image',
          imageUrl: 'https://cdn.exemplo.org/capa.jpg',
        },
        sourceRights: {
          ...makePitch().sourceRights,
          allowImageUse: 'ALLOWED',
        },
      }),
    );

    const listed = await useCases.listPitches({});
    expect(listed.map((p) => p.id)).toEqual(['rpitch_with_image']);

    await useCases.publishPitch(
      'rpitch_with_image',
      { expectedVersion: 1, humanApproved: true },
      actor,
    );
    expect(contentPort.lastImageInput).toEqual({
      imageUrl: 'https://cdn.exemplo.org/capa.jpg',
      imageAlt: 'Novo benchmark aberto para agentes de código em português',
      imageAuthorized: true,
    });
  });

  it('publica automaticamente pautas triadas de tecnologia/IA com imagem autorizada', async () => {
    const repo = new InMemoryRadarEditorialReviewRepository();
    const contentPort = new StubEditorialContentPort();
    const useCases = new RadarEditorialReviewUseCases(repo, contentPort);

    repo.seedPitch(
      makePitch({
        id: 'rpitch_auto_1',
        collectedItemId: 'rci_auto_1',
        collectedItem: {
          ...makePitch().collectedItem,
          id: 'rci_auto_1',
          imageUrl: 'https://cdn.exemplo.org/auto.jpg',
        },
        sourceRights: {
          ...makePitch().sourceRights,
          allowImageUse: 'ALLOWED',
        },
      }),
    );

    const result = await useCases.autoPublishReadyItems({ limit: 10 });
    expect(result.evaluatedCount).toBe(1);
    expect(result.publishedCount).toBe(1);
    expect(result.skippedCount).toBe(0);
    expect(contentPort.publishedCalls).toBe(1);
    expect(contentPort.lastImageInput).toEqual({
      imageUrl: 'https://cdn.exemplo.org/auto.jpg',
      imageAlt: 'Novo benchmark aberto para agentes de código em português',
      imageAuthorized: true,
    });
  });
});

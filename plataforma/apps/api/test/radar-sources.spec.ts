import { evaluateAuthorization } from '../src/modules/identity/domain/authorization-policy.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import { RadarSourceUseCases } from '../src/modules/radar/application/radar-source.use-cases.js';
import {
  canSourceEnterCollection,
  DEFAULT_RADAR_RIGHTS_POLICY,
  isPurposePermitted,
  MAX_RADAR_SOURCES,
  resolveEffectivePermissions,
} from '../src/modules/radar/domain/radar-source.entity.js';
import {
  normalizeApprovedDomain,
  validateApprovedEndpointUrl,
} from '../src/modules/radar/domain/radar-source-validation.js';
import { InMemoryRadarSourceRepository } from '../src/modules/radar/infrastructure/in-memory-radar-source.repository.js';

describe('Radar — Governança de fontes, direitos, validação de URLs e autorização', () => {
  const verifiedEditor: AuthenticatedAccount = {
    id: 'usr_editor_1',
    displayName: 'Editora Radar',
    email: 'editora@orbyze.invalid',
    emailVerified: true,
    roles: ['member', 'editor'],
  };

  const unverifiedEditor: AuthenticatedAccount = {
    ...verifiedEditor,
    emailVerified: false,
  };

  const verifiedMember: AuthenticatedAccount = {
    id: 'usr_member_1',
    displayName: 'Membro Comum',
    email: 'membro@orbyze.invalid',
    emailVerified: true,
    roles: ['member'],
  };

  const verifiedAdmin: AuthenticatedAccount = {
    id: 'usr_admin_1',
    displayName: 'Admin Orbyze',
    email: 'admin@orbyze.invalid',
    emailVerified: true,
    roles: ['member', 'admin'],
  };

  it('valida domínios e endpoints HTTPS, bloqueando HTTP, credenciais, portas extras, IPs e hosts internos', () => {
    expect(normalizeApprovedDomain('OpenAI.com.')).toEqual({
      domain: 'openai.com',
      error: null,
    });
    expect(normalizeApprovedDomain('localhost').error).not.toBeNull();
    expect(normalizeApprovedDomain('127.0.0.1').error).not.toBeNull();
    expect(normalizeApprovedDomain('feed.internal').error).not.toBeNull();
    expect(normalizeApprovedDomain('https://openai.com').error).not.toBeNull();

    const approvedDomains = ['arxiv.org', 'openai.com'];
    expect(
      validateApprovedEndpointUrl('https://export.arxiv.org/rss/cs.AI', approvedDomains),
    ).toEqual({
      url: 'https://export.arxiv.org/rss/cs.AI',
      error: null,
    });

    expect(
      validateApprovedEndpointUrl('http://export.arxiv.org/rss/cs.AI', approvedDomains).error,
    ).toContain('HTTPS');
    expect(
      validateApprovedEndpointUrl('https://user:pass@openai.com/feed.xml', approvedDomains).error,
    ).toContain('credenciais');
    expect(
      validateApprovedEndpointUrl('https://openai.com:8443/feed.xml', approvedDomains).error,
    ).toContain('porta');
    expect(
      validateApprovedEndpointUrl('https://evil.example.org/rss.xml', approvedDomains).error,
    ).toContain('domínios aprovados');
    expect(
      validateApprovedEndpointUrl('https://127.0.0.1/rss.xml', approvedDomains).error,
    ).toContain('proibidos');
  });

  it('bloqueia qualquer finalidade cujo direito esteja UNKNOWN ou DENIED', () => {
    expect(isPurposePermitted(DEFAULT_RADAR_RIGHTS_POLICY, 'allowCollect')).toBe(false);
    expect(isPurposePermitted(DEFAULT_RADAR_RIGHTS_POLICY, 'allowSendToAi')).toBe(false);

    const partial = {
      ...DEFAULT_RADAR_RIGHTS_POLICY,
      allowCollect: 'ALLOWED' as const,
      allowStore: 'ALLOWED' as const,
      allowSendToAi: 'DENIED' as const,
      allowImageUse: 'UNKNOWN' as const,
    };

    expect(resolveEffectivePermissions(partial)).toEqual({
      collect: true,
      store: true,
      sendToAi: false,
      summarize: false,
      translate: false,
      excerptDisplay: false,
      imageUse: false,
    });
  });

  it('aplica matriz de autorização para operações de fontes do Radar', () => {
    expect(evaluateAuthorization(null, 'radar_source:read').allowed).toBe(false);
    expect(evaluateAuthorization(verifiedMember, 'radar_source:read').allowed).toBe(false);
    expect(evaluateAuthorization(verifiedMember, 'radar_source:write').allowed).toBe(false);
    expect(evaluateAuthorization(unverifiedEditor, 'radar_source:write')).toEqual(
      expect.objectContaining({ allowed: false, code: 'EMAIL_NOT_VERIFIED' }),
    );

    expect(evaluateAuthorization(verifiedEditor, 'radar_source:read')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedEditor, 'radar_source:write')).toEqual({ allowed: true });
    expect(evaluateAuthorization(verifiedEditor, 'radar_source:approve')).toEqual({
      allowed: true,
    });
    expect(evaluateAuthorization(verifiedAdmin, 'radar_source:approve')).toEqual({ allowed: true });
  });

  it('cria fonte em DRAFT, impede aprovação sem direitos/referência e impede aprovação de registro demo', async () => {
    const repo = new InMemoryRadarSourceRepository();
    const useCases = new RadarSourceUseCases(repo);
    const actor = { userId: verifiedEditor.id, requestId: 'req_1' };

    // Registro de demonstração permanece inativo e não pode ser aprovado
    const demo = await useCases.createSource(
      {
        slug: 'fonte-demo-teste',
        name: 'Fonte Demo',
        organization: 'Orbyze Demo',
        category: 'OTHER',
        language: 'pt-BR',
        approvedDomains: ['example.org'],
        approvedEndpoints: ['https://example.org/rss.xml'],
        sourceType: 'COMMUNITY_CURATED',
        independence: 'AFFILIATED',
        isDemo: true,
        rightsVerificationRef: 'demo-ref',
        rights: { allowCollect: 'ALLOWED', allowStore: 'ALLOWED' },
      },
      actor,
    );
    expect(demo.source.status).toBe('DRAFT');
    expect(demo.source.isDemo).toBe(true);
    expect(canSourceEnterCollection(demo.source)).toBe(false);

    await expect(
      useCases.transitionSourceStatus(demo.source.id, 'APPROVE', {}, actor),
    ).rejects.toMatchObject({
      code: 'RADAR_SOURCE_NOT_READY_FOR_APPROVAL',
      statusCode: 400,
    });

    // Fonte real sem referência nem allowCollect -> bloqueada na aprovação
    const real = await useCases.createSource(
      {
        slug: 'arxiv-cs-ai',
        name: 'arXiv cs.AI',
        organization: 'Cornell University',
        category: 'SCIENTIFIC_INSTITUTION',
        language: 'en',
        topics: ['pesquisa', 'llms'],
        approvedDomains: ['arxiv.org'],
        approvedEndpoints: ['https://export.arxiv.org/rss/cs.AI'],
        sourceType: 'SCIENTIFIC_PUBLICATION',
        independence: 'ACADEMIC',
      },
      actor,
    );
    expect(real.source.status).toBe('DRAFT');
    expect(real.collectible).toBe(false);

    await expect(
      useCases.transitionSourceStatus(real.source.id, 'APPROVE', {}, actor),
    ).rejects.toMatchObject({
      code: 'RADAR_SOURCE_NOT_READY_FOR_APPROVAL',
      statusCode: 400,
    });

    // Atualiza direitos mínimos e referência documentada -> aprova e entra na coleta
    await useCases.updateSource(
      real.source.id,
      {
        rightsVerificationRef: 'https://info.arxiv.org/help/api/tou.html',
        rights: {
          allowCollect: 'ALLOWED',
          allowStore: 'ALLOWED',
          allowImageUse: 'DENIED',
        },
      },
      actor,
    );

    const approved = await useCases.transitionSourceStatus(real.source.id, 'APPROVE', {}, actor);
    expect(approved.source.status).toBe('APPROVED');
    expect(approved.collectible).toBe(true);
    expect(approved.effectivePermissions.collect).toBe(true);
    expect(approved.effectivePermissions.sendToAi).toBe(false);
    expect(approved.effectivePermissions.imageUse).toBe(false);

    const collectible = await useCases.listCollectibleSources();
    expect(collectible.map((item) => item.slug)).toEqual(['arxiv-cs-ai']);

    // Não permite remover permissão essencial enquanto estiver aprovada
    await expect(
      useCases.updateSource(
        real.source.id,
        {
          rights: { allowCollect: 'UNKNOWN' },
        },
        actor,
      ),
    ).rejects.toMatchObject({
      code: 'RADAR_SOURCE_APPROVAL_INVARIANT_VIOLATION',
      statusCode: 400,
    });

    // Pausar exige motivo e remove da coleta
    await expect(
      useCases.transitionSourceStatus(real.source.id, 'PAUSE', {}, actor),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });

    const paused = await useCases.transitionSourceStatus(
      real.source.id,
      'PAUSE',
      { reason: 'Verificando alteração nos termos de uso' },
      actor,
    );
    expect(paused.source.status).toBe('PAUSED');
    expect(paused.collectible).toBe(false);
    expect(await useCases.listCollectibleSources()).toHaveLength(0);
  });

  it(`respeita capacidade planejada de ${MAX_RADAR_SOURCES} fontes não arquivadas`, async () => {
    const repo = new InMemoryRadarSourceRepository();
    const useCases = new RadarSourceUseCases(repo);
    const actor = { userId: verifiedEditor.id };

    for (let i = 1; i <= MAX_RADAR_SOURCES; i += 1) {
      await useCases.createSource(
        {
          slug: `fonte-teste-${i}`,
          name: `Fonte ${i}`,
          organization: `Org ${i}`,
          category: 'OTHER',
          language: 'pt-BR',
          approvedDomains: ['example.org'],
          approvedEndpoints: [`https://example.org/feed-${i}.xml`],
          sourceType: 'INDEPENDENT_REPORTING',
          independence: 'INDEPENDENT',
        },
        actor,
      );
    }

    await expect(
      useCases.createSource(
        {
          slug: 'fonte-excedente-101',
          name: 'Fonte 101',
          organization: 'Org 101',
          category: 'OTHER',
          language: 'pt-BR',
          approvedDomains: ['example.org'],
          approvedEndpoints: ['https://example.org/feed-101.xml'],
          sourceType: 'INDEPENDENT_REPORTING',
          independence: 'INDEPENDENT',
        },
        actor,
      ),
    ).rejects.toMatchObject({
      code: 'RADAR_SOURCE_CAPACITY_REACHED',
      statusCode: 409,
    });
  });
});

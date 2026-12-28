import { ApiDomainError } from '../src/common/api-error.js';
import type { AuthenticatedAccount } from '../src/modules/identity/domain/account.entity.js';
import { CreateComment } from '../src/modules/community/application/create-comment.use-case.js';
import { EditComment } from '../src/modules/community/application/edit-comment.use-case.js';
import { ListArticleComments } from '../src/modules/community/application/list-article-comments.use-case.js';
import {
  GetCommentThread,
  ListCommentReplies,
} from '../src/modules/community/application/list-comment-replies.use-case.js';
import { ListHubDiscussions } from '../src/modules/community/application/list-hub-discussions.use-case.js';
import {
  ListModerationActions,
  ListModerationQueue,
  ModerateComment,
  ResolveModerationReport,
} from '../src/modules/community/application/moderation.use-cases.js';
import { ReportComment } from '../src/modules/community/application/report-comment.use-case.js';
import { COMMENT_MAX_LENGTH } from '../src/modules/community/domain/discussion.entity.js';
import { InMemoryCommentRateLimiter } from '../src/modules/community/infrastructure/comment-rate-limiter.service.js';
import { InMemoryCommunityRepository } from '../src/modules/community/infrastructure/in-memory-comment.repository.js';

function createFixture() {
  let currentNowMs = 1_767_000_000_000;
  const repo = new InMemoryCommunityRepository();
  const limiter = new InMemoryCommentRateLimiter(5, 60, () => currentNowMs);

  const memberA: AuthenticatedAccount = {
    id: 'usr_member_a',
    displayName: 'Ana Membro',
    email: 'ana@privado.local',
    emailVerified: true,
    roles: ['member'],
  };
  const memberB: AuthenticatedAccount = {
    id: 'usr_member_b',
    displayName: 'Bruno Leitor',
    email: 'bruno@privado.local',
    emailVerified: true,
    roles: ['member'],
  };
  const mod1: AuthenticatedAccount = {
    id: 'usr_mod_1',
    displayName: 'Clara Mod 1',
    email: 'clara1@privado.local',
    emailVerified: true,
    roles: ['member', 'moderator'],
  };
  const mod2: AuthenticatedAccount = {
    id: 'usr_mod_2',
    displayName: 'Diego Mod 2',
    email: 'diego2@privado.local',
    emailVerified: true,
    roles: ['member', 'moderator'],
  };

  repo.registerUserDisplayName(memberA.id, memberA.displayName);
  repo.registerUserDisplayName(memberB.id, memberB.displayName);
  repo.registerUserDisplayName(mod1.id, mod1.displayName);
  repo.registerUserDisplayName(mod2.id, mod2.displayName);

  return {
    repo,
    limiter,
    advanceSeconds: (sec: number) => {
      currentNowMs += sec * 1000;
    },
    memberA,
    memberB,
    mod1,
    mod2,
    createComment: new CreateComment(repo, limiter),
    editComment: new EditComment(repo),
    listComments: new ListArticleComments(repo),
    listReplies: new ListCommentReplies(repo),
    getThread: new GetCommentThread(repo),
    listHub: new ListHubDiscussions(repo),
    reportComment: new ReportComment(repo),
    listQueue: new ListModerationQueue(repo),
    resolveReport: new ResolveModerationReport(repo),
    moderateComment: new ModerateComment(repo),
    listActions: new ListModerationActions(repo),
  };
}

describe('Etapa 14 — Orbyze Hub e Moderação (regras puras e T1, T2, T3)', () => {
  it('T1: raiz com 4 respostas exibe prévia de 3 + cursor para a 4ª e bloqueia resposta à resposta com 422', async () => {
    const fx = createFixture();
    const rootRes = await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      body: 'Onde está o prazo de Bia na ata original?',
      idempotencyKey: 'idem-root-0001',
    });
    expect(rootRes.created).toBe(true);
    const rootId = rootRes.comment.id;

    // 4 respostas válidas alternando contas
    const r1 = await fx.createComment.execute({
      actor: fx.memberB,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      parentId: rootId,
      body: 'Resposta 1: na primeira frase só consta preparar a proposta.',
    });
    await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      parentId: rootId,
      body: 'Resposta 2: sexta-feira pertence apenas à revisão do orçamento.',
    });
    await fx.createComment.execute({
      actor: fx.memberB,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      parentId: rootId,
      body: 'Resposta 3: por isso o prazo deve ser marcado como a definir.',
    });
    const r4 = await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      parentId: rootId,
      body: 'Resposta 4: testei com delimitadores e funcionou.',
    });

    const page = await fx.listComments.execute({
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      limit: 20,
    });
    expect(page.visibleCount).toBe(5);
    expect(page.threads).toHaveLength(1);
    const thread = page.threads[0]!;
    expect(thread.repliesPreview).toHaveLength(3);
    expect(thread.replyCount).toBe(4);
    expect(thread.hasMoreReplies).toBe(true);
    expect(thread.nextRepliesCursor).toBeTruthy();

    // Paginação própria busca a 4ª resposta sem repetir as 3 primeiras
    const remaining = await fx.listReplies.execute({
      commentId: rootId,
      cursor: thread.nextRepliesCursor,
      limit: 10,
    });
    expect(remaining.items).toHaveLength(1);
    expect(remaining.items[0]?.id).toBe(r4.comment.id);

    // Tentativa de resposta a uma resposta -> 422
    await expect(
      fx.createComment.execute({
        actor: fx.memberA,
        articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
        parentId: r1.comment.id,
        body: 'Tentativa de 2o nivel',
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'REPLY_TO_REPLY_NOT_ALLOWED',
    });
  });

  it('T2: ocultar raiz retira texto e autor do Hub, artigo e rota direta, mantendo as 4 respostas válidas e totais consistentes', async () => {
    const fx = createFixture();
    const rootRes = await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      body: 'Texto raiz sensível que precisa ser ocultado.',
    });
    const rootId = rootRes.comment.id;

    for (let i = 1; i <= 4; i += 1) {
      await fx.createComment.execute({
        actor: fx.memberB,
        articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
        parentId: rootId,
        body: `Resposta válida número ${i}.`,
      });
    }

    const report = await fx.reportComment.execute({
      actor: fx.memberB,
      commentId: rootId,
      reason: 'spam',
    });

    await fx.resolveReport.execute({
      moderator: fx.mod1,
      reportId: report.id,
      action: 'hide',
      reason: 'Conteúdo inadequado ocultado pela moderação.',
      version: 1,
      requestId: 'req-mod-t2',
    });

    // 1. Consulta artigo: raiz sem corpo e sem autor, 4 respostas válidas intactas, total = 4
    const articleComments = await fx.listComments.execute({
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
    });
    expect(articleComments.visibleCount).toBe(4);
    expect(articleComments.threads).toHaveLength(1);
    const thread = articleComments.threads[0]!;
    expect(thread.id).toBe(rootId);
    expect(thread.status).toBe('HIDDEN');
    expect(thread.body).toBeNull();
    expect(thread.author).toBeNull();
    expect(thread.replyCount).toBe(4);
    expect(thread.repliesPreview).toHaveLength(3);

    // 2. Consulta direta do comentário oculto: corpo e autor omitidos, respostas intactas
    const direct = await fx.getThread.execute(rootId);
    expect(direct.comment.body).toBeNull();
    expect(direct.comment.author).toBeNull();
    expect(direct.thread.replyCount).toBe(4);

    // 3. Consulta Hub: prévia e contador refletem apenas as 4 respostas visíveis
    const hub = await fx.listHub.execute({});
    const discussion = hub.items.find((d) => d.articleSlug === 'como-conferir-uma-ata-com-ia');
    expect(discussion?.visibleCommentCount).toBe(4);
    expect(discussion?.latestComment?.bodyPreview).toContain('Resposta válida número 4');
    expect(discussion?.latestComment?.bodyPreview).not.toContain('Texto raiz sensível');
    expect(discussion?.latestComment?.authorDisplayName).toBe('Bruno Leitor');

    // 4. Impede resposta ao comentário oculto
    await expect(
      fx.createComment.execute({
        actor: fx.memberB,
        articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
        parentId: rootId,
        body: 'Nova resposta em raiz oculta',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'COMMENT_HIDDEN' });

    // 5. Restaurar exige nova justificativa (>= 5 chars)
    await expect(
      fx.moderateComment.execute({
        moderator: fx.mod1,
        commentId: rootId,
        action: 'restore',
        reason: 'ok',
        version: 2,
        requestId: 'req-restore-invalid',
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    const restored = await fx.moderateComment.execute({
      moderator: fx.mod1,
      commentId: rootId,
      action: 'restore',
      reason: 'Autor ajustou o contexto e revisão confirmou adequação.',
      version: 2,
      requestId: 'req-restore-ok',
    });
    expect(restored.commentStatus).toBe('VISIBLE');
    expect(restored.commentVersion).toBe(3);

    // 6. Auditoria preserva quem decidiu e motivo sem replicar corpo do comentário
    const audit = await fx.listActions.execute({ commentId: rootId });
    expect(audit.items).toHaveLength(2);
    expect(JSON.stringify(audit.items)).not.toContain('Texto raiz sensível');
    expect(JSON.stringify(audit.items)).not.toContain(fx.memberB.id);
  });

  it('T3: dois moderadores com decisões concorrentes gera 1 sucesso e 1 conflito 409; 6ª postagem no minuto retorna 429 + tempo', async () => {
    const fx = createFixture();
    const target = await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'o-que-muda-com-busca-por-fontes',
      body: 'Comentário com duas denúncias independentes.',
    });

    // Duas pessoas podem denunciar o mesmo item independentemente; repetição aberta da mesma falha com 409
    const repA = await fx.reportComment.execute({
      actor: fx.memberA,
      commentId: target.comment.id,
      reason: 'other',
    });
    await expect(
      fx.reportComment.execute({
        actor: fx.memberA,
        commentId: target.comment.id,
        reason: 'spam',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'REPORT_ALREADY_OPEN' });

    const repB = await fx.reportComment.execute({
      actor: fx.memberB,
      commentId: target.comment.id,
      reason: 'offensive',
    });

    const firstDecision = await fx.resolveReport.execute({
      moderator: fx.mod1,
      reportId: repA.id,
      action: 'hide',
      reason: 'Violação de convivência confirmada.',
      version: 1,
      requestId: 'req-mod-1',
    });
    expect(firstDecision.closedReportCount).toBe(2);

    // Mod 2 tenta decidir o segundo caso referente à mesma versão -> 409
    await expect(
      fx.resolveReport.execute({
        moderator: fx.mod2,
        reportId: repB.id,
        action: 'keep',
        reason: 'Concordo com o texto.',
        version: 1,
        requestId: 'req-mod-2',
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    // Testando limite de 5 publicações por minuto por conta (memberB fez 0 comentários até aqui)
    for (let i = 1; i <= 5; i += 1) {
      const created = await fx.createComment.execute({
        actor: fx.memberB,
        articleIdOrSlug: 'quando-consultar-um-manual-com-rag',
        body: `Publicação válida ${i} dentro do minuto.`,
        idempotencyKey: `idem-rl-000${i}`,
      });
      expect(created.created).toBe(true);
    }

    // Retentativa idempotente com a mesma chave NÃO duplica e NÃO é bloqueada pelo rate limit
    const retryExisting = await fx.createComment.execute({
      actor: fx.memberB,
      articleIdOrSlug: 'quando-consultar-um-manual-com-rag',
      body: 'Publicação válida 1 dentro do minuto.',
      idempotencyKey: 'idem-rl-0001',
    });
    expect(retryExisting.created).toBe(false);

    // 6ª postagem nova dentro do minuto -> 429 com retryAfterSeconds
    let captured429: unknown;
    try {
      await fx.createComment.execute({
        actor: fx.memberB,
        articleIdOrSlug: 'quando-consultar-um-manual-com-rag',
        body: 'Sexta publicação no mesmo minuto.',
        idempotencyKey: 'idem-rl-0006',
      });
    } catch (err) {
      captured429 = err;
    }
    expect(captured429).toBeInstanceOf(ApiDomainError);
    expect((captured429 as ApiDomainError).statusCode).toBe(429);
    expect((captured429 as ApiDomainError).code).toBe('RATE_LIMIT_EXCEEDED');
    expect((captured429 as ApiDomainError).retryAfterSeconds).toBeGreaterThan(0);

    // Após 61s a janela libera novamente
    fx.advanceSeconds(61);
    const afterWait = await fx.createComment.execute({
      actor: fx.memberB,
      articleIdOrSlug: 'quando-consultar-um-manual-com-rag',
      body: 'Sexta publicação após intervalo.',
    });
    expect(afterWait.created).toBe(true);
  });

  it('valida limites de caracteres, bloqueio de edição por terceiros, omissão de e-mail e remoção de artigo arquivado', async () => {
    const fx = createFixture();
    await expect(
      fx.createComment.execute({
        actor: fx.memberA,
        articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
        body: '   a   ',
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      fx.createComment.execute({
        actor: fx.memberA,
        articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
        body: 'x'.repeat(COMMENT_MAX_LENGTH + 1),
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    const created = await fx.createComment.execute({
      actor: fx.memberA,
      articleIdOrSlug: 'como-conferir-uma-ata-com-ia',
      body: 'Texto inicial para validação de edição.',
    });
    expect(created.comment.author?.displayName).toBe('Ana Membro');
    expect(JSON.stringify(created.comment)).not.toContain('ana@privado.local');

    // Terceiro não pode editar
    await expect(
      fx.editComment.execute({
        actor: fx.memberB,
        commentId: created.comment.id,
        body: 'Tentativa indevida de terceiro.',
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    // Próprio autor pode editar e incrementa versão
    const edited = await fx.editComment.execute({
      actor: fx.memberA,
      commentId: created.comment.id,
      body: 'Texto ajustado pela autora.',
    });
    expect(edited.version).toBe(2);
    expect(edited.editedAt).toBeTruthy();

    // Arquivar artigo remove da listagem do Hub
    fx.repo.archiveArticleBySlug('como-conferir-uma-ata-com-ia');
    const hubAfterArchive = await fx.listHub.execute({});
    expect(
      hubAfterArchive.items.some((i) => i.articleSlug === 'como-conferir-uma-ata-com-ia'),
    ).toBe(false);
  });
});

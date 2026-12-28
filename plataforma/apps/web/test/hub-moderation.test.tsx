import * as React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  CurrentUserProfile,
  ModerationActionAudit,
  ModerationQueueItem,
  PublicCommentThread,
} from '@orbyze/contracts';
import { AdminModerationDashboard } from '@/components/admin/AdminModerationDashboard';
import { RadarCommentsSection } from '@/components/hub/RadarCommentsSection';
import { buildHubCommentPermalink } from '@/lib/hub-helpers';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const VERIFIED_MEMBER: CurrentUserProfile = {
  id: 'usr_m1',
  displayName: 'Ana Membro',
  roles: ['member'],
  emailVerified: true,
  emailMasked: 'a***@exemplo.com',
};

describe('Etapa 14 — Componentes do Orbyze Hub e Moderação', () => {
  it('gera permalink direto de comentário e preserva retorno no login para visitante', () => {
    expect(buildHubCommentPermalink('como-conferir-uma-ata-com-ia', 'cmt_123')).toBe(
      '/radar/como-conferir-uma-ata-com-ia?comment=cmt_123#cmt_123',
    );

    render(
      <RadarCommentsSection
        articleId="cnt_1"
        articleSlug="como-conferir-uma-ata-com-ia"
        currentProfile={null}
        initialThreads={[]}
        initialVisibleCount={0}
        initialNextCursor={null}
      />,
    );

    const loginLink = screen.getByRole('link', { name: /Entre para comentar/i });
    expect(loginLink.getAttribute('href')).toBe(
      '/entrar?returnTo=%2Fradar%2Fcomo-conferir-uma-ata-com-ia%23hub-discussao',
    );
  });

  it('T1 & T2 na UI: exibe marcador de remoção quando raiz está HIDDEN preservando as 3 prévias e carregando a 4ª resposta', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          parentCommentId: 'cmt_root',
          articleId: 'cnt_1',
          items: [
            {
              id: 'cmt_r4',
              articleId: 'cnt_1',
              parentId: 'cmt_root',
              status: 'VISIBLE',
              body: 'Quarta resposta carregada sob demanda.',
              version: 1,
              author: { id: 'usr_m2', displayName: 'Bruno Leitor' },
              editedAt: null,
              createdAt: '2026-12-27T18:04:00.000Z',
            },
          ],
          nextCursor: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const hiddenRootWithFourReplies: PublicCommentThread = {
      id: 'cmt_root',
      articleId: 'cnt_1',
      parentId: null,
      status: 'HIDDEN',
      body: null,
      version: 2,
      author: null,
      editedAt: null,
      createdAt: '2026-12-27T18:00:00.000Z',
      replyCount: 4,
      hasMoreReplies: true,
      nextRepliesCursor: 'cur-replies-3',
      repliesPreview: [1, 2, 3].map((n) => ({
        id: `cmt_r${n}`,
        articleId: 'cnt_1',
        parentId: 'cmt_root',
        status: 'VISIBLE',
        body: `Resposta válida ${n}`,
        version: 1,
        author: { id: 'usr_m2', displayName: 'Bruno Leitor' },
        editedAt: null,
        createdAt: `2026-12-27T18:0${n}:00.000Z`,
      })),
    };

    render(
      <RadarCommentsSection
        articleId="cnt_1"
        articleSlug="como-conferir-uma-ata-com-ia"
        currentProfile={VERIFIED_MEMBER}
        initialThreads={[hiddenRootWithFourReplies]}
        initialVisibleCount={4}
        initialNextCursor={null}
      />,
    );

    expect(screen.getByTestId('hidden-comment-marker').textContent).toMatch(
      /Comentário removido pela moderação/i,
    );
    expect(screen.getByTestId('hub-visible-count').textContent).toContain('4');
    expect(screen.getAllByTestId('hub-comment-reply')).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: /Ver todas \(4\)/i }));

    await waitFor(() => {
      expect(screen.getAllByTestId('hub-comment-reply')).toHaveLength(4);
    });
    expect(screen.getByText('Quarta resposta carregada sob demanda.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('T3 na UI: exibe aviso e tempo de espera ao receber HTTP 429', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Limite de 5 publicações por minuto atingido.',
          requestId: 'req-429',
          retryAfterSeconds: 42,
        }),
        { status: 429, headers: { 'content-type': 'application/json', 'retry-after': '42' } },
      ),
    );

    render(
      <RadarCommentsSection
        articleId="cnt_1"
        articleSlug="como-conferir-uma-ata-com-ia"
        currentProfile={VERIFIED_MEMBER}
        initialThreads={[]}
        initialVisibleCount={0}
        initialNextCursor={null}
      />,
    );

    await user.type(screen.getByLabelText(/Comentar como/i), 'Sexta mensagem de teste');
    await user.click(screen.getByRole('button', { name: /Publicar comentário/i }));

    await waitFor(() => {
      expect(screen.getByText(/Limite de publicações atingido/i)).toBeTruthy();
    });
    const cooldownBtn = screen.getByRole('button', { name: /Aguarde \d+s/i }) as HTMLButtonElement;
    expect(cooldownBtn.disabled).toBe(true);
  });

  it('AdminModerationDashboard exibe motivo da última ação e auditoria privada sem denunciante', () => {
    const sampleQueue: ModerationQueueItem[] = [
      {
        id: 'rep_1',
        commentId: 'cmt_9',
        reason: 'spam',
        details: null,
        status: 'ACTIONED',
        commentVersion: 1,
        currentCommentVersion: 2,
        commentStatus: 'HIDDEN',
        commentBodyExcerpt: 'Oferta repetida sem relação com o artigo.',
        commentAuthorDisplayName: 'Conta Teste',
        articleId: 'cnt_1',
        articleSlug: 'como-conferir-uma-ata-com-ia',
        articleTitle: 'Como conferir uma ata resumida por IA sem inventar prazos',
        openReportCount: 0,
        reporterUserId: 'usr_rep',
        reporterDisplayName: 'Denunciante Privado',
        lastModerationAction: {
          id: 'mod_1',
          action: 'hide',
          reason: 'Publicidade repetida fora do tema.',
          moderatorDisplayName: 'Clara Mod',
          createdAt: '2026-12-27T18:10:00.000Z',
        },
        createdAt: '2026-12-27T18:00:00.000Z',
        resolvedAt: '2026-12-27T18:10:00.000Z',
      },
    ];

    const sampleAudit: ModerationActionAudit[] = [
      {
        id: 'mod_1',
        commentId: 'cmt_9',
        reportId: 'rep_1',
        moderatorUserId: 'usr_mod',
        moderatorDisplayName: 'Clara Mod',
        action: 'hide',
        reason: 'Publicidade repetida fora do tema.',
        previousStatus: 'VISIBLE',
        newStatus: 'HIDDEN',
        targetVersion: 1,
        newVersion: 2,
        requestId: 'req-audit-1',
        createdAt: '2026-12-27T18:10:00.000Z',
      },
    ];

    render(
      <AdminModerationDashboard
        initialReports={sampleQueue}
        initialActions={sampleAudit}
        initialError={null}
      />,
    );

    expect(screen.getByTestId('last-moderation-reason').textContent).toMatch(
      /Publicidade repetida fora do tema/i,
    );
    expect(screen.getByRole('button', { name: /Restaurar comentário/i })).toBeTruthy();
    expect(screen.getByText(/Registro de auditoria/i)).toBeTruthy();
  });
});

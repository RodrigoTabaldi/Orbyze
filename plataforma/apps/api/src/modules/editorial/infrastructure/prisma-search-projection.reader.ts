import { Inject, Injectable } from '@nestjs/common';
import { ContentKind, ContentStatus } from '@prisma/client';
import { PrismaReadService } from '../../../database/prisma.service.js';

export interface PublicSearchProjectionItem {
  readonly contentId: string;
  readonly kind: ContentKind;
  readonly slug: string;
  readonly topicSlug: string | null;
  readonly revisionId: string;
  readonly revisionNumber: number;
  readonly title: string;
  readonly summary: string | null;
  readonly publishedAt: string | null;
}

/**
 * Leitor público da projeção de busca.
 * Sempre filtra o estado real `content.status = PUBLISHED` na leitura, garantindo que
 * conteúdos arquivados desapareçam imediatamente mesmo se a projeção estiver atrasada.
 */
@Injectable()
export class PrismaSearchProjectionReader {
  constructor(
    @Inject(PrismaReadService)
    private readonly prisma: PrismaReadService,
  ) {}

  async listPublicEntries(options?: {
    kind?: ContentKind;
    query?: string;
  }): Promise<PublicSearchProjectionItem[]> {
    const q = options?.query?.trim();
    const rows = await this.prisma.searchProjection.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        ...(options?.kind ? { kind: options.kind } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { summary: { contains: q, mode: 'insensitive' } },
                { bodyText: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
        // Filtro defensivo no estado real do conteúdo mesmo com projeção atrasada
        content: {
          status: ContentStatus.PUBLISHED,
          publishedRevisionId: { not: null },
        },
      },
      select: {
        contentId: true,
        kind: true,
        slug: true,
        topicSlug: true,
        revisionId: true,
        revisionNumber: true,
        title: true,
        summary: true,
        publishedAt: true,
      },
      orderBy: [{ publishedAt: 'desc' }, { contentId: 'desc' }],
    });

    return rows.map((row) => ({
      contentId: row.contentId,
      kind: row.kind,
      slug: row.slug,
      topicSlug: row.topicSlug,
      revisionId: row.revisionId,
      revisionNumber: row.revisionNumber,
      title: row.title,
      summary: row.summary,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    }));
  }
}

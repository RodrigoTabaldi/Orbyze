import { ContentStatus, type PrismaClient } from '@prisma/client';

export interface PromoteRevisionInput {
  readonly contentId: string;
  readonly revisionId: string;
  readonly publishedAt?: Date;
}

export interface PromoteRevisionResult {
  readonly contentId: string;
  readonly publishedRevisionId: string;
  readonly status: ContentStatus;
  readonly publishedAt: Date;
}

/**
 * Promove uma revisão existente para publicação vigente dentro de uma transação única.
 * Preserva integralmente revisões anteriores e qualquer histórico de aprendizagem associado.
 */
export async function promoteContentRevision(
  prisma: PrismaClient,
  input: PromoteRevisionInput,
): Promise<PromoteRevisionResult> {
  return prisma.$transaction(async (tx) => {
    const revision = await tx.contentRevision.findUnique({
      where: { id: input.revisionId },
      select: { id: true, contentId: true },
    });

    if (!revision) {
      throw new Error(`Revisão "${input.revisionId}" não encontrada.`);
    }

    if (revision.contentId !== input.contentId) {
      throw new Error(
        `A revisão "${input.revisionId}" não pertence ao conteúdo "${input.contentId}".`,
      );
    }

    const current = await tx.content.findUnique({
      where: { id: input.contentId },
      select: { id: true, draftRevisionId: true, publishedAt: true },
    });

    if (!current) {
      throw new Error(`Conteúdo "${input.contentId}" não encontrado.`);
    }

    const publishedAt = input.publishedAt ?? current.publishedAt ?? new Date();

    const updated = await tx.content.update({
      where: { id: input.contentId },
      data: {
        status: ContentStatus.PUBLISHED,
        publishedRevisionId: input.revisionId,
        publishedAt,
        ...(current.draftRevisionId === input.revisionId ? { draftRevisionId: null } : {}),
      },
      select: {
        id: true,
        publishedRevisionId: true,
        status: true,
        publishedAt: true,
      },
    });

    return {
      contentId: updated.id,
      publishedRevisionId: updated.publishedRevisionId!,
      status: updated.status,
      publishedAt: updated.publishedAt!,
    };
  });
}

/**
 * Projeção pública segura para revisões de exercício (NUNCA inclui answerKey).
 */
export const PUBLIC_EXERCISE_REVISION_SELECT = {
  revisionId: true,
  promptMarkdown: true,
  sourceExcerpt: true,
  optionsJson: true,
  hintText: true,
  difficulty: true,
  revision: {
    select: {
      id: true,
      contentId: true,
      number: true,
      title: true,
      summary: true,
      createdAt: true,
    },
  },
} as const;

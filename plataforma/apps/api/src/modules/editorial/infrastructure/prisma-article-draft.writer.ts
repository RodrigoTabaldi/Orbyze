import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  ContentKind,
  ContentOrigin,
  ContentStatus,
  EditorialRevisionState,
  type Prisma,
} from '@prisma/client';
import { ApiDomainError } from '../../../common/api-error.js';
import { PrismaService } from '../../../database/prisma.service.js';
import type {
  ArticleDraftWriter,
  CreateArticleDraftRecordInput,
  CreatedArticleDraft,
} from '../application/article-draft-writer.port.js';
import { createEmptyTiptapDocument } from '../domain/tiptap-document.js';

@Injectable()
export class PrismaArticleDraftWriter implements ArticleDraftWriter {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async createDraft(input: CreateArticleDraftRecordInput): Promise<CreatedArticleDraft> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.content.findUnique({
        where: {
          kind_slug: {
            kind: ContentKind.ARTICLE,
            slug: input.slug,
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw new ApiDomainError({
          code: 'ARTICLE_SLUG_CONFLICT',
          message: 'Já existe um artigo cadastrado com este slug.',
          statusCode: 409,
          details: [{ field: 'slug', message: 'Escolha um slug único.' }],
        });
      }

      let topicId: string | null = null;
      let resolvedTopicSlug: string | null = null;
      if (input.topicSlug) {
        const topic = await tx.topic.findUnique({
          where: { slug: input.topicSlug },
          select: { id: true, slug: true },
        });
        if (!topic) {
          throw new ApiDomainError({
            code: 'INVALID_INPUT',
            message: 'Tema informado não encontrado.',
            statusCode: 400,
            details: [{ field: 'topic', message: 'Informe um tema cadastrado.' }],
          });
        }
        topicId = topic.id;
        resolvedTopicSlug = topic.slug;
      }

      const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
      const contentId = `art_${suffix}`;
      const revisionId = `rev_${suffix}_1`;

      const content = await tx.content.create({
        data: {
          id: contentId,
          kind: ContentKind.ARTICLE,
          slug: input.slug,
          topicId,
          status: ContentStatus.DRAFT,
          currentVersion: 1,
          origin: ContentOrigin.EDITORIAL,
        },
      });

      await tx.contentRevision.create({
        data: {
          id: revisionId,
          contentId,
          number: 1,
          editorialState: EditorialRevisionState.DRAFT,
          authorId: input.authorId,
          title: input.title,
          summary: input.summary,
          wordCount: 0,
          documentJson: createEmptyTiptapDocument() as unknown as Prisma.InputJsonValue,
          data: {
            editorialState: 'DRAFT',
          },
        },
      });

      await tx.articleRevision.create({
        data: {
          revisionId,
          bodyMarkdown: '',
          sourcesJson: [],
          readingMinutes: null,
          authorName: input.authorName,
          isFictional: false,
        },
      });

      await tx.content.update({
        where: { id: contentId },
        data: {
          draftRevisionId: revisionId,
        },
      });

      await tx.editorialTransition.create({
        data: {
          id: `etr_${suffix}`,
          contentId,
          revisionId,
          revisionNumber: 1,
          fromState: null,
          toState: EditorialRevisionState.DRAFT,
          action: 'CREATE_DRAFT',
          actorUserId: input.authorId,
          actorName: input.authorName,
          comment: 'Rascunho de artigo criado via POST /api/v1/admin/articles.',
        },
      });

      return {
        id: content.id,
        revisionId,
        slug: content.slug,
        title: input.title,
        summary: input.summary,
        topic: resolvedTopicSlug,
        status: 'DRAFT',
        createdAt: content.createdAt.toISOString(),
      };
    });
  }
}

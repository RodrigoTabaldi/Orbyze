import crypto from 'node:crypto';
import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  ContentStatus,
  EditorialDeliveryStatus,
  EditorialEventStatus,
  EditorialEventType,
  type PrismaClient,
} from '@prisma/client';
import { QUEUE_NAMES } from '@orbyze/contracts/queues';
import { PrismaService } from '../../../database/prisma.service.js';
import { RuntimeDependenciesService } from '../../../health/dependencies.service.js';
import {
  WEB_REVALIDATION_PORT_TOKEN,
  type EditorialEventProcessor,
  type EditorialEventRecord,
  type ProcessEventsResult,
  type WebRevalidationPort,
} from '../application/editorial-admin.port.js';
import type { EditorialContentKind } from '../domain/editorial-state-machine.js';
import {
  extractPlainTextFromDocument,
  validateAndSanitizeTiptapDocument,
} from '../domain/tiptap-document.js';

export const EDITORIAL_DELIVERY_TARGETS = ['search_projection', 'web_revalidation'] as const;
export type EditorialDeliveryTarget = (typeof EDITORIAL_DELIVERY_TARGETS)[number];

/**
 * Executa o processamento idempotente de eventos duráveis do fluxo editorial.
 * Pode ser invocado pelo NestJS ou diretamente por scripts CLI (`pnpm editorial:process-events`).
 */
export async function processEditorialOutboxEvents(
  prisma: PrismaClient,
  revalidationPort: WebRevalidationPort,
  options: {
    eventId?: string;
    includeFailed?: boolean;
    limit?: number;
  } = {},
): Promise<ProcessEventsResult> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const statuses: EditorialEventStatus[] = options.eventId
    ? [EditorialEventStatus.PENDING, EditorialEventStatus.FAILED, EditorialEventStatus.PROCESSED]
    : options.includeFailed
      ? [EditorialEventStatus.PENDING, EditorialEventStatus.FAILED]
      : [EditorialEventStatus.PENDING];

  const events = await prisma.editorialEvent.findMany({
    where: {
      ...(options.eventId ? { id: options.eventId } : {}),
      status: { in: statuses },
    },
    include: {
      deliveries: true,
      content: {
        include: {
          topic: { select: { slug: true } },
          publishedRevision: {
            include: {
              articleDetail: true,
              conceptDetail: true,
              guideDetail: true,
              exerciseDetail: true,
              toolDetail: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });

  let processedEvents = 0;
  let failedEvents = 0;
  let targetExecutions = 0;
  let skippedAlreadyDelivered = 0;
  const resultRecords: EditorialEventRecord[] = [];

  for (const event of events) {
    let eventHasFailure = false;
    let lastEventError: string | null = null;

    for (const target of EDITORIAL_DELIVERY_TARGETS) {
      const existingDelivery = await prisma.editorialEventDelivery.findUnique({
        where: {
          eventId_target: {
            eventId: event.id,
            target,
          },
        },
      });

      if (existingDelivery && existingDelivery.status === EditorialDeliveryStatus.SUCCEEDED) {
        skippedAlreadyDelivered += 1;
        continue;
      }

      const deliveryId =
        existingDelivery?.id ?? `del_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;

      if (!existingDelivery) {
        await prisma.editorialEventDelivery.create({
          data: {
            id: deliveryId,
            eventId: event.id,
            target,
            status: EditorialDeliveryStatus.PENDING,
            attempts: 0,
            executedCount: 0,
          },
        });
      }

      try {
        if (target === 'search_projection') {
          await applySearchProjectionUpdate(prisma, event);
        } else if (target === 'web_revalidation') {
          await revalidationPort.revalidateContent({
            eventId: event.id,
            eventType: event.eventType,
            contentId: event.contentId,
            kind: event.content.kind as EditorialContentKind,
            slug: event.content.slug,
          });
        }

        await prisma.editorialEventDelivery.update({
          where: { id: deliveryId },
          data: {
            status: EditorialDeliveryStatus.SUCCEEDED,
            attempts: { increment: 1 },
            executedCount: { increment: 1 },
            lastError: null,
            completedAt: new Date(),
          },
        });
        targetExecutions += 1;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Erro desconhecido ao processar destino.';
        eventHasFailure = true;
        lastEventError = `${target}: ${message}`;

        await prisma.editorialEventDelivery.update({
          where: { id: deliveryId },
          data: {
            status: EditorialDeliveryStatus.FAILED,
            attempts: { increment: 1 },
            lastError: message.slice(0, 500),
          },
        });
      }
    }

    const updatedEvent = await prisma.editorialEvent.update({
      where: { id: event.id },
      data: eventHasFailure
        ? {
            status: EditorialEventStatus.FAILED,
            attempts: { increment: 1 },
            lastError: lastEventError,
          }
        : {
            status: EditorialEventStatus.PROCESSED,
            attempts: { increment: 1 },
            lastError: null,
            processedAt: event.processedAt ?? new Date(),
          },
      include: {
        deliveries: {
          orderBy: { target: 'asc' },
        },
      },
    });

    if (eventHasFailure) {
      failedEvents += 1;
    } else {
      processedEvents += 1;
    }

    resultRecords.push({
      id: updatedEvent.id,
      eventType: updatedEvent.eventType,
      contentId: updatedEvent.contentId,
      revisionId: updatedEvent.revisionId,
      revisionNumber: updatedEvent.revisionNumber,
      status: updatedEvent.status,
      attempts: updatedEvent.attempts,
      lastError: updatedEvent.lastError,
      createdAt: updatedEvent.createdAt.toISOString(),
      processedAt: updatedEvent.processedAt ? updatedEvent.processedAt.toISOString() : null,
      deliveries: updatedEvent.deliveries.map((d) => ({
        target: d.target,
        status: d.status,
        attempts: d.attempts,
        executedCount: d.executedCount,
        lastError: d.lastError,
        completedAt: d.completedAt ? d.completedAt.toISOString() : null,
      })),
    });
  }

  return {
    scanned: events.length,
    processedEvents,
    failedEvents,
    targetExecutions,
    skippedAlreadyDelivered,
    events: resultRecords,
  };
}

async function applySearchProjectionUpdate(
  prisma: PrismaClient,
  event: {
    id: string;
    eventType: EditorialEventType;
    contentId: string;
    revisionId: string | null;
    revisionNumber: number;
    content: {
      id: string;
      kind: 'ARTICLE' | 'CONCEPT' | 'GUIDE' | 'EXERCISE' | 'TOOL';
      slug: string;
      status: ContentStatus;
      publishedAt: Date | null;
      topic: { slug: string } | null;
      publishedRevision: {
        id: string;
        number: number;
        title: string;
        summary: string | null;
        documentJson: unknown;
        articleDetail: { bodyMarkdown: string } | null;
        conceptDetail: {
          definitionBeginner: string;
          definitionPro: string;
          exampleMarkdown: string;
        } | null;
        guideDetail: { objective: string; deliverable: string } | null;
        exerciseDetail: { promptMarkdown: string } | null;
        toolDetail: { vendor: string; pricingModel: string } | null;
      } | null;
    };
  },
): Promise<void> {
  const { content } = event;

  if (
    event.eventType === EditorialEventType.ContentArchived ||
    content.status === ContentStatus.ARCHIVED ||
    !content.publishedRevision
  ) {
    await prisma.searchProjection.updateMany({
      where: { contentId: content.id },
      data: {
        status: ContentStatus.ARCHIVED,
        lastEventId: event.id,
      },
    });
    return;
  }

  const rev = content.publishedRevision;
  const existingProjection = await prisma.searchProjection.findUnique({
    where: { contentId: content.id },
    select: { revisionNumber: true, lastEventId: true },
  });

  // Proteção contra evento fora de ordem (não regredir revisão mais nova na projeção)
  if (
    existingProjection &&
    existingProjection.revisionNumber > rev.number &&
    existingProjection.lastEventId !== event.id
  ) {
    return;
  }

  let bodyText = '';
  if (rev.documentJson) {
    const validated = validateAndSanitizeTiptapDocument(rev.documentJson);
    if (validated.ok) {
      bodyText = extractPlainTextFromDocument(validated.document);
    }
  }
  if (!bodyText) {
    if (rev.articleDetail) {
      bodyText = rev.articleDetail.bodyMarkdown;
    } else if (rev.conceptDetail) {
      bodyText = [
        rev.conceptDetail.definitionBeginner,
        rev.conceptDetail.definitionPro,
        rev.conceptDetail.exampleMarkdown,
      ].join('\n');
    } else if (rev.guideDetail) {
      bodyText = `${rev.guideDetail.objective}\n${rev.guideDetail.deliverable}`;
    } else if (rev.exerciseDetail) {
      // NUNCA inclui gabarito privado na projeção de busca!
      bodyText = rev.exerciseDetail.promptMarkdown;
    } else if (rev.toolDetail) {
      bodyText = `${rev.toolDetail.vendor} ${rev.toolDetail.pricingModel}`;
    }
  }

  await prisma.searchProjection.upsert({
    where: { contentId: content.id },
    create: {
      contentId: content.id,
      kind: content.kind,
      slug: content.slug,
      topicSlug: content.topic?.slug ?? null,
      revisionId: rev.id,
      revisionNumber: rev.number,
      title: rev.title,
      summary: rev.summary,
      bodyText,
      status: ContentStatus.PUBLISHED,
      publishedAt: content.publishedAt,
      lastEventId: event.id,
    },
    update: {
      slug: content.slug,
      topicSlug: content.topic?.slug ?? null,
      revisionId: rev.id,
      revisionNumber: rev.number,
      title: rev.title,
      summary: rev.summary,
      bodyText,
      status: ContentStatus.PUBLISHED,
      publishedAt: content.publishedAt,
      lastEventId: event.id,
    },
  });
}

@Injectable()
export class EditorialEventConsumerService implements EditorialEventProcessor {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(WEB_REVALIDATION_PORT_TOKEN)
    private readonly revalidationPort: WebRevalidationPort,
    @Optional()
    @Inject(RuntimeDependenciesService)
    private readonly dependencies?: RuntimeDependenciesService,
  ) {}

  async processPendingEvents(options?: {
    eventId?: string;
    includeFailed?: boolean;
    limit?: number;
  }): Promise<ProcessEventsResult> {
    return processEditorialOutboxEvents(this.prisma, this.revalidationPort, options);
  }

  async enqueueAfterCommit(
    eventId: string,
    contentId: string,
    revisionId: string | null,
  ): Promise<void> {
    if (!this.dependencies) {
      return;
    }
    try {
      await this.dependencies.enqueueJob(
        QUEUE_NAMES.CONTENT_INDEX,
        {
          contentId,
          revisionId: revisionId ?? eventId,
        },
        2000,
      );
    } catch {
      // Se Redis/fila estiver indisponível, o evento permanece durável em editorial_events (PENDING).
    }
  }
}

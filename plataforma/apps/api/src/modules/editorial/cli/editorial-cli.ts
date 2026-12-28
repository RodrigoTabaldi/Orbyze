import { ContentKind, ContentStatus, PrismaClient } from '@prisma/client';
import { loadApiEnv } from '../../../config/env.js';
import { processEditorialOutboxEventsWithLock } from '../infrastructure/editorial-event-consumer.service.js';
import { listEditorialPendenciesReport } from '../infrastructure/prisma-editorial.repository.js';
import { upsertSearchProjectionFromContent } from '../infrastructure/search-projection-writer.js';
import {
  HttpWebRevalidationAdapter,
  NoopWebRevalidationAdapter,
} from '../infrastructure/web-revalidation.adapter.js';

const SEARCHABLE_KINDS: ContentKind[] = [
  ContentKind.ARTICLE,
  ContentKind.CONCEPT,
  ContentKind.GUIDE,
  ContentKind.TOOL,
];

async function rebuildSearchProjections(prisma: PrismaClient): Promise<{
  totalPublished: number;
  updated: number;
  archivedOrStale: number;
}> {
  const contents = await prisma.content.findMany({
    where: {
      kind: { in: SEARCHABLE_KINDS },
      status: ContentStatus.PUBLISHED,
      publishedRevisionId: { not: null },
    },
    include: {
      topic: { select: { slug: true } },
      publishedRevision: {
        include: {
          articleDetail: { select: { bodyMarkdown: true } },
          conceptDetail: {
            select: {
              definitionBeginner: true,
              definitionPro: true,
              exampleMarkdown: true,
            },
          },
          guideDetail: { select: { objective: true, deliverable: true } },
          exerciseDetail: { select: { promptMarkdown: true } },
          toolDetail: { select: { vendor: true, pricingModel: true } },
        },
      },
    },
  });

  let updated = 0;
  for (const content of contents) {
    const status = await upsertSearchProjectionFromContent(prisma, content, null, {
      force: true,
    });
    if (status === 'updated') {
      updated += 1;
    }
  }

  const publishedIds = contents.map((c) => c.id);
  const archivedRes = await prisma.searchProjection.updateMany({
    where: {
      kind: { in: SEARCHABLE_KINDS },
      status: ContentStatus.PUBLISHED,
      ...(publishedIds.length > 0 ? { contentId: { notIn: publishedIds } } : {}),
    },
    data: {
      status: ContentStatus.ARCHIVED,
    },
  });

  return {
    totalPublished: contents.length,
    updated,
    archivedOrStale: archivedRes.count,
  };
}

async function verifySearchProjections(prisma: PrismaClient): Promise<{
  ok: boolean;
  publishedContents: number;
  indexedPublished: number;
  missingIds: string[];
  stalePublishedIds: string[];
  mismatchedRevisionIds: string[];
  missingVectorIds: string[];
}> {
  const published = await prisma.content.findMany({
    where: {
      kind: { in: SEARCHABLE_KINDS },
      status: ContentStatus.PUBLISHED,
      publishedRevisionId: { not: null },
    },
    select: {
      id: true,
      publishedRevisionId: true,
    },
  });

  const projections = await prisma.$queryRaw<
    Array<{
      content_id: string;
      status: string;
      revision_id: string;
      has_vector: boolean;
    }>
  >`
    SELECT
      "content_id",
      "status"::text AS "status",
      "revision_id",
      ("search_vector" IS NOT NULL) AS "has_vector"
    FROM "search_projections"
    WHERE "kind" IN ('ARTICLE'::"ContentKind", 'CONCEPT'::"ContentKind", 'GUIDE'::"ContentKind", 'TOOL'::"ContentKind")
  `;

  const projectionMap = new Map(projections.map((p) => [p.content_id, p]));
  const publishedMap = new Map(published.map((c) => [c.id, c.publishedRevisionId]));

  const missingIds: string[] = [];
  const mismatchedRevisionIds: string[] = [];
  const missingVectorIds: string[] = [];

  for (const item of published) {
    const proj = projectionMap.get(item.id);
    if (!proj || proj.status !== 'PUBLISHED') {
      missingIds.push(item.id);
      continue;
    }
    if (proj.revision_id !== item.publishedRevisionId) {
      mismatchedRevisionIds.push(item.id);
    }
    if (!proj.has_vector) {
      missingVectorIds.push(item.id);
    }
  }

  const stalePublishedIds = projections
    .filter((p) => p.status === 'PUBLISHED' && !publishedMap.has(p.content_id))
    .map((p) => p.content_id);

  const ok =
    missingIds.length === 0 &&
    stalePublishedIds.length === 0 &&
    mismatchedRevisionIds.length === 0 &&
    missingVectorIds.length === 0;

  return {
    ok,
    publishedContents: published.length,
    indexedPublished: projections.filter((p) => p.status === 'PUBLISHED').length,
    missingIds,
    stalePublishedIds,
    mismatchedRevisionIds,
    missingVectorIds,
  };
}

async function main(): Promise<void> {
  const command = process.argv[2];
  const args = process.argv.slice(3);
  const env = loadApiEnv();
  const prisma = new PrismaClient({
    datasources: { db: { url: env.DATABASE_URL } },
  });

  try {
    if (command === 'pendencies') {
      const report = await listEditorialPendenciesReport(prisma);
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    if (command === 'process-events') {
      let eventId: string | undefined;
      let includeFailed = false;
      let skipWebRevalidation = false;

      for (let i = 0; i < args.length; i += 1) {
        const arg = args[i];
        if (arg === '--event-id' && args[i + 1]) {
          eventId = args[i + 1];
          i += 1;
        } else if (arg === '--include-failed') {
          includeFailed = true;
        } else if (arg === '--skip-web') {
          skipWebRevalidation = true;
        }
      }

      const revalidationPort = skipWebRevalidation
        ? new NoopWebRevalidationAdapter()
        : new HttpWebRevalidationAdapter({
            webBaseUrl: env.APP_PUBLIC_URL,
            authSecret: env.AUTH_SECRET,
            enabled: env.NODE_ENV !== 'test',
          });

      const result = await processEditorialOutboxEventsWithLock(prisma, revalidationPort, {
        eventId,
        includeFailed,
      });
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (command === 'search-rebuild') {
      const result = await rebuildSearchProjections(prisma);
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (command === 'search-verify') {
      const report = await verifySearchProjections(prisma);
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) {
        process.exitCode = 1;
      }
      return;
    }

    console.error(
      'Uso: tsx src/modules/editorial/cli/editorial-cli.ts <pendencies|process-events|search-rebuild|search-verify> [--event-id <id>] [--include-failed] [--skip-web]',
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('[editorial-cli] Erro:', error instanceof Error ? error.message : error);
  process.exit(1);
});

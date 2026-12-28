-- Migração 0004: Fluxo editorial, estados de revisão, histórico de transições, outbox durável e projeção de busca
-- Estratégia Expand-and-Contract: somente alterações aditivas compatíveis com versões anteriores.

CREATE TYPE "EditorialRevisionState" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "EditorialEventType" AS ENUM ('ContentPublished', 'ContentArchived');
CREATE TYPE "EditorialEventStatus" AS ENUM ('PENDING', 'PROCESSING', 'PROCESSED', 'FAILED');
CREATE TYPE "EditorialDeliveryStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

ALTER TABLE "contents"
  ADD COLUMN "current_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "archive_reason" TEXT,
  ADD COLUMN "archived_at" TIMESTAMPTZ(3),
  ADD COLUMN "archived_by_id" TEXT;

ALTER TABLE "contents"
  ADD CONSTRAINT "contents_current_version_positive_check" CHECK ("current_version" >= 1);

ALTER TABLE "contents"
  ADD CONSTRAINT "contents_archived_by_id_fkey"
  FOREIGN KEY ("archived_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "content_revisions"
  ADD COLUMN "editorial_state" "EditorialRevisionState" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "reviewed_by_id" TEXT,
  ADD COLUMN "reviewed_at" TIMESTAMPTZ(3),
  ADD COLUMN "word_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "document_json" JSONB;

CREATE INDEX "content_revisions_editorial_state_idx" ON "content_revisions"("editorial_state");

ALTER TABLE "content_revisions"
  ADD CONSTRAINT "content_revisions_reviewed_by_id_fkey"
  FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "article_revisions"
  ADD COLUMN "source_date" TIMESTAMPTZ(3),
  ADD COLUMN "related_concept_id" TEXT,
  ADD COLUMN "related_guide_id" TEXT;

ALTER TABLE "article_revisions"
  ADD CONSTRAINT "article_revisions_related_concept_id_fkey"
  FOREIGN KEY ("related_concept_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "article_revisions"
  ADD CONSTRAINT "article_revisions_related_guide_id_fkey"
  FOREIGN KEY ("related_guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "lessons"
  ADD COLUMN "destination_content_id" TEXT;

CREATE INDEX "lessons_destination_content_id_idx" ON "lessons"("destination_content_id");

ALTER TABLE "lessons"
  ADD CONSTRAINT "lessons_destination_content_id_fkey"
  FOREIGN KEY ("destination_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Retroalimenta estado editorial e current_version para dados já existentes (ex.: seed da Etapa 04)
UPDATE "content_revisions" cr
SET "editorial_state" = 'PUBLISHED'::"EditorialRevisionState"
FROM "contents" c
WHERE c."published_revision_id" = cr."id";

UPDATE "contents" c
SET "current_version" = COALESCE(
  (SELECT MAX(cr."number") FROM "content_revisions" cr WHERE cr."content_id" = c."id"),
  1
);

CREATE TABLE "editorial_transitions" (
  "id" TEXT NOT NULL,
  "content_id" TEXT NOT NULL,
  "revision_id" TEXT NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "from_state" "EditorialRevisionState",
  "to_state" "EditorialRevisionState" NOT NULL,
  "action" TEXT NOT NULL,
  "actor_user_id" TEXT NOT NULL,
  "actor_name" TEXT NOT NULL,
  "comment" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "editorial_transitions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "editorial_transitions_content_id_created_at_idx" ON "editorial_transitions"("content_id", "created_at" DESC);
CREATE INDEX "editorial_transitions_revision_id_idx" ON "editorial_transitions"("revision_id");

ALTER TABLE "editorial_transitions"
  ADD CONSTRAINT "editorial_transitions_content_id_fkey"
  FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "editorial_transitions"
  ADD CONSTRAINT "editorial_transitions_revision_id_fkey"
  FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "editorial_transitions"
  ADD CONSTRAINT "editorial_transitions_actor_user_id_fkey"
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "editorial_events" (
  "id" TEXT NOT NULL,
  "event_type" "EditorialEventType" NOT NULL,
  "content_id" TEXT NOT NULL,
  "revision_id" TEXT,
  "revision_number" INTEGER NOT NULL,
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "status" "EditorialEventStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMPTZ(3),

  CONSTRAINT "editorial_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "editorial_events_status_created_at_idx" ON "editorial_events"("status", "created_at" ASC);
CREATE INDEX "editorial_events_content_id_created_at_idx" ON "editorial_events"("content_id", "created_at" DESC);

ALTER TABLE "editorial_events"
  ADD CONSTRAINT "editorial_events_content_id_fkey"
  FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "editorial_events"
  ADD CONSTRAINT "editorial_events_revision_id_fkey"
  FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "editorial_event_deliveries" (
  "id" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "target" TEXT NOT NULL,
  "status" "EditorialDeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "executed_count" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "completed_at" TIMESTAMPTZ(3),
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "editorial_event_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "editorial_event_deliveries_event_id_target_key" ON "editorial_event_deliveries"("event_id", "target");
CREATE INDEX "editorial_event_deliveries_status_idx" ON "editorial_event_deliveries"("status");

ALTER TABLE "editorial_event_deliveries"
  ADD CONSTRAINT "editorial_event_deliveries_event_id_fkey"
  FOREIGN KEY ("event_id") REFERENCES "editorial_events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "search_projections" (
  "content_id" TEXT NOT NULL,
  "kind" "ContentKind" NOT NULL,
  "slug" TEXT NOT NULL,
  "topic_slug" TEXT,
  "revision_id" TEXT NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "summary" TEXT,
  "body_text" TEXT NOT NULL,
  "status" "ContentStatus" NOT NULL,
  "published_at" TIMESTAMPTZ(3),
  "last_event_id" TEXT,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "search_projections_pkey" PRIMARY KEY ("content_id")
);

CREATE INDEX "search_projections_status_kind_published_at_idx" ON "search_projections"("status", "kind", "published_at" DESC);

ALTER TABLE "search_projections"
  ADD CONSTRAINT "search_projections_content_id_fkey"
  FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

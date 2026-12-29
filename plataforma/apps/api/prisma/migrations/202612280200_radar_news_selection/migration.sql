-- CreateEnum
CREATE TYPE "NewsSelectionSnapshotStatus" AS ENUM ('BUILDING', 'ACTIVE', 'SUPERSEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "NewsOverrideAction" AS ENUM ('PIN_HOME', 'PIN_SELECTION', 'EXCLUDE');

-- CreateEnum
CREATE TYPE "NewsSelectionAuditAction" AS ENUM ('SNAPSHOT_PUBLISHED', 'SNAPSHOT_FAILED', 'OVERRIDE_SET', 'OVERRIDE_CLEARED', 'ITEM_WITHDRAWN');

-- CreateTable
CREATE TABLE "news_selection_snapshots" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "NewsSelectionSnapshotStatus" NOT NULL DEFAULT 'BUILDING',
    "rule_version" TEXT NOT NULL,
    "refresh_interval_minutes" INTEGER NOT NULL DEFAULT 30,
    "eligible_count" INTEGER NOT NULL DEFAULT 0,
    "selected_count" INTEGER NOT NULL DEFAULT 0,
    "home_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "generated_at" TIMESTAMPTZ(3) NOT NULL,
    "activated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_selection_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_selection_items" (
    "id" TEXT NOT NULL,
    "snapshot_id" TEXT NOT NULL,
    "content_id" TEXT NOT NULL,
    "selection_rank" INTEGER NOT NULL,
    "home_rank" INTEGER,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "override_action" "NewsOverrideAction",
    "score_total" DOUBLE PRECISION NOT NULL,
    "score_breakdown_json" JSONB NOT NULL DEFAULT '{}',
    "source_label" TEXT NOT NULL,
    "source_url" TEXT,
    "organization" TEXT NOT NULL,
    "topic" TEXT,
    "event_key" TEXT NOT NULL,
    "image_url" TEXT,
    "image_alt" TEXT,
    "image_authorized" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "event_date" TIMESTAMPTZ(3),
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_selection_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_editorial_overrides" (
    "id" TEXT NOT NULL,
    "content_id" TEXT NOT NULL,
    "action" "NewsOverrideAction" NOT NULL,
    "position" INTEGER,
    "reason" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "news_editorial_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_selection_audit_events" (
    "id" TEXT NOT NULL,
    "snapshot_id" TEXT,
    "content_id" TEXT,
    "actor_user_id" TEXT,
    "action" "NewsSelectionAuditAction" NOT NULL,
    "reason" TEXT,
    "metadata_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_selection_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "news_selection_snapshots_version_key" ON "news_selection_snapshots"("version");

-- CreateIndex
CREATE INDEX "news_selection_snapshots_status_version_idx" ON "news_selection_snapshots"("status", "version" DESC);

-- CreateIndex
CREATE INDEX "news_selection_items_snapshot_id_home_rank_idx" ON "news_selection_items"("snapshot_id", "home_rank");

-- CreateIndex
CREATE INDEX "news_selection_items_content_id_idx" ON "news_selection_items"("content_id");

-- CreateIndex
CREATE UNIQUE INDEX "news_selection_items_snapshot_id_content_id_key" ON "news_selection_items"("snapshot_id", "content_id");

-- CreateIndex
CREATE UNIQUE INDEX "news_selection_items_snapshot_id_selection_rank_key" ON "news_selection_items"("snapshot_id", "selection_rank");

-- CreateIndex
CREATE UNIQUE INDEX "news_editorial_overrides_content_id_key" ON "news_editorial_overrides"("content_id");

-- CreateIndex
CREATE INDEX "news_editorial_overrides_active_action_idx" ON "news_editorial_overrides"("active", "action");

-- CreateIndex
CREATE INDEX "news_selection_audit_events_created_at_idx" ON "news_selection_audit_events"("created_at" DESC);

-- CreateIndex
CREATE INDEX "news_selection_audit_events_content_id_created_at_idx" ON "news_selection_audit_events"("content_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "news_selection_items" ADD CONSTRAINT "news_selection_items_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "news_selection_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_selection_items" ADD CONSTRAINT "news_selection_items_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_editorial_overrides" ADD CONSTRAINT "news_editorial_overrides_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_editorial_overrides" ADD CONSTRAINT "news_editorial_overrides_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_selection_audit_events" ADD CONSTRAINT "news_selection_audit_events_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "news_selection_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_selection_audit_events" ADD CONSTRAINT "news_selection_audit_events_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_selection_audit_events" ADD CONSTRAINT "news_selection_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

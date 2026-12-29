-- CreateEnum
CREATE TYPE "RadarCollectionTrigger" AS ENUM ('SCHEDULED', 'MANUAL', 'RETRY');

-- CreateEnum
CREATE TYPE "RadarCollectionRunStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'UNCHANGED', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "RadarFailureClassification" AS ENUM ('NONE', 'TRANSIENT_UPSTREAM', 'TRANSIENT_NETWORK', 'RATE_LIMITED', 'PERMANENT_FORBIDDEN', 'PERMANENT_INVALID_FEED', 'SOURCE_PAUSED', 'CONFIG_INVALID');

-- CreateEnum
CREATE TYPE "RadarCollectedItemStatus" AS ENUM ('COLLECTED', 'READY_FOR_TRIAGE', 'DISCARDED', 'PROMOTED');

-- AlterTable
ALTER TABLE "radar_sources"
ADD COLUMN "last_collected_at" TIMESTAMPTZ(3),
ADD COLUMN "next_collect_at" TIMESTAMPTZ(3),
ADD COLUMN "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "backoff_until" TIMESTAMPTZ(3),
ADD COLUMN "last_etag" TEXT,
ADD COLUMN "last_last_modified" TEXT,
ADD COLUMN "last_error_code" TEXT,
ADD COLUMN "last_error_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "radar_collection_runs" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "endpoint_url" TEXT NOT NULL,
    "trigger" "RadarCollectionTrigger" NOT NULL,
    "status" "RadarCollectionRunStatus" NOT NULL DEFAULT 'QUEUED',
    "failure_class" "RadarFailureClassification" NOT NULL DEFAULT 'NONE',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "requested_by_user_id" TEXT,
    "request_id" TEXT,
    "etag_used" TEXT,
    "last_modified_used" TEXT,
    "response_etag" TEXT,
    "response_last_modified" TEXT,
    "items_found" INTEGER NOT NULL DEFAULT 0,
    "items_created" INTEGER NOT NULL DEFAULT 0,
    "items_updated" INTEGER NOT NULL DEFAULT 0,
    "items_rejected" INTEGER NOT NULL DEFAULT 0,
    "error_code" TEXT,
    "error_message" TEXT,
    "next_retry_at" TIMESTAMPTZ(3),
    "queued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "radar_collection_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_collected_items" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "first_run_id" TEXT NOT NULL,
    "last_run_id" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "canonical_url" TEXT NOT NULL,
    "identity_hash" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "published_at_source" TIMESTAMPTZ(3),
    "status" "RadarCollectedItemStatus" NOT NULL DEFAULT 'COLLECTED',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "raw_metadata_json" JSONB NOT NULL DEFAULT '{}',
    "first_collected_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "radar_collected_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "radar_collection_runs_source_id_queued_at_idx" ON "radar_collection_runs"("source_id", "queued_at" DESC);

-- CreateIndex
CREATE INDEX "radar_collection_runs_status_queued_at_idx" ON "radar_collection_runs"("status", "queued_at");

-- CreateIndex
CREATE INDEX "radar_collection_runs_source_id_status_idx" ON "radar_collection_runs"("source_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "radar_collected_items_source_id_external_id_key" ON "radar_collected_items"("source_id", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "radar_collected_items_source_id_canonical_url_key" ON "radar_collected_items"("source_id", "canonical_url");

-- CreateIndex
CREATE INDEX "radar_collected_items_source_id_last_seen_at_idx" ON "radar_collected_items"("source_id", "last_seen_at" DESC);

-- CreateIndex
CREATE INDEX "radar_collected_items_status_created_at_idx" ON "radar_collected_items"("status", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "radar_collection_runs" ADD CONSTRAINT "radar_collection_runs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "radar_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_collection_runs" ADD CONSTRAINT "radar_collection_runs_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_collected_items" ADD CONSTRAINT "radar_collected_items_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "radar_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_collected_items" ADD CONSTRAINT "radar_collected_items_last_run_id_fkey" FOREIGN KEY ("last_run_id") REFERENCES "radar_collection_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

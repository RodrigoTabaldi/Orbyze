-- CreateEnum
CREATE TYPE "RadarSourceCategory" AS ENUM ('PRIMARY_LAB', 'SCIENTIFIC_INSTITUTION', 'INDEPENDENT_MEDIA', 'PUBLIC_BODY', 'BRAZILIAN_COVERAGE', 'COMMUNITY_ECOSYSTEM', 'OTHER');

-- CreateEnum
CREATE TYPE "RadarSourceType" AS ENUM ('PRIMARY_ANNOUNCEMENT', 'INDEPENDENT_REPORTING', 'SCIENTIFIC_PUBLICATION', 'PUBLIC_INSTITUTION', 'COMMUNITY_CURATED');

-- CreateEnum
CREATE TYPE "RadarSourceIndependence" AS ENUM ('INDEPENDENT', 'PRIMARY_VENDOR', 'ACADEMIC', 'GOVERNMENT', 'AFFILIATED');

-- CreateEnum
CREATE TYPE "RadarSourceFetchFormat" AS ENUM ('RSS', 'ATOM', 'JSON_FEED');

-- CreateEnum
CREATE TYPE "RadarSourceStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAUSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RadarRightsDecision" AS ENUM ('UNKNOWN', 'ALLOWED', 'DENIED');

-- CreateEnum
CREATE TYPE "RadarSourceAuditAction" AS ENUM ('CREATED', 'UPDATED', 'APPROVED', 'PAUSED', 'RESUMED', 'ARCHIVED', 'RIGHTS_UPDATED');

-- CreateTable
CREATE TABLE "radar_sources" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "category" "RadarSourceCategory" NOT NULL,
    "language" TEXT NOT NULL,
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approved_domains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approved_endpoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source_type" "RadarSourceType" NOT NULL,
    "independence" "RadarSourceIndependence" NOT NULL,
    "fetch_format" "RadarSourceFetchFormat" NOT NULL DEFAULT 'RSS',
    "fetch_interval_minutes" INTEGER NOT NULL DEFAULT 60,
    "max_items_per_run" INTEGER NOT NULL DEFAULT 20,
    "max_requests_per_hour" INTEGER NOT NULL DEFAULT 4,
    "status" "RadarSourceStatus" NOT NULL DEFAULT 'DRAFT',
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "owner_user_id" TEXT,
    "rights_reviewed_at" TIMESTAMPTZ(3),
    "rights_reviewed_by_id" TEXT,
    "rights_verification_ref" TEXT,
    "rights_notes" TEXT,
    "allow_collect" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_store" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_send_to_ai" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_summarize" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_translate" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_excerpt_display" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "allow_image_use" "RadarRightsDecision" NOT NULL DEFAULT 'UNKNOWN',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "radar_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_source_audit_events" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "action" "RadarSourceAuditAction" NOT NULL,
    "from_status" "RadarSourceStatus",
    "to_status" "RadarSourceStatus" NOT NULL,
    "reason" TEXT,
    "request_id" TEXT,
    "snapshot_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "radar_source_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "radar_sources_slug_key" ON "radar_sources"("slug");

-- CreateIndex
CREATE INDEX "radar_sources_status_updated_at_idx" ON "radar_sources"("status", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "radar_sources_category_status_idx" ON "radar_sources"("category", "status");

-- CreateIndex
CREATE INDEX "radar_sources_is_demo_status_idx" ON "radar_sources"("is_demo", "status");

-- CreateIndex
CREATE INDEX "radar_source_audit_events_source_id_created_at_idx" ON "radar_source_audit_events"("source_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "radar_source_audit_events_actor_user_id_created_at_idx" ON "radar_source_audit_events"("actor_user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "radar_sources" ADD CONSTRAINT "radar_sources_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_sources" ADD CONSTRAINT "radar_sources_rights_reviewed_by_id_fkey" FOREIGN KEY ("rights_reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_source_audit_events" ADD CONSTRAINT "radar_source_audit_events_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "radar_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_source_audit_events" ADD CONSTRAINT "radar_source_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

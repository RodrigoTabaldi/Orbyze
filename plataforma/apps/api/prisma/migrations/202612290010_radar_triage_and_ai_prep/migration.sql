-- CreateEnum
CREATE TYPE "RadarTriageDecision" AS ENUM ('PENDING', 'READY_FOR_REVIEW', 'NEEDS_INVESTIGATION', 'DISCARDED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "RadarMetadataSufficiency" AS ENUM ('SUFFICIENT', 'METADATA_ONLY', 'INSUFFICIENT');

-- CreateEnum
CREATE TYPE "RadarAiPrepStatus" AS ENUM ('NOT_REQUESTED', 'GENERATED', 'FALLBACK_DISABLED', 'FALLBACK_ERROR', 'BLOCKED_BY_RIGHTS', 'INSUFFICIENT_EVIDENCE', 'INVALID_OUTPUT');

-- CreateEnum
CREATE TYPE "RadarTriageAuditAction" AS ENUM ('TRIAGED', 'CLUSTER_CREATED', 'ITEM_MOVED_CLUSTER', 'ITEM_SPLIT_CLUSTER', 'CLUSTERS_MERGED', 'DECISION_OVERRIDDEN', 'AI_DRAFT_GENERATED', 'AI_DRAFT_REJECTED', 'CONFIG_UPDATED');

-- CreateTable
CREATE TABLE "radar_scoring_configs" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "relevance_weight" INTEGER NOT NULL DEFAULT 30,
    "impact_weight" INTEGER NOT NULL DEFAULT 25,
    "recency_weight" INTEGER NOT NULL DEFAULT 20,
    "reporting_quality_weight" INTEGER NOT NULL DEFAULT 15,
    "audience_interest_weight" INTEGER NOT NULL DEFAULT 10,
    "min_score_threshold" INTEGER NOT NULL DEFAULT 45,
    "recency_window_hours" INTEGER NOT NULL DEFAULT 168,
    "cluster_window_hours" INTEGER NOT NULL DEFAULT 72,
    "cluster_similarity_threshold" DOUBLE PRECISION NOT NULL DEFAULT 0.45,
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "radar_scoring_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_event_clusters" (
    "id" TEXT NOT NULL,
    "cluster_key" TEXT NOT NULL,
    "canonical_title" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "primary_topic" TEXT,
    "lead_item_id" TEXT,
    "item_count" INTEGER NOT NULL DEFAULT 1,
    "distinct_source_count" INTEGER NOT NULL DEFAULT 1,
    "highest_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "is_manually_adjusted" BOOLEAN NOT NULL DEFAULT false,
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "radar_event_clusters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_item_triages" (
    "id" TEXT NOT NULL,
    "collected_item_id" TEXT NOT NULL,
    "cluster_id" TEXT NOT NULL,
    "rules_version" TEXT NOT NULL,
    "normalized_title" TEXT NOT NULL,
    "normalized_url" TEXT NOT NULL,
    "title_tokens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "classified_topic" TEXT NOT NULL,
    "metadata_sufficiency" "RadarMetadataSufficiency" NOT NULL,
    "missing_data_flags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_duplicate" BOOLEAN NOT NULL DEFAULT false,
    "duplicate_of_item_id" TEXT,
    "decision" "RadarTriageDecision" NOT NULL DEFAULT 'PENDING',
    "decision_reason" TEXT,
    "total_score" DOUBLE PRECISION NOT NULL,
    "relevance_score" DOUBLE PRECISION NOT NULL,
    "impact_score" DOUBLE PRECISION NOT NULL,
    "recency_score" DOUBLE PRECISION NOT NULL,
    "reporting_quality_score" DOUBLE PRECISION NOT NULL,
    "audience_interest_score" DOUBLE PRECISION NOT NULL,
    "score_breakdown_json" JSONB NOT NULL DEFAULT '{}',
    "score_rationale" TEXT NOT NULL,
    "tie_breaker_key" TEXT NOT NULL,
    "ai_status" "RadarAiPrepStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
    "ai_model_version" TEXT,
    "ai_prompt_version" TEXT,
    "ai_estimated_cost_cents" INTEGER NOT NULL DEFAULT 0,
    "ai_draft_json" JSONB,
    "ai_limitation_reason" TEXT,
    "is_manually_overridden" BOOLEAN NOT NULL DEFAULT false,
    "triaged_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "radar_item_triages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "radar_triage_audit_events" (
    "id" TEXT NOT NULL,
    "triage_id" TEXT,
    "cluster_id" TEXT,
    "actor_user_id" TEXT,
    "action" "RadarTriageAuditAction" NOT NULL,
    "reason" TEXT,
    "request_id" TEXT,
    "before_json" JSONB NOT NULL DEFAULT '{}',
    "after_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "radar_triage_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "radar_scoring_configs_version_key" ON "radar_scoring_configs"("version");

-- CreateIndex
CREATE INDEX "radar_scoring_configs_is_active_updated_at_idx" ON "radar_scoring_configs"("is_active", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "radar_event_clusters_cluster_key_key" ON "radar_event_clusters"("cluster_key");

-- CreateIndex
CREATE INDEX "radar_event_clusters_last_seen_at_idx" ON "radar_event_clusters"("last_seen_at" DESC);

-- CreateIndex
CREATE INDEX "radar_event_clusters_highest_score_last_seen_at_idx" ON "radar_event_clusters"("highest_score" DESC, "last_seen_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "radar_item_triages_collected_item_id_key" ON "radar_item_triages"("collected_item_id");

-- CreateIndex
CREATE INDEX "radar_item_triages_decision_total_score_tie_breaker_key_idx" ON "radar_item_triages"("decision", "total_score" DESC, "tie_breaker_key");

-- CreateIndex
CREATE INDEX "radar_item_triages_cluster_id_total_score_idx" ON "radar_item_triages"("cluster_id", "total_score" DESC);

-- CreateIndex
CREATE INDEX "radar_item_triages_normalized_url_idx" ON "radar_item_triages"("normalized_url");

-- CreateIndex
CREATE INDEX "radar_triage_audit_events_triage_id_created_at_idx" ON "radar_triage_audit_events"("triage_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "radar_triage_audit_events_cluster_id_created_at_idx" ON "radar_triage_audit_events"("cluster_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "radar_triage_audit_events_created_at_idx" ON "radar_triage_audit_events"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "radar_scoring_configs" ADD CONSTRAINT "radar_scoring_configs_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_item_triages" ADD CONSTRAINT "radar_item_triages_collected_item_id_fkey" FOREIGN KEY ("collected_item_id") REFERENCES "radar_collected_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_item_triages" ADD CONSTRAINT "radar_item_triages_cluster_id_fkey" FOREIGN KEY ("cluster_id") REFERENCES "radar_event_clusters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_triage_audit_events" ADD CONSTRAINT "radar_triage_audit_events_triage_id_fkey" FOREIGN KEY ("triage_id") REFERENCES "radar_item_triages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "radar_triage_audit_events" ADD CONSTRAINT "radar_triage_audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

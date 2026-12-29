CREATE TYPE "RadarEditorialPitchStatus" AS ENUM (
  'PENDING_REVIEW',
  'NEEDS_REPORTING',
  'APPROVED_FOR_EDITING',
  'REJECTED',
  'PUBLISHED',
  'WITHDRAWN'
);

CREATE TYPE "RadarPitchAuditAction" AS ENUM (
  'OPENED',
  'DRAFT_SAVED',
  'REPORTING_REQUESTED',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'CORRECTED',
  'WITHDRAWN'
);

CREATE TABLE "radar_editorial_pitches" (
  "id" TEXT NOT NULL,
  "collected_item_id" TEXT NOT NULL,
  "source_id" TEXT NOT NULL,
  "content_id" TEXT,
  "status" "RadarEditorialPitchStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "version" INTEGER NOT NULL DEFAULT 1,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "summary" TEXT,
  "topic_slug" TEXT,
  "body_markdown" TEXT NOT NULL DEFAULT '',
  "evidences_json" JSONB NOT NULL DEFAULT '[]',
  "editorial_notes" TEXT,
  "decision_reason" TEXT,
  "ai_used" BOOLEAN NOT NULL DEFAULT false,
  "ai_model_version" TEXT,
  "ai_prompt_version" TEXT,
  "human_reviewed" BOOLEAN NOT NULL DEFAULT false,
  "reviewed_by_user_id" TEXT,
  "reviewed_at" TIMESTAMPTZ(3),
  "published_at" TIMESTAMPTZ(3),
  "withdrawn_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "radar_editorial_pitches_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "radar_editorial_pitches_collected_item_id_key" ON "radar_editorial_pitches"("collected_item_id");
CREATE UNIQUE INDEX "radar_editorial_pitches_content_id_key" ON "radar_editorial_pitches"("content_id");
CREATE INDEX "radar_editorial_pitches_status_updated_at_idx" ON "radar_editorial_pitches"("status", "updated_at" DESC);
CREATE INDEX "radar_editorial_pitches_source_id_status_idx" ON "radar_editorial_pitches"("source_id", "status");

ALTER TABLE "radar_editorial_pitches"
  ADD CONSTRAINT "radar_editorial_pitches_collected_item_id_fkey"
  FOREIGN KEY ("collected_item_id") REFERENCES "radar_collected_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "radar_editorial_pitches"
  ADD CONSTRAINT "radar_editorial_pitches_source_id_fkey"
  FOREIGN KEY ("source_id") REFERENCES "radar_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "radar_editorial_pitches"
  ADD CONSTRAINT "radar_editorial_pitches_content_id_fkey"
  FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "radar_editorial_pitches"
  ADD CONSTRAINT "radar_editorial_pitches_reviewed_by_user_id_fkey"
  FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "radar_pitch_audit_events" (
  "id" TEXT NOT NULL,
  "pitch_id" TEXT NOT NULL,
  "actor_user_id" TEXT,
  "action" "RadarPitchAuditAction" NOT NULL,
  "from_status" "RadarEditorialPitchStatus",
  "to_status" "RadarEditorialPitchStatus" NOT NULL,
  "reason" TEXT,
  "request_id" TEXT,
  "snapshot_json" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "radar_pitch_audit_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "radar_pitch_audit_events_pitch_id_created_at_idx" ON "radar_pitch_audit_events"("pitch_id", "created_at" DESC);
CREATE INDEX "radar_pitch_audit_events_actor_user_id_created_at_idx" ON "radar_pitch_audit_events"("actor_user_id", "created_at" DESC);

ALTER TABLE "radar_pitch_audit_events"
  ADD CONSTRAINT "radar_pitch_audit_events_pitch_id_fkey"
  FOREIGN KEY ("pitch_id") REFERENCES "radar_editorial_pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "radar_pitch_audit_events"
  ADD CONSTRAINT "radar_pitch_audit_events_actor_user_id_fkey"
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

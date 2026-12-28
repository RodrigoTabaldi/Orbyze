-- Explicit operational exclusions. Never expose actor identifiers through metrics APIs.
CREATE TABLE "metrics_actor_exclusions" (
  "actor_id" TEXT PRIMARY KEY REFERENCES "actors"("id") ON DELETE RESTRICT,
  "reason" TEXT NOT NULL CHECK ("reason" IN ('test', 'bot', 'editorial')),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE learning_events ADD COLUMN guide_revision_id TEXT, ADD COLUMN guide_position INTEGER;

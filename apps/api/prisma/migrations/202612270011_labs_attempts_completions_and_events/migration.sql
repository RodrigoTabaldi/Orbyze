-- Migração 0011: Orbyze Labs — inícios explícitos, ordem/hash de tentativas, conclusões únicas e eventos analíticos
-- Estratégia Expand-and-Contract: somente colunas/tabelas aditivas com ON DELETE RESTRICT (zero cascata no histórico).

ALTER TABLE "attempts"
  ADD COLUMN "attempt_order" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "request_hash" TEXT,
  ADD COLUMN "guide_progress_snapshot" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "attempts"
  ADD CONSTRAINT "attempts_attempt_order_positive_check" CHECK ("attempt_order" >= 1),
  ADD CONSTRAINT "attempts_guide_progress_snapshot_range_check" CHECK ("guide_progress_snapshot" >= 0 AND "guide_progress_snapshot" <= 100);

CREATE TABLE "exercise_starts" (
  "id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "exercise_content_id" TEXT NOT NULL,
  "exercise_revision_id" TEXT NOT NULL,
  "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "exercise_starts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "exercise_starts_actor_exercise_revision_key"
  ON "exercise_starts"("actor_id", "exercise_content_id", "exercise_revision_id");
CREATE INDEX "exercise_starts_actor_started_at_idx"
  ON "exercise_starts"("actor_id", "started_at" DESC);

ALTER TABLE "exercise_starts"
  ADD CONSTRAINT "exercise_starts_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_starts"
  ADD CONSTRAINT "exercise_starts_exercise_content_id_fkey"
  FOREIGN KEY ("exercise_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_starts"
  ADD CONSTRAINT "exercise_starts_exercise_revision_id_fkey"
  FOREIGN KEY ("exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "exercise_completions" (
  "id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "exercise_content_id" TEXT NOT NULL,
  "guide_id" TEXT,
  "first_attempt_id" TEXT NOT NULL,
  "first_exercise_revision_id" TEXT NOT NULL,
  "first_attempt_correct" BOOLEAN NOT NULL,
  "completed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "exercise_completions_pkey" PRIMARY KEY ("id")
);

-- Restrição de unicidade impede duas primeiras conclusões concorrentes para o mesmo ator e exercício.
CREATE UNIQUE INDEX "exercise_completions_actor_id_exercise_content_id_key"
  ON "exercise_completions"("actor_id", "exercise_content_id");
CREATE UNIQUE INDEX "exercise_completions_first_attempt_id_key"
  ON "exercise_completions"("first_attempt_id");
CREATE INDEX "exercise_completions_actor_id_guide_id_idx"
  ON "exercise_completions"("actor_id", "guide_id");

ALTER TABLE "exercise_completions"
  ADD CONSTRAINT "exercise_completions_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_completions"
  ADD CONSTRAINT "exercise_completions_exercise_content_id_fkey"
  FOREIGN KEY ("exercise_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_completions"
  ADD CONSTRAINT "exercise_completions_guide_id_fkey"
  FOREIGN KEY ("guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_completions"
  ADD CONSTRAINT "exercise_completions_first_attempt_id_fkey"
  FOREIGN KEY ("first_attempt_id") REFERENCES "attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_completions"
  ADD CONSTRAINT "exercise_completions_first_exercise_revision_id_fkey"
  FOREIGN KEY ("first_exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "learning_events" (
  "id" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "dedup_key" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "guide_id" TEXT,
  "topic_id" TEXT,
  "exercise_content_id" TEXT NOT NULL,
  "exercise_revision_id" TEXT NOT NULL,
  "attempt_id" TEXT,
  "is_correct" BOOLEAN,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "learning_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "learning_events_dedup_key_key" ON "learning_events"("dedup_key");
CREATE INDEX "learning_events_event_type_occurred_at_idx" ON "learning_events"("event_type", "occurred_at" DESC);
CREATE INDEX "learning_events_actor_id_occurred_at_idx" ON "learning_events"("actor_id", "occurred_at" DESC);

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_guide_id_fkey"
  FOREIGN KEY ("guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_topic_id_fkey"
  FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_exercise_content_id_fkey"
  FOREIGN KEY ("exercise_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_exercise_revision_id_fkey"
  FOREIGN KEY ("exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_attempt_id_fkey"
  FOREIGN KEY ("attempt_id") REFERENCES "attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

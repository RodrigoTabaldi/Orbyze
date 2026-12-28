-- Migração 0012: Meu espaço, conciliação de importação visitante, retenção configurável (30 dias) e vínculo analítico
-- Estratégia Expand-and-Contract: somente alterações aditivas com ON DELETE RESTRICT.

ALTER TABLE "actors"
  ADD COLUMN "last_active_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "expires_at" TIMESTAMPTZ(3);

CREATE INDEX "actors_kind_expires_at_idx" ON "actors"("kind", "expires_at");

ALTER TABLE "visitor_imports"
  ADD COLUMN "preview_token_hash" TEXT,
  ADD COLUMN "source_snapshot_version" TEXT,
  ADD COLUMN "receipt_json" JSONB;

CREATE UNIQUE INDEX "visitor_imports_preview_token_hash_key" ON "visitor_imports"("preview_token_hash");

ALTER TABLE "attempts"
  ADD COLUMN "original_actor_id" TEXT;

ALTER TABLE "attempts"
  ADD CONSTRAINT "attempts_original_actor_id_fkey"
  FOREIGN KEY ("original_actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "learning_events"
  ADD COLUMN "original_actor_id" TEXT;

ALTER TABLE "learning_events"
  ADD CONSTRAINT "learning_events_original_actor_id_fkey"
  FOREIGN KEY ("original_actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Etapa 17: Metadados de indexação de trechos do tutor (âncora, URL, checksum e ativação por modelo)
ALTER TABLE "content_embeddings"
  ADD COLUMN IF NOT EXISTS "content_id" TEXT,
  ADD COLUMN IF NOT EXISTS "lesson_id" TEXT,
  ADD COLUMN IF NOT EXISTS "anchor" TEXT,
  ADD COLUMN IF NOT EXISTS "url" TEXT,
  ADD COLUMN IF NOT EXISTS "checksum" TEXT,
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "content_embeddings_rev_model_active_idx"
  ON "content_embeddings"("content_revision_id", "embedding_model", "is_active");

-- ============================================================================
-- Etapa 14: Orbyze Hub e Moderação (Comment versionamento/idempotência, Report enum + índice aberto único, ModerationAction)
-- ============================================================================

CREATE TYPE "ReportReason" AS ENUM ('SPAM', 'OFFENSIVE', 'OFF_TOPIC', 'MISINFORMATION', 'OTHER');
CREATE TYPE "ModerationActionType" AS ENUM ('KEEP', 'HIDE', 'RESTORE');

-- 1. Evolução de "comments"
ALTER TABLE "comments"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "idempotency_key" TEXT,
  ADD COLUMN "request_hash" TEXT,
  ADD COLUMN "edited_at" TIMESTAMPTZ(3);

ALTER TABLE "comments"
  ADD CONSTRAINT "comments_parent_diff_chk"
  CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

CREATE UNIQUE INDEX "comments_author_user_id_idempotency_key_key"
  ON "comments"("author_user_id", "idempotency_key");

CREATE INDEX "comments_content_parent_created_id_idx"
  ON "comments"("content_id", "parent_id", "created_at" ASC, "id" ASC);

CREATE INDEX "comments_parent_created_id_idx"
  ON "comments"("parent_id", "created_at" ASC, "id" ASC);

-- 2. Evolução de "reports": motivo enumerado, versão alvo e unicidade restrita a denúncias OPEN
DROP INDEX IF EXISTS "reports_comment_id_reporter_user_id_key";

ALTER TABLE "reports"
  ADD COLUMN "details" TEXT,
  ADD COLUMN "comment_version" INTEGER NOT NULL DEFAULT 1,
  ALTER COLUMN "reason" TYPE "ReportReason"
  USING (
    CASE
      WHEN upper("reason") IN ('SPAM', 'OFFENSIVE', 'OFF_TOPIC', 'MISINFORMATION', 'OTHER')
        THEN upper("reason")::"ReportReason"
      ELSE 'OTHER'::"ReportReason"
    END
  );

CREATE INDEX "reports_comment_id_reporter_user_id_lookup_idx"
  ON "reports"("comment_id", "reporter_user_id");

CREATE INDEX "reports_comment_status_version_idx"
  ON "reports"("comment_id", "status", "comment_version");

CREATE UNIQUE INDEX "reports_open_comment_reporter_key"
  ON "reports"("comment_id", "reporter_user_id")
  WHERE "status" = 'OPEN';

-- 3. Tabela imutável de ações de moderação (sem replicar o corpo do comentário)
CREATE TABLE "moderation_actions" (
  "id" TEXT NOT NULL,
  "comment_id" TEXT NOT NULL,
  "report_id" TEXT,
  "moderator_user_id" TEXT NOT NULL,
  "action" "ModerationActionType" NOT NULL,
  "reason" TEXT NOT NULL,
  "previous_status" "CommentStatus" NOT NULL,
  "new_status" "CommentStatus" NOT NULL,
  "target_version" INTEGER NOT NULL,
  "new_version" INTEGER NOT NULL,
  "request_id" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "moderation_actions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "moderation_actions_comment_created_idx"
  ON "moderation_actions"("comment_id", "created_at" DESC);

CREATE INDEX "moderation_actions_moderator_created_idx"
  ON "moderation_actions"("moderator_user_id", "created_at" DESC);

CREATE INDEX "moderation_actions_created_idx"
  ON "moderation_actions"("created_at" DESC);

ALTER TABLE "moderation_actions"
  ADD CONSTRAINT "moderation_actions_comment_id_fkey"
  FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "moderation_actions"
  ADD CONSTRAINT "moderation_actions_report_id_fkey"
  FOREIGN KEY ("report_id") REFERENCES "reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "moderation_actions"
  ADD CONSTRAINT "moderation_actions_moderator_user_id_fkey"
  FOREIGN KEY ("moderator_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

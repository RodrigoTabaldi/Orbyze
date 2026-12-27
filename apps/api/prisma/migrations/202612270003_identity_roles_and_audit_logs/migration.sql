-- Migração 0003: Papéis explícitos combináveis (user_roles) e trilha de auditoria administrativa (audit_logs)
-- Compatível com Expand-and-Contract: preserva a coluna legacy users.role e retroalimenta user_roles.

CREATE TABLE "user_roles" (
    "user_id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by_user_id" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id", "role")
);

CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "actor_label" TEXT NOT NULL DEFAULT 'user',
    "target_user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previous_roles" "UserRole"[] NOT NULL DEFAULT ARRAY[]::"UserRole"[],
    "new_roles" "UserRole"[] NOT NULL DEFAULT ARRAY[]::"UserRole"[],
    "request_id" TEXT,
    "metadata_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "user_roles_role_idx" ON "user_roles"("role");
CREATE INDEX "audit_logs_target_user_id_created_at_idx" ON "audit_logs"("target_user_id", "created_at" DESC);
CREATE INDEX "audit_logs_actor_user_id_created_at_idx" ON "audit_logs"("actor_user_id", "created_at" DESC);

ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_user_id_fkey"
    FOREIGN KEY ("assigned_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey"
    FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_target_user_id_fkey"
    FOREIGN KEY ("target_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Retroalimenta papéis para usuários já existentes preservando o papel atual e garantindo MEMBER.
INSERT INTO "user_roles" ("user_id", "role")
SELECT "id", "role" FROM "users"
ON CONFLICT ("user_id", "role") DO NOTHING;

INSERT INTO "user_roles" ("user_id", "role")
SELECT "id", 'MEMBER'::"UserRole" FROM "users"
ON CONFLICT ("user_id", "role") DO NOTHING;

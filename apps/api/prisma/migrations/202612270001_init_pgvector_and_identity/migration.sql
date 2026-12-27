-- Migração 0001: Extensão pgvector + tabelas de identidade compatíveis com Better Auth + Actor + VisitorImport

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TYPE "UserRole" AS ENUM ('MEMBER', 'EDITOR', 'MODERATOR', 'ADMIN');
CREATE TYPE "ActorKind" AS ENUM ('VISITOR', 'ACCOUNT');

CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ(3),
    "refresh_token_expires_at" TIMESTAMPTZ(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "actors" (
    "id" TEXT NOT NULL,
    "kind" "ActorKind" NOT NULL,
    "user_id" TEXT,
    "visitor_token_hash" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "actors_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "actors_single_origin_check" CHECK (
        ("kind" = 'ACCOUNT' AND "user_id" IS NOT NULL AND "visitor_token_hash" IS NULL)
        OR ("kind" = 'VISITOR' AND "user_id" IS NULL AND "visitor_token_hash" IS NOT NULL)
    )
);

CREATE TABLE "visitor_imports" (
    "id" TEXT NOT NULL,
    "source_actor_id" TEXT NOT NULL,
    "target_actor_id" TEXT NOT NULL,
    "confirmed_at" TIMESTAMPTZ(3) NOT NULL,
    "imported_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_imports_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "visitor_imports_distinct_actors_check" CHECK ("source_actor_id" <> "target_actor_id")
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE UNIQUE INDEX "accounts_provider_id_account_id_key" ON "accounts"("provider_id", "account_id");
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");
CREATE UNIQUE INDEX "actors_user_id_key" ON "actors"("user_id");
CREATE UNIQUE INDEX "actors_visitor_token_hash_key" ON "actors"("visitor_token_hash");
CREATE INDEX "actors_kind_idx" ON "actors"("kind");
CREATE UNIQUE INDEX "visitor_imports_source_actor_id_key" ON "visitor_imports"("source_actor_id");
CREATE INDEX "visitor_imports_target_actor_id_idx" ON "visitor_imports"("target_actor_id");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "actors" ADD CONSTRAINT "actors_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "visitor_imports" ADD CONSTRAINT "visitor_imports_source_actor_id_fkey"
    FOREIGN KEY ("source_actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "visitor_imports" ADD CONSTRAINT "visitor_imports_target_actor_id_fkey"
    FOREIGN KEY ("target_actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

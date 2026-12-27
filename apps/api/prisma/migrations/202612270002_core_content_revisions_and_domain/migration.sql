-- Migração 0002: Núcleo editorial (Content + ContentRevision imutáveis), detalhes por tipo,
-- vetores agnósticos de modelo, aprendizagem sem exclusão em cascata e comunidade.

CREATE TYPE "ContentKind" AS ENUM ('ARTICLE', 'CONCEPT', 'GUIDE', 'EXERCISE', 'TOOL');
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "ContentOrigin" AS ENUM ('EDITORIAL', 'DEMO_SEED');
CREATE TYPE "ConceptEdgeKind" AS ENUM ('PREREQUISITE', 'RELATED', 'PART_OF', 'APPLIED_IN');
CREATE TYPE "LessonKind" AS ENUM ('CONCEPT_LINK', 'WORKED_EXAMPLE', 'EXPLANATION', 'CHECKLIST');
CREATE TYPE "ProgressStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');
CREATE TYPE "CommentStatus" AS ENUM ('VISIBLE', 'HIDDEN', 'REMOVED');
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED');

CREATE TABLE "topics" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "contents" (
    "id" TEXT NOT NULL,
    "kind" "ContentKind" NOT NULL,
    "slug" TEXT NOT NULL,
    "topic_id" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "published_revision_id" TEXT,
    "draft_revision_id" TEXT,
    "published_at" TIMESTAMPTZ(3),
    "origin" "ContentOrigin" NOT NULL DEFAULT 'EDITORIAL',
    "manifest_key" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "content_revisions" (
    "id" TEXT NOT NULL,
    "content_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "author_id" TEXT,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_revisions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "content_revisions_number_positive_check" CHECK ("number" > 0)
);

CREATE TABLE "article_revisions" (
    "revision_id" TEXT NOT NULL,
    "body_markdown" TEXT NOT NULL,
    "sources_json" JSONB NOT NULL DEFAULT '[]',
    "reading_minutes" INTEGER,
    "author_name" TEXT NOT NULL,
    "reviewed_at" TIMESTAMPTZ(3),
    "is_fictional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "article_revisions_pkey" PRIMARY KEY ("revision_id")
);

CREATE TABLE "concept_revisions" (
    "revision_id" TEXT NOT NULL,
    "definition_beginner" TEXT NOT NULL,
    "definition_pro" TEXT NOT NULL,
    "definition_dev" TEXT NOT NULL,
    "example_markdown" TEXT NOT NULL,
    "next_guide_id" TEXT,

    CONSTRAINT "concept_revisions_pkey" PRIMARY KEY ("revision_id")
);

CREATE TABLE "concept_edges" (
    "id" TEXT NOT NULL,
    "from_id" TEXT NOT NULL,
    "to_id" TEXT NOT NULL,
    "kind" "ConceptEdgeKind" NOT NULL,
    "label" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concept_edges_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "concept_edges_no_self_loop_check" CHECK ("from_id" <> "to_id")
);

CREATE TABLE "guide_revisions" (
    "revision_id" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "deliverable" TEXT NOT NULL,
    "estimated_minutes" INTEGER NOT NULL,

    CONSTRAINT "guide_revisions_pkey" PRIMARY KEY ("revision_id")
);

CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "guide_revision_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" "LessonKind" NOT NULL,
    "title" TEXT NOT NULL,
    "body_markdown" TEXT NOT NULL,
    "worked_example_json" JSONB,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lessons_position_positive_check" CHECK ("position" > 0)
);

CREATE TABLE "exercise_revisions" (
    "revision_id" TEXT NOT NULL,
    "prompt_markdown" TEXT NOT NULL,
    "source_excerpt" TEXT,
    "options_json" JSONB NOT NULL,
    "hint_text" TEXT,
    "difficulty" TEXT NOT NULL,

    CONSTRAINT "exercise_revisions_pkey" PRIMARY KEY ("revision_id")
);

CREATE TABLE "exercise_answer_keys" (
    "exercise_revision_id" TEXT NOT NULL,
    "correct_option_id" TEXT NOT NULL,
    "explanation_markdown" TEXT NOT NULL,
    "rubric_json" JSONB,

    CONSTRAINT "exercise_answer_keys_pkey" PRIMARY KEY ("exercise_revision_id")
);

CREATE TABLE "guide_exercises" (
    "id" TEXT NOT NULL,
    "guide_revision_id" TEXT NOT NULL,
    "exercise_content_id" TEXT NOT NULL,
    "exercise_revision_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "guide_exercises_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guide_exercises_position_positive_check" CHECK ("position" > 0)
);

CREATE TABLE "tool_revisions" (
    "revision_id" TEXT NOT NULL,
    "vendor" TEXT NOT NULL,
    "website_url" TEXT NOT NULL,
    "pricing_model" TEXT NOT NULL,
    "supports_portuguese" BOOLEAN NOT NULL DEFAULT true,
    "available_in_brazil" BOOLEAN NOT NULL DEFAULT true,
    "open_source" BOOLEAN NOT NULL DEFAULT false,
    "local_execution" BOOLEAN NOT NULL DEFAULT false,
    "has_api" BOOLEAN NOT NULL DEFAULT false,
    "tasks_json" JSONB NOT NULL DEFAULT '[]',
    "limits_json" JSONB NOT NULL DEFAULT '{}',
    "pricing_details_json" JSONB NOT NULL DEFAULT '{}',
    "last_verified_at" TIMESTAMPTZ(3) NOT NULL,
    "is_fictional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "tool_revisions_pkey" PRIMARY KEY ("revision_id")
);

CREATE TABLE "content_embeddings" (
    "id" TEXT NOT NULL,
    "content_revision_id" TEXT NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "chunk_text" TEXT NOT NULL,
    "embedding_model" TEXT NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "embedding" vector,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_embeddings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "content_embeddings_dimensions_positive_check" CHECK ("dimensions" > 0)
);

CREATE TABLE "attempts" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "exercise_content_id" TEXT NOT NULL,
    "exercise_revision_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "selected_option_id" TEXT NOT NULL,
    "is_correct" BOOLEAN NOT NULL,
    "feedback_snapshot" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "favorites" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "guide_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_progress" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "guide_id" TEXT NOT NULL,
    "last_exercise_revision_id" TEXT,
    "completed_count" INTEGER NOT NULL DEFAULT 0,
    "total_count" INTEGER NOT NULL DEFAULT 0,
    "status" "ProgressStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "user_progress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comments" (
    "id" TEXT NOT NULL,
    "content_id" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "body" TEXT NOT NULL,
    "status" "CommentStatus" NOT NULL DEFAULT 'VISIBLE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "comment_id" TEXT NOT NULL,
    "reporter_user_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- Índices e unicidades obrigatórias
CREATE UNIQUE INDEX "topics_slug_key" ON "topics"("slug");

CREATE UNIQUE INDEX "contents_published_revision_id_key" ON "contents"("published_revision_id");
CREATE UNIQUE INDEX "contents_draft_revision_id_key" ON "contents"("draft_revision_id");
CREATE UNIQUE INDEX "contents_manifest_key_key" ON "contents"("manifest_key");
CREATE UNIQUE INDEX "contents_kind_slug_key" ON "contents"("kind", "slug");
CREATE INDEX "contents_kind_status_published_at_id_idx"
    ON "contents"("kind", "status", "published_at" DESC, "id" DESC);
CREATE INDEX "contents_kind_status_topic_published_at_id_idx"
    ON "contents"("kind", "status", "topic_id", "published_at" DESC, "id" DESC);

CREATE UNIQUE INDEX "content_revisions_content_id_number_key" ON "content_revisions"("content_id", "number");
CREATE UNIQUE INDEX "content_revisions_content_id_id_key" ON "content_revisions"("content_id", "id");
CREATE INDEX "content_revisions_content_id_idx" ON "content_revisions"("content_id");

CREATE UNIQUE INDEX "concept_edges_from_id_to_id_kind_key" ON "concept_edges"("from_id", "to_id", "kind");
CREATE INDEX "concept_edges_from_id_idx" ON "concept_edges"("from_id");
CREATE INDEX "concept_edges_to_id_idx" ON "concept_edges"("to_id");

CREATE UNIQUE INDEX "lessons_guide_revision_id_position_key" ON "lessons"("guide_revision_id", "position");
CREATE INDEX "lessons_guide_revision_id_idx" ON "lessons"("guide_revision_id");

CREATE UNIQUE INDEX "guide_exercises_guide_revision_id_position_key" ON "guide_exercises"("guide_revision_id", "position");
CREATE UNIQUE INDEX "guide_exercises_guide_revision_id_exercise_content_id_key" ON "guide_exercises"("guide_revision_id", "exercise_content_id");
CREATE INDEX "guide_exercises_guide_revision_id_idx" ON "guide_exercises"("guide_revision_id");

CREATE UNIQUE INDEX "content_embeddings_content_revision_id_chunk_index_embedding__key"
    ON "content_embeddings"("content_revision_id", "chunk_index", "embedding_model");
CREATE INDEX "content_embeddings_content_revision_id_idx" ON "content_embeddings"("content_revision_id");

CREATE UNIQUE INDEX "attempts_actor_id_idempotency_key_key" ON "attempts"("actor_id", "idempotency_key");
CREATE INDEX "attempts_actor_id_exercise_content_id_created_at_idx"
    ON "attempts"("actor_id", "exercise_content_id", "created_at" DESC);
CREATE INDEX "attempts_exercise_revision_id_idx" ON "attempts"("exercise_revision_id");

CREATE UNIQUE INDEX "favorites_user_id_guide_id_key" ON "favorites"("user_id", "guide_id");
CREATE INDEX "favorites_user_id_idx" ON "favorites"("user_id");

CREATE UNIQUE INDEX "user_progress_actor_id_guide_id_key" ON "user_progress"("actor_id", "guide_id");
CREATE INDEX "user_progress_actor_id_status_idx" ON "user_progress"("actor_id", "status");

CREATE INDEX "comments_content_id_status_created_at_idx" ON "comments"("content_id", "status", "created_at" DESC);
CREATE INDEX "comments_author_user_id_idx" ON "comments"("author_user_id");

CREATE UNIQUE INDEX "reports_comment_id_reporter_user_id_key" ON "reports"("comment_id", "reporter_user_id");
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at" DESC);

-- Chaves estrangeiras (todas ON DELETE RESTRICT — sem exclusão em cascata de histórico)
ALTER TABLE "contents" ADD CONSTRAINT "contents_topic_id_fkey"
    FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_content_id_fkey"
    FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_author_id_fkey"
    FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- FKs compostas garantindo no banco que published_revision_id e draft_revision_id
-- pertençam exclusivamente ao próprio conteúdo (impede conteúdo A -> revisão de B).
ALTER TABLE "contents" ADD CONSTRAINT "contents_published_revision_belongs_fkey"
    FOREIGN KEY ("id", "published_revision_id") REFERENCES "content_revisions"("content_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "contents" ADD CONSTRAINT "contents_draft_revision_belongs_fkey"
    FOREIGN KEY ("id", "draft_revision_id") REFERENCES "content_revisions"("content_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "article_revisions" ADD CONSTRAINT "article_revisions_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concept_revisions" ADD CONSTRAINT "concept_revisions_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concept_revisions" ADD CONSTRAINT "concept_revisions_next_guide_id_fkey"
    FOREIGN KEY ("next_guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concept_edges" ADD CONSTRAINT "concept_edges_from_id_fkey"
    FOREIGN KEY ("from_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "concept_edges" ADD CONSTRAINT "concept_edges_to_id_fkey"
    FOREIGN KEY ("to_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guide_revisions" ADD CONSTRAINT "guide_revisions_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "lessons" ADD CONSTRAINT "lessons_guide_revision_id_fkey"
    FOREIGN KEY ("guide_revision_id") REFERENCES "guide_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_revisions" ADD CONSTRAINT "exercise_revisions_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exercise_answer_keys" ADD CONSTRAINT "exercise_answer_keys_exercise_revision_id_fkey"
    FOREIGN KEY ("exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guide_exercises" ADD CONSTRAINT "guide_exercises_guide_revision_id_fkey"
    FOREIGN KEY ("guide_revision_id") REFERENCES "guide_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guide_exercises" ADD CONSTRAINT "guide_exercises_exercise_content_id_fkey"
    FOREIGN KEY ("exercise_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guide_exercises" ADD CONSTRAINT "guide_exercises_exercise_revision_id_fkey"
    FOREIGN KEY ("exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guide_exercises" ADD CONSTRAINT "guide_exercises_exercise_belongs_fkey"
    FOREIGN KEY ("exercise_content_id", "exercise_revision_id") REFERENCES "content_revisions"("content_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "tool_revisions" ADD CONSTRAINT "tool_revisions_revision_id_fkey"
    FOREIGN KEY ("revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "content_embeddings" ADD CONSTRAINT "content_embeddings_content_revision_id_fkey"
    FOREIGN KEY ("content_revision_id") REFERENCES "content_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attempts" ADD CONSTRAINT "attempts_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attempts" ADD CONSTRAINT "attempts_exercise_content_id_fkey"
    FOREIGN KEY ("exercise_content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attempts" ADD CONSTRAINT "attempts_exercise_revision_id_fkey"
    FOREIGN KEY ("exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attempts" ADD CONSTRAINT "attempts_exercise_revision_belongs_fkey"
    FOREIGN KEY ("exercise_content_id", "exercise_revision_id") REFERENCES "content_revisions"("content_id", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "favorites" ADD CONSTRAINT "favorites_guide_id_fkey"
    FOREIGN KEY ("guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "actors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_guide_id_fkey"
    FOREIGN KEY ("guide_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_last_exercise_revision_id_fkey"
    FOREIGN KEY ("last_exercise_revision_id") REFERENCES "exercise_revisions"("revision_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "comments" ADD CONSTRAINT "comments_content_id_fkey"
    FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "comments" ADD CONSTRAINT "comments_author_user_id_fkey"
    FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reports" ADD CONSTRAINT "reports_comment_id_fkey"
    FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_user_id_fkey"
    FOREIGN KEY ("reporter_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

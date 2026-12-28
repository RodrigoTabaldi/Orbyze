-- Additive migration for Stage 15 unified search projection & GIN index (Expand-and-Contract)
ALTER TABLE "search_projections"
  ADD COLUMN IF NOT EXISTS "normalized_title" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "aliases_text" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "url" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "search_vector" tsvector;

CREATE INDEX IF NOT EXISTS "search_projections_search_vector_gin_idx"
  ON "search_projections" USING GIN ("search_vector");

CREATE INDEX IF NOT EXISTS "search_projections_status_kind_normalized_title_idx"
  ON "search_projections"("status", "kind", "normalized_title");

-- Backfill existing rows with canonical URLs, normalized titles, and tsvector weights
UPDATE "search_projections"
SET
  "normalized_title" = trim(regexp_replace(lower(translate("title", 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN')), '[^a-z0-9]+', ' ', 'g')),
  "url" = CASE "kind"
    WHEN 'ARTICLE' THEN '/radar/' || "slug"
    WHEN 'CONCEPT' THEN '/atlas/' || "slug"
    WHEN 'GUIDE' THEN '/academy/' || "slug"
    WHEN 'TOOL' THEN '/tools/' || "slug"
    ELSE '/' || "slug"
  END,
  "search_vector" =
    setweight(to_tsvector('simple', trim(regexp_replace(lower(translate("title", 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN')), '[^a-z0-9]+', ' ', 'g'))), 'A') ||
    setweight(to_tsvector('simple', coalesce("aliases_text", '')), 'A') ||
    setweight(to_tsvector('simple', trim(regexp_replace(lower(translate(coalesce("summary", '') || ' ' || coalesce("body_text", ''), 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN')), '[^a-z0-9]+', ' ', 'g'))), 'B');

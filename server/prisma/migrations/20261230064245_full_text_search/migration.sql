-- Full-text search for "Resource", plus constraints Prisma can't express.
--
-- Config: 'simple' + unaccent instead of 'english'. Keeep is bilingual (EN/FR)
-- and a language-specific stemmer would mangle the other language. Queries
-- MUST use the same normalization:
--   "searchVector" @@ websearch_to_tsquery('simple', unaccent($1))
--
-- Weights: A title, B tags, C description + source, D content + url.
-- The vector is maintained only by the triggers below, never by the app.

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Builds the weighted vector for one resource (tags are looked up by id).
CREATE OR REPLACE FUNCTION resource_search_vector(
  p_id uuid,
  p_title text,
  p_description text,
  p_content text,
  p_url text,
  p_source text
) RETURNS tsvector
LANGUAGE sql STABLE AS $$
  SELECT
    setweight(to_tsvector('simple', unaccent(coalesce(p_title, ''))), 'A') ||
    setweight(to_tsvector('simple', unaccent(coalesce((
      SELECT string_agg(t."name", ' ')
      FROM "ResourceTag" rt
      JOIN "Tag" t ON t."id" = rt."tagId"
      WHERE rt."resourceId" = p_id
    ), ''))), 'B') ||
    setweight(to_tsvector('simple', unaccent(
      coalesce(p_description, '') || ' ' || coalesce(p_source, '')
    )), 'C') ||
    setweight(to_tsvector('simple', unaccent(
      -- cap long prompts/snippets: tsvector has a 1 MB limit
      left(coalesce(p_content, ''), 50000) || ' ' ||
      -- split URLs into words so "vuejs" matches github.com/vuejs/core
      regexp_replace(coalesce(p_url, ''), '[^[:alnum:]]+', ' ', 'g')
    )), 'D')
$$;

-- 1) Resource insert / update of a searchable column.
CREATE OR REPLACE FUNCTION resource_search_vector_trigger() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW."searchVector" := resource_search_vector(
    NEW."id", NEW."title", NEW."description", NEW."content", NEW."url", NEW."source"
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER resource_search_vector_update
BEFORE INSERT OR UPDATE OF "title", "description", "content", "url", "source"
ON "Resource"
FOR EACH ROW EXECUTE FUNCTION resource_search_vector_trigger();

-- 2) Tags added to / removed from resources. Statement-level with transition
--    tables, so tagging with createMany recomputes each resource once.
CREATE OR REPLACE FUNCTION resource_tag_search_refresh() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "Resource" r
  SET "searchVector" = resource_search_vector(
    r."id", r."title", r."description", r."content", r."url", r."source"
  )
  WHERE r."id" IN (SELECT DISTINCT "resourceId" FROM changed_rows);
  RETURN NULL;
END;
$$;

CREATE TRIGGER resource_tag_search_insert
AFTER INSERT ON "ResourceTag"
REFERENCING NEW TABLE AS changed_rows
FOR EACH STATEMENT EXECUTE FUNCTION resource_tag_search_refresh();

CREATE TRIGGER resource_tag_search_delete
AFTER DELETE ON "ResourceTag"
REFERENCING OLD TABLE AS changed_rows
FOR EACH STATEMENT EXECUTE FUNCTION resource_tag_search_refresh();

-- 3) Tag renamed: refresh every resource carrying it.
CREATE OR REPLACE FUNCTION tag_rename_search_refresh() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "Resource" r
  SET "searchVector" = resource_search_vector(
    r."id", r."title", r."description", r."content", r."url", r."source"
  )
  WHERE r."id" IN (SELECT rt."resourceId" FROM "ResourceTag" rt WHERE rt."tagId" = NEW."id");
  RETURN NULL;
END;
$$;

CREATE TRIGGER tag_rename_search_refresh
AFTER UPDATE OF "name" ON "Tag"
FOR EACH ROW WHEN (OLD."name" IS DISTINCT FROM NEW."name")
EXECUTE FUNCTION tag_rename_search_refresh();

-- Indexes (names match the @@index declarations in schema.prisma).
CREATE INDEX "Resource_searchVector_idx" ON "Resource" USING GIN ("searchVector");
CREATE INDEX "Resource_title_idx" ON "Resource" USING GIN ("title" gin_trgm_ops);

-- Constraints.
ALTER TABLE "Resource"
  ADD CONSTRAINT "Resource_rating_check" CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5);

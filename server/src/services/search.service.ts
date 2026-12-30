import { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { SearchQuery } from '../schemas/search.schema.js';
import { getResourcesByIds, type ResourceDto } from './resource.service.js';

// Markers wrapped around matches in `highlight`. The client splits on them and
// renders plain text (no v-html), so user content can never inject markup.
export const HL_START = '⟦'; // ⟦
export const HL_END = '⟧'; // ⟧

/**
 * "vue compos" -> "vue:* & compos:*" for search-as-you-type.
 * Only letters/digits survive, so the string is always a valid tsquery.
 */
function prefixQuery(q: string): string | null {
  const words = q
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu);
  return words?.length ? words.slice(0, 8).map((w) => `${w}:*`).join(' & ') : null;
}

export interface SearchHit {
  resource: ResourceDto;
  highlight: string | null;
}

/**
 * Three ways to match, ranked together:
 * 1. full-text  (websearch syntax: "exact phrase", -exclude, or)
 * 2. prefix     (search-as-you-type: "compos" finds "composition")
 * 3. trigram    (typos in titles: "compositon" finds "Composition")
 */
// Quotes, -exclusions or OR: the user wants exact websearch semantics, so skip the
// looser prefix/typo matchers (they would ignore "-word").
const hasOperators = (q: string) => /"|(^|\s)-\S|\sor\s/i.test(q);

export async function search(userId: string, q: SearchQuery) {
  const strict = hasOperators(q.q);
  const prefix = strict ? null : prefixQuery(q.q);
  const offset = (q.page - 1) * q.pageSize;

  const rows = await prisma.$queryRaw<{ id: string; highlight: string | null; total: bigint }[]>`
    WITH query AS (
      SELECT
        websearch_to_tsquery('simple', unaccent(${q.q})) AS ws,
        ${prefix ? Prisma.sql`to_tsquery('simple', ${prefix})` : Prisma.sql`NULL::tsquery`} AS pre
    ),
    hits AS (
      SELECT
        r."id",
        r."createdAt",
        coalesce(ts_rank_cd(r."searchVector", query.ws), 0) * 2
          + coalesce(ts_rank(r."searchVector", query.pre), 0)
          + word_similarity(${q.q}, r."title") * 0.5 AS rank,
        coalesce(r."description", r."content") AS body,
        coalesce(query.ws, query.pre) AS hl_query
      FROM "Resource" r, query
      WHERE r."userId" = ${userId}::uuid
        AND r."isTrashed" = false
        ${q.includeArchived ? Prisma.empty : Prisma.sql`AND r."isArchived" = false`}
        ${q.type ? Prisma.sql`AND r."type" = ${q.type}::"ResourceType"` : Prisma.empty}
        AND (
          r."searchVector" @@ query.ws
          OR (query.pre IS NOT NULL AND r."searchVector" @@ query.pre)
          OR (${!strict} AND ${q.q} <% r."title")
        )
    )
    SELECT
      "id",
      CASE WHEN body IS NULL THEN NULL ELSE
        ts_headline('simple', left(body, 5000), hl_query,
          ${`StartSel=${HL_START}, StopSel=${HL_END}, MaxWords=30, MinWords=12, MaxFragments=2, FragmentDelimiter=" … "`})
      END AS highlight,
      count(*) OVER () AS total
    FROM hits
    ORDER BY rank DESC, "createdAt" DESC
    LIMIT ${q.pageSize} OFFSET ${offset}
  `;

  const resources = await getResourcesByIds(
    userId,
    rows.map((r) => r.id),
  );
  const highlights = new Map(rows.map((r) => [r.id, r.highlight]));
  const items: SearchHit[] = resources.map((resource) => ({
    resource,
    // Only keep a highlight if it actually contains a match.
    highlight: highlights.get(resource.id)?.includes(HL_START) ? highlights.get(resource.id)! : null,
  }));

  return { items, total: Number(rows[0]?.total ?? 0), page: q.page, pageSize: q.pageSize };
}

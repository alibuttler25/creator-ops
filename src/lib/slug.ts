/**
 * Convert a free-form workspace/team name into a URL-safe slug.
 *
 *   "  Acme   Studios! "  →  "acme-studios"
 *   "Foo / Bar — Baz"    →  "foo-bar-baz"
 *
 * Falls back to a short random token when the input has no slug-safe
 * characters (e.g. emoji-only names).
 */
export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  if (slug.length > 0) return slug;
  return `ws-${Math.random().toString(36).slice(2, 8)}`;
}

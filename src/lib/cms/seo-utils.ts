/**
 * SEO + redirect helpers shared by the admin screens (browser-safe) and the
 * server entry (`resolveRedirect`, server-only at runtime).
 */

export const SEO_LIMITS = {
  titleMin: 30,
  titleMax: 60,
  descriptionMin: 70,
  descriptionMax: 160,
} as const;

export type SeoIssueCode =
  | "title_missing"
  | "title_short"
  | "title_long"
  | "description_missing"
  | "description_short"
  | "description_long"
  | "title_duplicate"
  | "description_duplicate";

export type SeoIssue = {
  code: SeoIssueCode;
  field: "title" | "description";
  severity: "error" | "warning";
  message: string;
};

export type SeoHealth = "ok" | "warning" | "error";

/** Checks a title/description pair against length best practice. Duplicates need the whole set: see `findDuplicates`. */
export function evaluateSeo(title: string | null | undefined, description: string | null | undefined): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const t = (title ?? "").trim();
  const d = (description ?? "").trim();

  if (!t) {
    issues.push({ code: "title_missing", field: "title", severity: "error", message: "SEO title is missing." });
  } else if (t.length < SEO_LIMITS.titleMin) {
    issues.push({
      code: "title_short",
      field: "title",
      severity: "warning",
      message: `SEO title is too short (${t.length}/${SEO_LIMITS.titleMin} characters minimum).`,
    });
  } else if (t.length > SEO_LIMITS.titleMax) {
    issues.push({
      code: "title_long",
      field: "title",
      severity: "warning",
      message: `SEO title is too long (${t.length}/${SEO_LIMITS.titleMax} characters); search engines may truncate it.`,
    });
  }

  if (!d) {
    issues.push({ code: "description_missing", field: "description", severity: "error", message: "Meta description is missing." });
  } else if (d.length < SEO_LIMITS.descriptionMin) {
    issues.push({
      code: "description_short",
      field: "description",
      severity: "warning",
      message: `Meta description is too short (${d.length}/${SEO_LIMITS.descriptionMin} characters minimum).`,
    });
  } else if (d.length > SEO_LIMITS.descriptionMax) {
    issues.push({
      code: "description_long",
      field: "description",
      severity: "warning",
      message: `Meta description is too long (${d.length}/${SEO_LIMITS.descriptionMax} characters); search engines may truncate it.`,
    });
  }

  return issues;
}

/** Worst severity of a list of issues. */
export function healthOf(issues: SeoIssue[]): SeoHealth {
  if (issues.some((i) => i.severity === "error")) return "error";
  if (issues.length > 0) return "warning";
  return "ok";
}

const normaliseForCompare = (v: string | null | undefined) => (v ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Finds duplicate titles / descriptions across a set of items.
 * Returns, per item key, the duplicate issues that apply to it.
 */
export function findDuplicates(items: { key: string; title: string | null | undefined; description: string | null | undefined }[]): Map<string, SeoIssue[]> {
  const byTitle = new Map<string, string[]>();
  const byDescription = new Map<string, string[]>();

  for (const item of items) {
    const t = normaliseForCompare(item.title);
    const d = normaliseForCompare(item.description);
    if (t) byTitle.set(t, [...(byTitle.get(t) ?? []), item.key]);
    if (d) byDescription.set(d, [...(byDescription.get(d) ?? []), item.key]);
  }

  const result = new Map<string, SeoIssue[]>();
  const push = (key: string, issue: SeoIssue) => result.set(key, [...(result.get(key) ?? []), issue]);

  for (const keys of byTitle.values()) {
    if (keys.length < 2) continue;
    for (const key of keys) {
      push(key, {
        code: "title_duplicate",
        field: "title",
        severity: "warning",
        message: `SEO title is shared with ${keys.length - 1} other page${keys.length - 1 === 1 ? "" : "s"}.`,
      });
    }
  }
  for (const keys of byDescription.values()) {
    if (keys.length < 2) continue;
    for (const key of keys) {
      push(key, {
        code: "description_duplicate",
        field: "description",
        severity: "warning",
        message: `Meta description is shared with ${keys.length - 1} other page${keys.length - 1 === 1 ? "" : "s"}.`,
      });
    }
  }
  return result;
}

/** URL-safe slug: lower-case ascii, digits and single hyphens. */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/* ------------------------------------------------------------------ */
/* Redirect helpers                                                    */
/* ------------------------------------------------------------------ */

/** Trims whitespace and removes a trailing slash (except for the root path). */
export function normalisePath(path: string): string {
  const p = path.trim();
  if (p.length > 1 && p.endsWith("/")) return p.replace(/\/+$/, "") || "/";
  return p;
}

/** Returns an error message, or null when the path is acceptable. */
export function validateRedirectPath(path: string, label: string): string | null {
  const p = path.trim();
  if (!p) return `${label} is required.`;
  if (!p.startsWith("/")) return `${label} must start with "/".`;
  if (p.startsWith("//")) return `${label} must be a site path, not a protocol-relative URL.`;
  if (/\s/.test(p)) return `${label} must not contain spaces.`;
  if (p.length > 500) return `${label} is too long.`;
  return null;
}

export type RedirectLike = { id?: string; from_path: string; to_path: string; enabled: boolean };

/**
 * Validates one redirect against the existing set.
 * `existing` should exclude nothing; pass `editingId` to ignore the row being edited.
 */
export function validateRedirect(
  candidate: { from_path: string; to_path: string; status_code: number; enabled: boolean },
  existing: RedirectLike[],
  editingId?: string | null,
): { from?: string; to?: string; general?: string } {
  const errors: { from?: string; to?: string; general?: string } = {};
  const fromErr = validateRedirectPath(candidate.from_path, "From path");
  const toErr = validateRedirectPath(candidate.to_path, "To path");
  if (fromErr) errors.from = fromErr;
  if (toErr) errors.to = toErr;
  if (candidate.status_code !== 301 && candidate.status_code !== 302) errors.general = "Status code must be 301 or 302.";
  if (fromErr || toErr || errors.general) return errors;

  const from = normalisePath(candidate.from_path);
  const to = normalisePath(candidate.to_path);

  if (from === to) {
    errors.to = "A redirect cannot point to itself.";
    return errors;
  }

  const others = existing.filter((r) => r.id !== editingId);
  if (others.some((r) => normalisePath(r.from_path) === from)) {
    errors.from = "A redirect from this path already exists.";
    return errors;
  }

  if (candidate.enabled) {
    const loop = findLoop(from, to, others);
    if (loop) errors.to = `This would create a redirect loop: ${loop.join(" → ")}.`;
  }
  return errors;
}

/** Follows the chain starting at `to`; returns the looping chain if it returns to `from`, otherwise null. */
function findLoop(from: string, to: string, others: RedirectLike[]): string[] | null {
  const map = new Map<string, string>();
  for (const r of others) if (r.enabled) map.set(normalisePath(r.from_path), normalisePath(r.to_path));

  const chain = [from, to];
  const seen = new Set<string>([from]);
  let current = to;
  while (map.has(current)) {
    if (seen.has(current)) return chain;
    seen.add(current);
    const next = map.get(current) as string;
    chain.push(next);
    if (next === from) return chain;
    current = next;
    if (chain.length > 25) return chain;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Server-side redirect resolution                                     */
/* ------------------------------------------------------------------ */

type RedirectEntry = { to: string; status: number };

let cache: { at: number; map: Map<string, RedirectEntry> } | null = null;
const CACHE_MS = 30_000;
const MAX_HOPS = 5;

async function loadRedirectMap(): Promise<Map<string, RedirectEntry>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.map;

  // Dynamic import keeps the service-role client out of browser bundles.
  const { getServiceClient } = await import("@/lib/supabase/server");
  const { data, error } = await getServiceClient()
    .from("redirects")
    .select("from_path,to_path,status_code")
    .eq("enabled", true);

  if (error) throw error;

  const map = new Map<string, RedirectEntry>();
  for (const row of (data ?? []) as { from_path: string; to_path: string; status_code: number | null }[]) {
    map.set(normalisePath(row.from_path), { to: normalisePath(row.to_path), status: row.status_code === 302 ? 302 : 301 });
  }
  cache = { at: Date.now(), map };
  return map;
}

/**
 * Server-only. Looks up an enabled redirect for a request path (query string and hash are ignored).
 * Chains are followed up to a few hops, returning the final destination with the first hop's status.
 * Returns null when there is no redirect or when the database is unreachable (never blocks a page).
 */
export async function resolveRedirect(path: string): Promise<{ to: string; status: number } | null> {
  try {
    const clean = normalisePath(path.split("#")[0].split("?")[0] || "/");
    if (clean.startsWith("/admin")) return null;

    const map = await loadRedirectMap();
    const first = map.get(clean);
    if (!first) return null;

    let destination = first.to;
    const visited = new Set<string>([clean]);
    for (let hop = 0; hop < MAX_HOPS; hop++) {
      if (visited.has(destination)) return null; // loop: do not redirect
      visited.add(destination);
      const next = map.get(destination);
      if (!next) break;
      destination = next.to;
    }
    return { to: destination, status: first.status };
  } catch (err) {
    console.error("resolveRedirect failed", err);
    return null;
  }
}

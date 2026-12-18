import { createServerFn } from "@tanstack/react-start";

import { AREAS, REGION_COUNTS } from "../uk-coverage";
import {
  ACCREDITATIONS,
  CMS_CSR,
  CMS_FAQS,
  CMS_FOOTER,
  CMS_PAGES,
  CMS_PEOPLE,
  CMS_SEO,
  CMS_SOCIAL,
  COMPANY,
  MAIN_NAV,
  NEWS,
  SERVICES,
  type NewsArticle,
  type ServiceItem,
} from "../site-data";

/**
 * Public website content from the CMS (Supabase).
 *
 * `getCmsContent` runs on the server with the public (anon) key, so row level security
 * guarantees only published content is returned. If Supabase is not configured or fails,
 * it returns null and the website keeps showing the content built into the code.
 * `applyCmsContent` copies the result into the same exports the pages already use.
 */

type Row = Record<string, unknown>;

export type CmsContent = {
  settings: Record<string, unknown>;
  pages: Record<string, Row>;
  services: Row[];
  faqs: Row[];
  news: Row[];
  csr: Row[];
  people: Row[];
  accreditations: Row[];
  coverage: { service: string; area_code: string; enabled: boolean }[];
  fetchedAt: number;
};

let serverCache: { at: number; data: CmsContent | null } | null = null;
const TTL_MS = 30_000;

const getCmsContentJson = createServerFn({ method: "GET" }).handler(async (): Promise<string | null> => {
  if (serverCache && Date.now() - serverCache.at < TTL_MS) return serverCache.data ? JSON.stringify(serverCache.data) : null;

  const env = (name: string): string | undefined =>
    (typeof process !== "undefined" ? process.env[name] : undefined) ??
    (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.[name];
  const url = env("VITE_SUPABASE_URL") ?? env("SUPABASE_URL");
  const key = env("VITE_SUPABASE_ANON_KEY") ?? env("SUPABASE_ANON_KEY");
  if (!url || !key) return null;

  try {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const [settings, pages, services, faqs, news, csr, people, accreditations, coverage] = await Promise.all([
      db.from("site_settings").select("key,value"),
      db.from("pages").select("slug,title,content,seo_title,seo_description,og_image"),
      db.from("services").select("*").order("sort_order"),
      db.from("faqs").select("*").order("sort_order"),
      db.from("news_posts").select("*").order("published_at", { ascending: false }),
      db.from("csr_items").select("*").order("sort_order"),
      db.from("people").select("*").order("sort_order"),
      db.from("accreditations").select("*").order("sort_order"),
      db.from("coverage_areas").select("service,area_code,enabled").limit(2000),
    ]);
    if (services.error || settings.error) throw services.error ?? settings.error;

    const data: CmsContent = {
      settings: Object.fromEntries((settings.data ?? []).map((r: Row) => [String(r["key"]), r["value"]])),
      pages: Object.fromEntries((pages.data ?? []).map((r: Row) => [String(r["slug"]), r])),
      services: (services.data ?? []) as Row[],
      faqs: (faqs.data ?? []) as Row[],
      news: (news.data ?? []) as Row[],
      csr: (csr.data ?? []) as Row[],
      people: (people.data ?? []) as Row[],
      accreditations: (accreditations.data ?? []) as Row[],
      coverage: (coverage.data ?? []) as CmsContent["coverage"],
      fetchedAt: Date.now(),
    };
    serverCache = { at: Date.now(), data };
    return JSON.stringify(data);
  } catch (error) {
    console.error("CMS content unavailable, using built-in content:", error);
    serverCache = { at: Date.now() - TTL_MS + 5_000, data: null }; // retry in ~5s
    return null;
  }
});

/** Fetches the CMS content (null when unavailable). Result is sent as JSON text so any CMS value survives the trip. */
export async function getCmsJson(): Promise<string | null> {
  try {
    return await getCmsContentJson();
  } catch {
    return null;
  }
}

export function parseCms(json: string | null | undefined): CmsContent | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as CmsContent;
  } catch {
    return null;
  }
}

export async function getCmsContent(): Promise<CmsContent | null> {
  return parseCms(await getCmsJson());
}

// ---------------------------------------------------------------- apply

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Row => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});
const pick = (o: Row, ...keys: string[]): string => {
  for (const k of keys) if (typeof o[k] === "string" && (o[k] as string).trim()) return o[k] as string;
  return "";
};
const replaceAll = <T,>(target: T[], next: T[]) => {
  target.splice(0, target.length, ...next);
};

let originalRegions: Record<string, string> | null = null;

export function applyCmsContent(c: CmsContent | null): void {
  if (!c) return;
  const company = COMPANY as unknown as Record<string, unknown>;

  // ---- contact details
  const contact = obj(c.settings["contact"]);
  const phone = pick(contact, "phone");
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    const href = pick(contact, "phone_href", "phoneHref") || `tel:+${digits}`;
    company["phone"] = phone;
    company["phoneHref"] = href;
    company["salesPhone"] = phone; // one number is used everywhere
    company["salesPhoneHref"] = href;
    company["whatsapp"] = pick(contact, "whatsapp", "whatsapp_number").replace(/\D/g, "") || digits;
  }
  const email = pick(contact, "email");
  if (email) company["email"] = email;
  if (pick(contact, "reg")) company["reg"] = pick(contact, "reg");
  if (pick(contact, "vat")) company["vat"] = pick(contact, "vat");
  const offices = arr(contact["offices"])
    .map((o) => {
      const ob = obj(o);
      const lines = arr(ob["lines"]).map(String).filter(Boolean);
      return { label: str(ob["label"]), lines: lines.length ? lines : [str(ob["line1"]), str(ob["line2"])].filter(Boolean) };
    })
    .filter((o) => o.label && o.lines.length);
  if (offices.length) company["offices"] = offices;
  const staffUrl = pick(contact, "staff_register_url", "staffRegisterUrl");
  if (staffUrl) company["staffRegisterUrl"] = staffUrl;
  const siaUrl = pick(contact, "sia_url", "siaUrl");
  if (siaUrl) company["siaUrl"] = siaUrl;
  for (const [snake, camel] of [["client_apps", "clientApps"], ["staff_apps", "staffApps"]] as const) {
    const a = obj(contact[snake] ?? contact[camel]);
    if (pick(a, "ios") || pick(a, "android")) {
      const current = obj(company[camel]);
      company[camel] = { ios: pick(a, "ios") || str(current["ios"]), android: pick(a, "android") || str(current["android"]) };
    }
  }

  // ---- social links + footer (Settings > Social links / Footer)
  const social = obj(c.settings["social"]);
  for (const key of Object.keys(CMS_SOCIAL)) delete CMS_SOCIAL[key];
  if (Object.keys(social).length) {
    const clean = (v: string) => (v === "#" ? "" : v);
    CMS_SOCIAL["linkedin"] = clean(pick(social, "linkedin"));
    CMS_SOCIAL["facebook"] = clean(pick(social, "facebook"));
    CMS_SOCIAL["instagram"] = clean(pick(social, "instagram"));
    CMS_SOCIAL["x"] = clean(pick(social, "x", "twitter"));
  }
  const footer = obj(c.settings["footer"]);
  replaceAll(
    CMS_FOOTER.columns,
    arr(footer["columns"])
      .map((col) => {
        const co = obj(col);
        return {
          title: str(co["title"]),
          links: arr(co["links"])
            .map((l) => ({ label: pick(obj(l), "label"), to: pick(obj(l), "path", "to", "href") }))
            .filter((l) => l.label && l.to),
        };
      })
      .filter((col) => col.title && col.links.length),
  );
  CMS_FOOTER.legal = pick(footer, "legal_text", "legal", "copyright");

  // ---- navigation
  const navRaw = c.settings["nav"];
  const navItems = Array.isArray(navRaw) ? navRaw : arr(obj(navRaw)["items"] ?? obj(navRaw)["main"]);
  const nav = navItems
    .map((i, idx) => ({ o: obj(i), idx }))
    .filter(({ o }) => o["visible"] !== false && o["hidden"] !== true && pick(o, "label") && pick(o, "to", "path", "href"))
    .sort((a, b) => (Number(a.o["order"] ?? a.idx) || 0) - (Number(b.o["order"] ?? b.idx) || 0))
    .map(({ o }) => ({ label: pick(o, "label"), to: pick(o, "to", "path", "href"), ...(o["children"] || o["hasChildren"] || o["dropdown"] ? { children: true } : {}) }));
  if (nav.length) replaceAll(MAIN_NAV as unknown as unknown[], nav);

  // ---- services (+ their FAQs)
  if (c.services.length) {
    const faqsByService = new Map<string, { q: string; a: string }[]>();
    for (const f of c.faqs) {
      if (f["scope"] === "service" && f["service_id"]) {
        const list = faqsByService.get(String(f["service_id"])) ?? [];
        list.push({ q: str(f["question"]), a: str(f["answer"]) });
        faqsByService.set(String(f["service_id"]), list);
      }
    }
    const services: ServiceItem[] = c.services.map((r) => ({
      slug: str(r["slug"]),
      title: str(r["title"]),
      short: str(r["short"]),
      image: str(r["image"]),
      alt: str(r["alt"]) || str(r["title"]),
      intro: arr(r["intro"]).map(String),
      includes: arr(r["includes"]).map((x) => ({ title: str(obj(x)["title"]), text: str(obj(x)["text"]) })),
      why: arr(r["why"]).map(String),
      faqs: faqsByService.get(String(r["id"])) ?? [],
      migrated: true,
      featured: Boolean(r["featured"]),
      ...(str(r["seo_title"]) ? { seoTitle: str(r["seo_title"]) } : {}),
      ...(str(r["seo_description"]) ? { seoDescription: str(r["seo_description"]) } : {}),
    }));
    replaceAll(SERVICES, services);
  }

  // ---- global FAQs
  const globalFaqs = c.faqs.filter((f) => f["scope"] === "global").map((f) => ({ question: str(f["question"]), answer: str(f["answer"]) }));
  replaceAll(CMS_FAQS, globalFaqs);

  // ---- news
  const news: NewsArticle[] = c.news.map((r) => ({
    slug: str(r["slug"]),
    title: str(r["title"]),
    date: str(r["published_at"] ?? r["created_at"]).slice(0, 10),
    excerpt: str(r["excerpt"]),
    blocks: arr(r["blocks"]) as NewsArticle["blocks"],
    image: str(r["image_url"]),
    migrated: true,
    ...(str(r["seo_title"]) ? { seoTitle: str(r["seo_title"]) } : {}),
    ...(str(r["seo_description"]) ? { seoDescription: str(r["seo_description"]) } : {}),
  }));
  replaceAll(NEWS, news);

  // ---- team profiles (People page)
  replaceAll(
    CMS_PEOPLE,
    arr(c.people).map((r) => {
      const o = obj(r);
      return { name: str(o["name"]), role: str(o["role"]), bio: str(o["bio"]), photo: str(o["photo_url"]) };
    }),
  );

  // ---- CSR + accreditations
  replaceAll(CMS_CSR, c.csr.map((r) => ({ title: str(r["title"]), text: str(r["body"]), image: str(r["image_url"]) })));
  if (c.accreditations.length) {
    replaceAll(
      ACCREDITATIONS as unknown as unknown[],
      c.accreditations.map((r) => ({ logo: "", logoUrl: str(r["logo_url"]), name: str(r["name"]), note: str(r["note"]), href: str(r["href"]) })),
    );
  }

  // ---- editable page content (About, etc.)
  for (const key of Object.keys(CMS_PAGES)) delete CMS_PAGES[key];
  for (const [slug, row] of Object.entries(c.pages)) CMS_PAGES[slug] = obj(row["content"]);

  // ---- SEO (page titles, descriptions and sharing images)
  for (const key of Object.keys(CMS_SEO.pages)) delete CMS_SEO.pages[key];
  for (const [slug, row] of Object.entries(c.pages)) {
    CMS_SEO.pages[slug] = { title: str(row["seo_title"]).trim(), description: str(row["seo_description"]).trim(), ogImage: str(row["og_image"]).trim() };
  }
  const seoDefaults = obj(c.settings["seo_defaults"]);
  CMS_SEO.defaults = {
    description: pick(seoDefaults, "default_description", "defaultDescription"),
    ogImage: pick(seoDefaults, "default_og_image", "defaultOgImage", "og_image"),
  };

  // ---- coverage map
  if (c.coverage.length) {
    if (!originalRegions) originalRegions = Object.fromEntries(Object.entries(AREAS).map(([k, v]) => [k, v.r]));
    const on = (service: string) => new Set(c.coverage.filter((r) => r.service === service && r.enabled).map((r) => r.area_code));
    const manned = on("manned_guarding");
    const stewards = on("stewards");
    const keyHolding = on("key_holding");
    const counts: Record<string, number> = {};
    for (const [code, area] of Object.entries(AREAS)) {
      const region = originalRegions[code] ?? "";
      const covered = Boolean(region) && (manned.has(code) || stewards.has(code));
      area.r = covered ? region : "";
      area.k = covered && keyHolding.has(code);
      if (covered) counts[region] = (counts[region] ?? 0) + 1;
    }
    for (const region of Object.keys(REGION_COUNTS)) REGION_COUNTS[region] = counts[region] ?? 0;
  }
}

import { createFileRoute } from "@tanstack/react-router";

import { applyCmsContent, getCmsContent } from "../lib/cms/public-content";
import { NEWS, SERVICES } from "../lib/site-data";

const STATIC_PATHS = ["/", "/about-us", "/services", "/people", "/innovation", "/coverage", "/news", "/impact", "/corporate-social-responsibility", "/contact-us", "/privacy-policy"];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        applyCmsContent(await getCmsContent());
        const origin = new URL(request.url).origin;
        const urls = [
          ...STATIC_PATHS.map((p) => ({ loc: p, lastmod: "" })),
          ...SERVICES.map((s) => ({ loc: `/${s.slug}`, lastmod: "" })),
          ...NEWS.map((n) => ({ loc: `/${n.slug}`, lastmod: n.date })),
        ];
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map((u) => `  <url><loc>${origin}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`)
          .join("\n")}\n</urlset>`;
        return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" } });
      },
    },
  },
});

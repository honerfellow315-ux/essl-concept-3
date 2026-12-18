import { CMS_SEO } from "../site-data";
import { getPageSchema } from "./page-content-schemas";

type Meta =
  { title: string } | { name: string; content: string } | { property: string; content: string };

/**
 * Search listing for a page: the SEO title, description and sharing image saved in the admin panel
 * (Content > Pages, or Website > SEO), falling back to the built-in text for that page.
 */
export function pageSeoMeta(slug: string): Meta[] {
  const def = getPageSchema(slug);
  const saved = CMS_SEO.pages[slug];
  const title = saved?.title || def?.defaultSeoTitle || "ESSL";
  const description =
    saved?.description || def?.defaultSeoDescription || CMS_SEO.defaults.description || "";
  const image = saved?.ogImage || CMS_SEO.defaults.ogImage;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    ...(image
      ? [
          { property: "og:image", content: image },
          { name: "twitter:image", content: image },
        ]
      : []),
  ];
}

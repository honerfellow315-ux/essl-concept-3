import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, PageHero, QuoteBand } from "../components/page-parts";
import { SERVICES } from "../lib/site-data";
import { heroImage, insightsImage, patrolImage } from "../lib/images";
import { emTitle, getPage, items, strList, txt } from "../lib/cms/page-content";

export const Route = createFileRoute("/services")({
  head: () => ({ meta: pageSeoMeta("services") }),
  component: ServicesPage,
});

function ServicesPage() {
  const c = getPage("services");
  return (
    <SiteLayout>
      <PageHero
        eyebrow={txt(c.hero.eyebrow)}
        title={emTitle(c.hero.title, c.hero.titleEm)}
        lead={txt(c.hero.lead) || undefined}
        image={txt(c.hero.image, heroImage.url)}
        crumbs={[{ label: "Services" }]}
      />
      <section className="section page-section">
        <div className="shell">
          <ul className="sv-grid">
            {SERVICES.map((s) => (
              <li key={s.slug}>
                <Link to="/$slug" params={{ slug: s.slug }} className="sv-item">
                  <div className="sv-photo">
                    <img src={s.image === patrolImage.url ? insightsImage.url : s.image} alt={s.alt} loading="lazy" />
                  </div>
                  <h2>
                    {s.title}
                    <ArrowUpRight size={20} aria-hidden="true" />
                  </h2>
                  <p>{s.short}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <AccreditationStrip />
      <QuoteBand />
    </SiteLayout>
  );
}

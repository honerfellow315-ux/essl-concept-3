import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { NEWS } from "../lib/site-data";
import { insightsImage } from "../lib/images";

export const Route = createFileRoute("/news")({
  head: () => ({
    meta: [
      { title: "News & Insights | ESSL" },
      { name: "description", content: "News and insights from European Security Services (London) Limited." },
    ],
  }),
  component: NewsPage,
});

function NewsPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="News & insights"
        title={<>Security, <em>considered.</em></>}
        lead="Guidance and updates from the ESSL team."
        image={insightsImage.url}
        crumbs={[{ label: "News" }]}
      />
      <section className="section page-section">
        <div className="shell">
          <div className="card-grid three">
            {NEWS.map((n) => (
              <Reveal key={n.slug}>
                <Link to="/$slug" params={{ slug: n.slug }} className="service-card">
                  <img src={n.image} alt="" loading="lazy" />
                  <div>
                    <small>{new Date(n.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</small>
                    <h3>{n.title}</h3>
                    <p>{n.excerpt}</p>
                    <span>
                      Read more <ArrowUpRight size={14} />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

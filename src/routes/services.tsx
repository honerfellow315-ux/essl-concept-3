import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, PageHero, QuoteBand } from "../components/page-parts";
import { SERVICES } from "../lib/site-data";
import { heroImage, insightsImage, patrolImage } from "../lib/images";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Security Services | ESSL" },
      { name: "description", content: "Manned guarding, door supervision, construction, event and retail security, mobile patrols, key holding, remote monitoring, dog handlers and close protection across the UK." },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Our services"
        title={<>Advanced security solutions <em>for every space.</em></>}
        lead="From a single door supervisor to full site security, every ESSL service is tailored to your premises, your people and your level of risk."
        image={heroImage.url}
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

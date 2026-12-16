import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { SERVICES } from "../lib/site-data";
import { heroImage } from "../lib/images";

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
          <div className="card-grid three">
            {SERVICES.map((s, i) => (
              <Reveal key={s.slug} delay={(i % 3) * 0.06}>
                <Link to="/$slug" params={{ slug: s.slug }} className="service-card">
                  <img src={s.image} alt={s.alt} loading="lazy" />
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.short}</p>
                    <span>
                      Learn more <ArrowUpRight size={14} />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <AccreditationStrip />
      <QuoteBand />
    </SiteLayout>
  );
}

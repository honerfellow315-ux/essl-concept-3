import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { ACCREDITATIONS, SHOW_DRAFT_NOTES } from "../lib/site-data";
import { aboutDetailImage } from "../lib/images";

export const Route = createFileRoute("/corporate-social-responsibility")({
  head: () => ({
    meta: [
      { title: "Corporate Social Responsibility | ESSL" },
      { name: "description", content: "Corporate Social Responsibility at European Security Services (London) Limited." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Corporate social responsibility"
        title="A responsible security partner."
        lead="European Security Services (London) Limited is committed to social value, safety and the communities it serves."
        image={aboutDetailImage.url}
        crumbs={[{ label: "Corporate Social Responsibility" }]}
      />
      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            {SHOW_DRAFT_NOTES && <span className="draft-note">Content being migrated from esslondon.com</span>}
            <Eyebrow>Our commitments</Eyebrow>
            <p>Full page content is migrated from the existing website during the content phase. Our certificates are available to download below.</p>
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <h3>Certificates</h3>
            <ul className="check-list">
              {ACCREDITATIONS.map((a) => (
                <li key={a.name}>
                  <a href={a.href} target="_blank" rel="noreferrer">{a.name}</a>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

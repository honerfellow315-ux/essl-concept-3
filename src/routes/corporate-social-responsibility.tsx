import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { ACCREDITATIONS, CMS_CSR } from "../lib/site-data";
import { aboutDetailImage } from "../lib/images";

export const Route = createFileRoute("/corporate-social-responsibility")({
  head: () => ({
    meta: [
      { title: "Corporate Social Responsibility | ESSL" },
      { name: "description", content: "Corporate Social Responsibility at European Security Services (London) Limited: charities, employee fundraising, environment and workplace." },
    ],
  }),
  component: Page,
});

const PILLARS = [
  {
    title: "Charities we support",
    text: "Corporate Social Responsibility is more than a policy. It’s our promise to care for communities, protect environment, and support people.",
    image: "/images/csr-charities.png",
  },
  {
    title: "Employee fundraising",
    text: "Our colleagues take part in charity runs, walks, and events to support great causes. We proudly back their efforts and often match funds to increase impact.",
    image: "/images/csr-fundraising.png",
  },
  {
    title: "Environment",
    text: "Our colleagues take part in charity runs, walks, and events to support great causes. We proudly back their efforts and often match funds to increase impact.",
    image: "/images/csr-environment.png",
  },
  {
    title: "Workplace",
    text: "Our colleagues take part in charity runs, walks, and events to support great causes. We proudly back their efforts and often match funds to increase impact.",
    image: "/images/csr-workplace.jpg",
  },
];

function Page() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Corporate social responsibility"
        title="A responsible security partner."
        lead="Corporate Social Responsibility is more than a policy. It’s our promise to care for communities, protect environment, and support people."
        image={aboutDetailImage.url}
        crumbs={[{ label: "Corporate Social Responsibility" }]}
      />
      <section className="section page-section">
        <div className="shell">
          <Eyebrow>Our commitments</Eyebrow>
          <div className="card-grid two">
            {(CMS_CSR.length ? CMS_CSR : PILLARS).map((p, i) => (
              <Reveal key={p.title} className="info-card csr-card" delay={i * 0.06}>
                <img src={p.image} alt={p.title} loading="lazy" />
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="section page-section is-tint">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>Certificates</Eyebrow>
            <h2>Accreditations and certifications</h2>
            <p>Our certificates are available to view below.</p>
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <ul className="check-list">
              {ACCREDITATIONS.map((a) => (
                <li key={a.name}>
                  {a.href ? <a href={a.href} target="_blank" rel="noreferrer">{a.name}</a> : a.name}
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

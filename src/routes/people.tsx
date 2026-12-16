import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY, SHOW_DRAFT_NOTES } from "../lib/site-data";
import { aboutCompanyImage } from "../lib/images";

export const Route = createFileRoute("/people")({
  head: () => ({
    meta: [
      { title: "Our People | ESSL" },
      { name: "description", content: "Our people are our greatest asset. A culture of respect and safety, with training and career advancement opportunities." },
    ],
  }),
  component: PeoplePage,
});

function PeoplePage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="People"
        title={<>Our people are <em>our greatest asset.</em></>}
        lead="We foster a culture of respect and safety, offering training and career advancement opportunities."
        image={aboutCompanyImage.url}
        crumbs={[{ label: "People" }]}
      >
        <div className="page-hero-actions">
          <a className="button button-primary" href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">
            Register as staff <ArrowUpRight size={15} />
          </a>
        </div>
      </PageHero>
      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            {SHOW_DRAFT_NOTES && <span className="draft-note">Content being migrated from esslondon.com</span>}
            <Eyebrow>Join ESSL</Eyebrow>
            <h2>Security officers who are licensed, vetted and supported.</h2>
            <p>
              Every ESSL officer is SIA-licensed, thoroughly vetted and continually trained, and backed by a 24/7
              control room. Staff register through our secure portal and use the official Staff App for shifts and
              book-on/off.
            </p>
            <p>
              <Link className="text-link" to="/corporate-social-responsibility">
                Corporate social responsibility <ArrowUpRight size={14} />
              </Link>
            </p>
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <h3>Official Staff App</h3>
            <p>
              <a href={COMPANY.staffApps.ios} target="_blank" rel="noreferrer">Download for iOS</a>
              <br />
              <a href={COMPANY.staffApps.android} target="_blank" rel="noreferrer">Download for Android</a>
            </p>
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

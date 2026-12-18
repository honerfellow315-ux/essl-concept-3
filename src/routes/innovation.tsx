import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Clock3, FileClock, Headphones, MapPin, MessageCircle, Smartphone } from "lucide-react";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";
import { insightsImage } from "../lib/images";
import { emTitle, getPage, items, strList, txt } from "../lib/cms/page-content";

export const Route = createFileRoute("/innovation")({
  head: () => ({ meta: pageSeoMeta("innovation") }),
  component: InnovationPage,
});

const FEATURE_ICONS = [CalendarDays, Headphones, MessageCircle, Clock3, MapPin, FileClock];

function InnovationPage() {
  const c = getPage("innovation");
  return (
    <SiteLayout>
      <PageHero
        eyebrow={txt(c.hero.eyebrow)}
        title={emTitle(c.hero.title, c.hero.titleEm)}
        lead={txt(c.hero.lead) || undefined}
        image={txt(c.hero.image, insightsImage.url)}
        crumbs={[{ label: "Innovation" }]}
      >
        <div className="page-hero-actions">
          <a className="button button-primary" href={COMPANY.clientApps.ios} target="_blank" rel="noreferrer">
            <Smartphone size={15} /> Client App · iOS
          </a>
          <a className="button button-glass" href={COMPANY.clientApps.android} target="_blank" rel="noreferrer">
            Client App · Android
          </a>
        </div>
      </PageHero>
      <section className="section page-section">
        <div className="shell">
          <Eyebrow>{c.features.eyebrow}</Eyebrow>
          <div className="card-grid three">
            {items(c.features.items).map((f, i) => {
              const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length];
              return (
                <Reveal key={txt(f.title)} delay={(i % 3) * 0.06} className="info-card">
                  <Icon size={22} />
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      <section className="section page-section is-tint">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>{c.realtime.eyebrow}</Eyebrow>
            <h2>{c.realtime.title}</h2>
            <p>{c.realtime.text}</p>
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <h3>{c.apps.title}</h3>
            <p>
              <a href={COMPANY.clientApps.ios} target="_blank" rel="noreferrer">Client App · iOS</a>
              <br />
              <a href={COMPANY.clientApps.android} target="_blank" rel="noreferrer">Client App · Android</a>
              <br />
              <a href={COMPANY.staffApps.ios} target="_blank" rel="noreferrer">Staff App · iOS</a>
              <br />
              <a href={COMPANY.staffApps.android} target="_blank" rel="noreferrer">Staff App · Android</a>
            </p>
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

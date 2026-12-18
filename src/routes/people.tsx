import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { CMS_PEOPLE, COMPANY } from "../lib/site-data";
import { emTitle, getPage, strList, txt } from "../lib/cms/page-content";
import { aboutCompanyImage } from "../lib/images";

export const Route = createFileRoute("/people")({
  head: () => ({ meta: pageSeoMeta("people") }),
  component: PeoplePage,
});

function PeoplePage() {
  const c = getPage("people");
  return (
    <SiteLayout>
      <PageHero
        eyebrow={txt(c.hero.eyebrow)}
        title={emTitle(c.hero.title, c.hero.titleEm)}
        lead={txt(c.hero.lead) || undefined}
        image={txt(c.hero.image, aboutCompanyImage.url)}
        crumbs={[{ label: "People" }]}
      >
        {txt(c.hero.ctaLabel) && (
          <div className="page-hero-actions">
            <a className="button button-primary" href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">
              {c.hero.ctaLabel} <ArrowUpRight size={15} />
            </a>
          </div>
        )}
      </PageHero>

      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>{c.careers.eyebrow}</Eyebrow>
            <h2>{c.careers.title}</h2>
            {strList(c.careers.paragraphs).map((para) => (
              <p key={para}>{para}</p>
            ))}
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <h3>Official Staff App</h3>
            <p>
              <a href={COMPANY.staffApps.ios} target="_blank" rel="noreferrer">Download for iOS</a>
              <br />
              <a href={COMPANY.staffApps.android} target="_blank" rel="noreferrer">Download for Android</a>
            </p>
            <p>
              <a href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">Register now</a>
            </p>
          </Reveal>
        </div>
      </section>

      {CMS_PEOPLE.length > 0 && (
        <section className="section page-section" id="team">
          <div className="shell">
            <Eyebrow>Our people</Eyebrow>
            <div className="card-grid three">
              {CMS_PEOPLE.map((person, i) => (
                <Reveal key={`${person.name}-${i}`} className="info-card people-card" delay={(i % 3) * 0.06}>
                  {person.photo && <img src={person.photo} alt={person.name} loading="lazy" />}
                  <h3>{person.name}</h3>
                  {person.role && <small>{person.role}</small>}
                  {person.bio && <p>{person.bio}</p>}
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section page-section is-tint">
        <div className="shell prose">
          <Reveal>
            <Eyebrow>{c.difference.eyebrow}</Eyebrow>
            <h2>{c.difference.title}</h2>
            {strList(c.difference.paragraphs).map((para) => (
              <p key={para}>{para}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell prose">
          <Reveal>
            <Eyebrow>{c.role.eyebrow}</Eyebrow>
            <h2>{c.role.title}</h2>
            {strList(c.role.paragraphs).map((para) => (
              <p key={para}>{para}</p>
            ))}
            {txt(c.role.linkLabel) && (
              <p>
                <Link className="text-link" to="/corporate-social-responsibility">
                  {c.role.linkLabel} <ArrowUpRight size={14} />
                </Link>
              </p>
            )}
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

import { createFileRoute } from "@tanstack/react-router";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";
import { emTitle, getPage, items, strList, txt } from "../lib/cms/page-content";
import { aboutCompanyImage, aboutDetailImage, founderImage } from "../lib/images";

export const Route = createFileRoute("/about-us")({
  head: () => ({ meta: pageSeoMeta("about-us") }),
  component: AboutPage,
});

function AboutPage() {
  // Text and images edited in the admin panel (Content > Pages > About us). Built-in content is the fallback.
  const c = getPage("about-us");
  const story = c.story;
  const founder = c.founder;
  const purpose = [
    ["Our mission", txt(c.purpose.mission)],
    ["Our vision", txt(c.purpose.vision)],
    ["Our goal", txt(c.purpose.goal)],
  ].filter(([, text]) => text);
  const founderName = txt(founder.name, "Michael Andreou");
  return (
    <SiteLayout>
      <PageHero
        eyebrow={txt(c.hero.eyebrow)}
        title={emTitle(c.hero.title, c.hero.titleEm)}
        lead={txt(c.hero.lead) || undefined}
        image={txt(c.hero.image, aboutCompanyImage.url)}
        crumbs={[{ label: "About us" }]}
      />
      <section className="section page-section">
        <div className="shell ab-story">
          <Reveal className="ab-copy">
            <h2>{story.title}</h2>
            {txt(story.lead) && <p className="ab-lead">{story.lead}</p>}
            {strList(story.paragraphs).map((para) => (
              <p key={para}>{para}</p>
            ))}
            <a className="ab-call" href={COMPANY.salesPhoneHref}>
              <span>{story.callLabel}</span>
              <strong>{COMPANY.salesPhone}</strong>
            </a>
          </Reveal>
          <figure className="ab-photo">
            <img src={txt(story.photo, aboutDetailImage.url)} alt={txt(story.photoAlt)} />
            {txt(story.caption) && <figcaption>{story.caption}</figcaption>}
          </figure>
        </div>
      </section>

      <section className="section page-section ab-founder-section">
        <div className="shell ab-founder">
          <Reveal>
            <figure className="ab-founder-photo">
              <img
                src={txt(founder.photo, founderImage.url)}
                alt={txt(founder.photoAlt, `${founderName}, founder of ESSL`)}
                loading="lazy"
              />
              <figcaption>
                <strong>{founderName}</strong>
                <span>{founder.roleLabel}</span>
              </figcaption>
            </figure>
          </Reveal>
          <Reveal className="ab-founder-copy" delay={0.1}>
            <span className="ab-founder-eyebrow">{founder.eyebrow}</span>
            <h2>{founder.heading}</h2>
            {strList(founder.paragraphs).map((para) => (
              <p key={para}>{para}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section page-section ab-dark">
        <div className="shell ab-split">
          <h2 className="ab-sticky">{c.purpose.heading}</h2>
          <div>
            {purpose.map(([t, d]) => (
              <div key={t} className="ab-row">
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <h2>{c.commitments.heading}</h2>
          <div className="ab-pair">
            {items(c.commitments.items).map((item) => (
              <article key={txt(item.title)}>
                {txt(item.image) && <img src={item.image} alt="" loading="lazy" />}
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section is-tint">
        <div className="shell ab-split">
          <h2 className="ab-sticky">{c.reasons.heading}</h2>
          <dl className="ab-facts">
            {items(c.reasons.items).map((r) => (
              <div key={txt(r.title)}>
                <dt>{r.title}</dt>
                <dd>{r.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <h2>{c.offices.heading}</h2>
          <div className="ab-offices">
            {COMPANY.offices.map((o) => (
              <address key={o.label}>
                <h3>{o.label}</h3>
                {o.lines[0]}
                <br />
                {o.lines[1]}
              </address>
            ))}
          </div>
        </div>
      </section>
      <AccreditationStrip />
      <QuoteBand />
    </SiteLayout>
  );
}

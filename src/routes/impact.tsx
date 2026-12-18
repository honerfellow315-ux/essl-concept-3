import { createFileRoute } from "@tanstack/react-router";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { aboutDetailImage } from "../lib/images";
import { emTitle, getPage, items, strList, txt } from "../lib/cms/page-content";

export const Route = createFileRoute("/impact")({
  head: () => ({ meta: pageSeoMeta("impact") }),
  component: Page,
});

function Page() {
  const c = getPage("impact");
  const pillars = items(c.pillars);
  return (
    <SiteLayout>
      <PageHero
        eyebrow={txt(c.hero.eyebrow)}
        title={emTitle(c.hero.title, c.hero.titleEm)}
        lead={txt(c.hero.lead) || undefined}
        image={txt(c.hero.image, aboutDetailImage.url)}
        crumbs={[{ label: "Impact" }]}
      />
      {pillars.map((p, i) => (
        <section key={p.title} className={`section page-section${i % 2 === 1 ? " is-tint" : ""}`}>
          <div className="shell split">
            <Reveal className="split-copy">
              <Eyebrow>{p.title}</Eyebrow>
              <h2>{p.title}</h2>
              <p>{p.lead}</p>
              <ul className="check-list">
                {strList(p.points).map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              <p className="impact-promise">
                <strong>{p.promiseLabel}:</strong> {p.promise}
              </p>
            </Reveal>
            <Reveal className="split-media" delay={0.1}>
              {txt(p.image) && <img src={p.image} alt={txt(p.imageAlt, p.title)} loading="lazy" />}
            </Reveal>
          </div>
        </section>
      ))}
      <QuoteBand />
    </SiteLayout>
  );
}

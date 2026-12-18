import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import {
  COMPANY,
  SERVICES,
  SHOW_DRAFT_NOTES,
  TESTIMONIALS,
  articleBySlug,
  serviceBySlug,
} from "../lib/site-data";

export const Route = createFileRoute("/$slug")({
  loader: ({ params }) => {
    const service = serviceBySlug(params.slug);
    const article = articleBySlug(params.slug);
    if (!service && !article) throw notFound();
    return { service, article };
  },
  head: ({ loaderData }) => {
    const title = loaderData?.service?.seoTitle ?? loaderData?.article?.seoTitle ?? loaderData?.service?.title ?? loaderData?.article?.title ?? "ESSL";
    const description = loaderData?.service?.seoDescription ?? loaderData?.article?.seoDescription ?? loaderData?.service?.short ?? loaderData?.article?.excerpt ?? "";
    return {
      meta: [
        { title: `${title} | ESSL` },
        { name: "description", content: description },
        { property: "og:title", content: `${title} | ESSL` },
        { property: "og:description", content: description },
      ],
    };
  },
  component: SlugPage,
});

function SlugPage() {
  const { service, article } = Route.useLoaderData();
  return <SiteLayout>{service ? <ServicePage slug={service.slug} /> : article ? <ArticlePage slug={article.slug} /> : null}</SiteLayout>;
}

function ServicePage({ slug }: { slug: string }) {
  const s = serviceBySlug(slug);
  if (!s) return null;
  const others = SERVICES.filter((x) => x.slug !== s.slug).slice(0, 4);
  return (
    <>
      <PageHero
        eyebrow="Our services"
        title={s.title}
        lead={s.short}
        image={s.image}
        crumbs={[{ label: "Services", to: "/services" }, { label: s.title }]}
      >
        <div className="page-hero-actions">
          <Link className="button button-primary" to="/contact-us">
            Request a quote <ArrowUpRight size={15} />
          </Link>
          <a className="button button-glass" href={COMPANY.phoneHref}>
            {COMPANY.phone}
          </a>
        </div>
      </PageHero>

      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            {SHOW_DRAFT_NOTES && !s.migrated && <span className="draft-note">Content being migrated from esslondon.com</span>}
            {s.intro.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </Reveal>
          <Reveal className="split-media" delay={0.1}>
            <img src={s.image} alt={s.alt} loading="lazy" />
          </Reveal>
        </div>
      </section>

      {s.includes.length > 0 && (
        <section className="section page-section is-tint">
          <div className="shell">
            <Eyebrow>Our {s.title} services include</Eyebrow>
            <div className="card-grid">
              {s.includes.map((i, n) => (
                <Reveal key={i.title} delay={n * 0.06} className="info-card">
                  <h3>{i.title}</h3>
                  {i.text && <p>{i.text}</p>}
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>Why choose ESSL</Eyebrow>
            <h2>Why choose ESSL for {s.title}?</h2>
            <ul className="check-list">
              {s.why.map((w) => (
                <li key={w}>
                  <Check size={16} /> {w}
                </li>
              ))}
            </ul>
          </Reveal>
          {s.faqs.length > 0 && (
            <Reveal className="faq-stack" delay={0.1}>
              {s.faqs.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </Reveal>
          )}
        </div>
      </section>

      <section className="section page-section is-tint">
        <div className="shell">
          <Eyebrow>What clients say</Eyebrow>
          <div className="card-grid two">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="quote-card">
                <blockquote>{t.quote}</blockquote>
                <figcaption>
                  <strong>{t.name}</strong> {t.role}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <Eyebrow>More services</Eyebrow>
          <div className="card-grid four">
            {others.map((o) => (
              <Link key={o.slug} to="/$slug" params={{ slug: o.slug }} className="service-tile">
                <img src={o.image} alt="" loading="lazy" />
                <span>{o.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <AccreditationStrip />
      <QuoteBand />
    </>
  );
}

function ArticlePage({ slug }: { slug: string }) {
  const a = articleBySlug(slug);
  if (!a) return null;
  return (
    <>
      <PageHero
        eyebrow="News & insights"
        title={a.title}
        lead={new Date(a.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        image={a.image}
        crumbs={[{ label: "News", to: "/news" }, { label: "Article" }]}
      />
      <section className="section page-section">
        <div className="shell prose">
          {SHOW_DRAFT_NOTES && !a.migrated && <span className="draft-note">Article text being migrated from esslondon.com</span>}
          {a.blocks.map((b, i) =>
            b.type === "h" ? (
              <h2 key={i} className="article-h">{b.text}</h2>
            ) : b.type === "p" ? (
              <p key={i}>{b.text}</p>
            ) : (
              <ul key={i} className="article-list">
                {b.items.map((it) => (
                  <li key={it.text}>
                    {it.term && <strong>{it.term}: </strong>}
                    {it.text}
                  </li>
                ))}
              </ul>
            ),
          )}
          <Link className="text-link" to="/news">
            Back to all news <ArrowUpRight size={14} />
          </Link>
        </div>
      </section>
      <QuoteBand />
    </>
  );
}

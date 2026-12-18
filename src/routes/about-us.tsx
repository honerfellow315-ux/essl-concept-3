import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { CMS_PAGES, COMPANY, YEARS_OF_EXPERIENCE } from "../lib/site-data";
import { aboutCompanyImage, aboutDetailImage, aboutTeamImage, commercialImage, founderImage } from "../lib/images";

export const Route = createFileRoute("/about-us")({
  head: () => ({
    meta: [
      { title: "About ESSL | European Security Services (London)" },
      { name: "description", content: "ESSL is a trusted name in security across London, Leeds and the north of England: dependable, responsive, high-quality security services since 2003." },
    ],
  }),
  component: AboutPage,
});

const PLACES = ["London", "Leeds", "Bradford", "Darlington", "Newcastle", "Middlesbrough", "Hull", "York"];

const PURPOSE = [
  ["Our mission", "At ESSL, our mission is to deliver innovative and dependable security solutions that protect people, property, and peace of mind. We are dedicated to excellence, continual improvement, and earning the trust of our clients through integrity and performance."],
  ["Our vision", "To be a leading force in the security industry by setting new standards in reliability, technology, and customer satisfaction. ESSL envisions a safer environment for all, driven by smart solutions and trusted service."],
  ["Our goal", "To consistently provide reliable, tailored, and forward-thinking security services that meet evolving challenges. We strive to safeguard communities and businesses while building lasting partnerships based on trust and results."],
];

const FOUNDER_STORY = [
  "Michael Andreou established European Security Services London Ltd in 2003.",
  "With over 25 years of experience before founding the business, Michael\u2019s passion and expertise have always been within the security sector.",
  "With a reputable name in the West End of London, ESSL grew steadily across the capital and then into the home counties.",
  "After serving countless clients and supporting many businesses over the years, a decision was made to open a second office in Leeds. This has rapidly accelerated growth and created a support network across the country.",
  "Significant investment in technology is a testament to Michael\u2019s commitment to the business.",
];

const COMMITMENT = [
  ["People-driven culture", "Our team is our greatest asset. We foster an environment of respect, recognition, and open communication, ensuring every team member feels empowered.", aboutTeamImage.url],
  ["Trusted partnerships", "We don\u2019t just provide a service\u2014we build lasting relationships. ESSL is dedicated to cultivating long-term partnerships founded on trust, transparency, and mutual growth.", commercialImage.url],
];

const REASONS = [
  ["Founded in 2003", `${YEARS_OF_EXPERIENCE} years of professional protection.`],
  ["Nationwide coverage", "Postcode-area coverage across the UK, from London to Leeds and beyond."],
  ["24/7 support", "Our control room and operations team work around the clock."],
  ["Client application", "Schedules, book-on/off, patrol logs and timesheets in your pocket."],
];

const asStr = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v : d);
const asList = (v: unknown, d: string[]) => {
  const l = Array.isArray(v) ? v.map(String).filter((x) => x.trim()) : [];
  return l.length ? l : d;
};
const withYears = (t: string) => t.replace("{years}", String(YEARS_OF_EXPERIENCE));

function AboutPage() {
  // Text edited in the admin panel (Pages > About us) wins; built-in text is the fallback.
  const cms = (CMS_PAGES["about-us"] ?? {}) as Record<string, any>;
  const founderCms = (cms.founder ?? {}) as Record<string, unknown>;
  const founderParas = asList(founderCms.paragraphs, FOUNDER_STORY);
  const founderPhoto = asStr(founderCms.photo, founderImage.url);
  const founderName = asStr(founderCms.name, "Michael Andreou");
  const purposeCms = Array.isArray(cms.purpose) ? (cms.purpose as { title?: string; text?: string }[]).filter((p) => p?.title && p?.text).map((p) => [p.title!, p.text!]) : [];
  const purpose = purposeCms.length ? purposeCms : PURPOSE;
  return (
    <SiteLayout>
      <PageHero
        eyebrow="About us"
        title={<>Protecting homes, businesses <em>and peace.</em></>}
        lead="ESSL is a trusted name in security across London and beyond, founded in 2003."
        image={aboutCompanyImage.url}
        crumbs={[{ label: "About us" }]}
      />
      <section className="section page-section">
        <div className="shell ab-story">
          <Reveal className="ab-copy">
            <h2>Built on {YEARS_OF_EXPERIENCE} years of security experience</h2>
            <p className="ab-lead">
              ESSL was founded to provide specialist security services tailored to ensure the safety of people and property.
            </p>
            <p>
              ESSL is committed to delivering tailored security solutions not only within London but also in surrounding
              regions including {PLACES.slice(1).join(", ")} and more.
            </p>
            <p>
              From the bustling streets of Central London to the quiet surroundings of Hyde Park, our experienced team
              ensures safety with professionalism and precision. Our mission is to provide peace of mind through
              dependable, responsive, and high-quality security services, making us a reliable partner in today&rsquo;s
              ever-evolving security environment.
            </p>
            <a className="ab-call" href={COMPANY.salesPhoneHref}>
              <span>Call directly, 24/7</span>
              <strong>{COMPANY.salesPhone}</strong>
            </a>
          </Reveal>
          <figure className="ab-photo">
            <img src={aboutDetailImage.url} alt="ESSL security professional" />
            <figcaption>
              Our foundation and strength of our business is the very people that protect our clients daily. Our staff are
              experienced, and tailor trained to meet client standards. As a business we emphasise on innovative solutions
              and technology to support our services.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section page-section ab-founder-section">
        <div className="shell ab-founder">
          <Reveal>
            <figure className="ab-founder-photo">
              <img src={founderPhoto} alt={`${founderName}, founder of ESSL`} loading="lazy" />
              <figcaption>
                <strong>{founderName}</strong>
                <span>Founder, ESSL</span>
              </figcaption>
            </figure>
          </Reveal>
          <Reveal className="ab-founder-copy" delay={0.1}>
            <span className="ab-founder-eyebrow">{asStr(founderCms.eyebrow, "Our founder")}</span>
            <h2>{asStr(founderCms.heading, "A career built in security")}</h2>
            {founderParas.map((para) => (
              <p key={para}>{para}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section page-section ab-dark">
        <div className="shell ab-split">
          <h2 className="ab-sticky">What we work towards</h2>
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
          <h2>Delivering security with excellence</h2>
          <div className="ab-pair">
            {COMMITMENT.map(([t, d, img]) => (
              <article key={t}>
                <img src={img} alt="" loading="lazy" />
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section is-tint">
        <div className="shell ab-split">
          <h2 className="ab-sticky">Why choose ESSL</h2>
          <dl className="ab-facts">
            {REASONS.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <h2>Our offices</h2>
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

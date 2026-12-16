import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { AccreditationStrip, Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY, YEARS_OF_EXPERIENCE } from "../lib/site-data";
import { aboutCompanyImage, aboutDetailImage } from "../lib/images";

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

function AboutPage() {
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
        <div className="shell split">
          <Reveal className="split-copy">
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
            <p>
              Call directly, 24/7: <a href={COMPANY.salesPhoneHref}>{COMPANY.salesPhone}</a>
            </p>
          </Reveal>
          <Reveal className="split-media" delay={0.1}>
            <img src={aboutDetailImage.url} alt="ESSL security professional" loading="lazy" />
          </Reveal>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell prose">
          <Reveal>
            <Eyebrow>Complete range of professional security management services</Eyebrow>
            <blockquote className="about-quote">
              <p>
                Built on {YEARS_OF_EXPERIENCE} years of security experience, ESSL was founded to provide specialist security
                services tailored to ensure the safety of people and property.
              </p>
              <p>
                Our foundation and strength of our business is the very people that protect our clients daily. Our staff are
                experienced, and tailor trained to meet client standards.
              </p>
              <p>
                As a business we emphasise on innovative solutions and technology to support our services.
              </p>
            </blockquote>
          </Reveal>
        </div>
      </section>

      <section className="section page-section is-tint">
        <div className="shell">
          <Eyebrow>Mission, vision and goal</Eyebrow>
          <div className="card-grid three">
            {[
              [
                "Our Mission",
                "At ESSL, our mission is to deliver innovative and dependable security solutions that protect people, property, and peace of mind. We are dedicated to excellence, continual improvement, and earning the trust of our clients through integrity and performance.",
              ],
              [
                "Our Vision",
                "To be a leading force in the security industry by setting new standards in reliability, technology, and customer satisfaction. ESSL envisions a safer environment for all, driven by smart solutions and trusted service.",
              ],
              [
                "Our Goal",
                "To consistently provide reliable, tailored, and forward-thinking security services that meet evolving challenges. We strive to safeguard communities and businesses while building lasting partnerships based on trust and results.",
              ],
            ].map(([t, d]) => (
              <Reveal key={t} className="info-card">
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <Eyebrow>Our commitment</Eyebrow>
          <h2>Delivering security with excellence</h2>
          <div className="card-grid two">
            {[
              [
                "People-Driven Culture",
                "Our team is our greatest asset. We foster an environment of respect, recognition, and open communication, ensuring every team member feels empowered.",
              ],
              [
                "Trusted Partnerships",
                "We don\u2019t just provide a service\u2014we build lasting relationships. ESSL is dedicated to cultivating long-term partnerships founded on trust, transparency, and mutual growth.",
              ],
            ].map(([t, d]) => (
              <Reveal key={t} className="info-card">
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section is-tint">
        <div className="shell">
          <Eyebrow>Why choose us</Eyebrow>
          <div className="card-grid four">
            {[
              ["Founded in 2003", `${YEARS_OF_EXPERIENCE} years of professional protection.`],
              ["Nationwide coverage", "Postcode-area coverage across the UK, from London to Leeds and beyond."],
              ["24/7 support", "Our control room and operations team work around the clock."],
              ["Client application", "Schedules, book-on/off, patrol logs and timesheets in your pocket."],
            ].map(([t, d]) => (
              <Reveal key={t} className="info-card">
                <h3>{t}</h3>
                <p>{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell">
          <Eyebrow>Our offices</Eyebrow>
          <div className="card-grid two">
            {COMPANY.offices.map((o) => (
              <div key={o.label} className="info-card">
                <h3>{o.label}</h3>
                <p>
                  {o.lines[0]}
                  <br />
                  {o.lines[1]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <AccreditationStrip />
      <QuoteBand />
    </SiteLayout>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";
import { aboutCompanyImage } from "../lib/images";

export const Route = createFileRoute("/people")({
  head: () => ({
    meta: [
      { title: "Careers & People | ESSL" },
      { name: "description", content: "Careers at ESSL: a culture of support, training and growth where your skills are recognised, your voice is heard and your future is invested in." },
    ],
  }),
  component: PeoplePage,
});

function PeoplePage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Careers at ESSL"
        title={<>Join ESSL that protects, supports, <em>and grows together.</em></>}
        lead="At ESSL, we believe great security is about more than presence. It’s about people. Our colleagues play a vital role in safeguarding communities while building trust, respect, and lasting relationships."
        image={aboutCompanyImage.url}
        crumbs={[{ label: "People" }]}
      >
        <div className="page-hero-actions">
          <a className="button button-primary" href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">
            Register now <ArrowUpRight size={15} />
          </a>
        </div>
      </PageHero>

      <section className="section page-section">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>Careers</Eyebrow>
            <h2>Begin your path with us today!</h2>
            <p>
              Join us and become part of a company that values every individual, encourages development, and creates
              opportunities to make a real difference every day.
            </p>
            <p>
              We offer a culture of support, training, and growth, where your skills are recognised, your voice is heard,
              and your future is invested in.
            </p>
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

      <section className="section page-section is-tint">
        <div className="shell prose">
          <Reveal>
            <Eyebrow>Where people make the difference</Eyebrow>
            <h2>Where People Make the Difference</h2>
            <p>
              Our people are the foundation of our success at European Security Services London (ESSL). We were founded
              with a simple idea: great security is provided by people who are motivated, trained, and looked after. This
              remains the driving force behind how we work today.
            </p>
            <p>
              We offer our staff extensive training, opportunities for development, and clear career progression—enabling
              each employee to advance while providing excellent service to our clients. In addition to training, we
              strive to build a culture where diligence is rewarded, equitable pay is valued, and individual wellbeing is
              respected.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section page-section">
        <div className="shell prose">
          <Reveal>
            <Eyebrow>Your role</Eyebrow>
            <h2>Your Role in Our Future</h2>
            <p>
              When you become a part of ESSL, you’re joining a team of professionals who serve and protect what is most
              important. All positions, from front-line officer to operations support, are instrumental in building our
              reputation for excellence.
            </p>
            <p>
              <Link className="text-link" to="/corporate-social-responsibility">
                Corporate social responsibility <ArrowUpRight size={14} />
              </Link>
            </p>
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

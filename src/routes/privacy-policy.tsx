import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { PageHero } from "../components/page-parts";
import { COMPANY, SHOW_DRAFT_NOTES } from "../lib/site-data";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | ESSL" },
      { name: "description", content: "How European Security Services (London) Limited handles personal data." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <SiteLayout>
      <PageHero eyebrow="Legal" title="Privacy policy" crumbs={[{ label: "Privacy policy" }]} />
      <section className="section page-section">
        <div className="shell prose">
          {SHOW_DRAFT_NOTES && <span className="draft-note">Policy text being migrated from esslondon.com</span>}
          <p>
            {COMPANY.name} (company registration {COMPANY.reg}) is the data controller for personal information collected
            through this website. The full policy text is migrated from the existing website during the content phase.
          </p>
          <p>
            Questions about your data can be sent to <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
          </p>
        </div>
      </section>
    </SiteLayout>
  );
}

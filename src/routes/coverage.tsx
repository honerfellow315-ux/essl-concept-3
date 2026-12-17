import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { CoverageExplorer } from "../components/coverage-explorer";
import { LegacyExperience } from "../components/legacy-experience";
import { Eyebrow, PageHero, QuoteBand } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";

export const Route = createFileRoute("/coverage")({
  head: () => ({
    meta: [
      { title: "Coverage Areas | ESSL" },
      { name: "description", content: "ESSL covers 77 UK postcode areas for manned guarding and stewards, and 58 for key holding, from London to Leeds and across the UK. Check your site postcode." },
    ],
  }),
  component: CoveragePage,
});

function CoveragePage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Coverage areas"
        title={<>From London to Leeds. <em>Across the UK.</em></>}
        lead="Manned guarding, stewards and key holding. All areas shown are currently available."
        crumbs={[{ label: "Coverage areas" }]}
      />
      {/* London-to-Leeds scroll map, moved here from the home page (to be refined later) */}
      <div className="hero-legacy">
        <LegacyExperience />
      </div>
      <section className="section page-section cx-section">
        <div className="shell">
          <CoverageExplorer />
        </div>
      </section>
      <section className="section page-section is-tint">
        <div className="shell card-grid two">
          {COMPANY.offices.map((o) => (
            <div key={o.label} className="info-card">
              <Eyebrow>{o.label}</Eyebrow>
              <h3>{o.lines[0]}</h3>
              <p>{o.lines[1]}</p>
            </div>
          ))}
        </div>
      </section>
      <QuoteBand title="Check availability for your site" />
    </SiteLayout>
  );
}

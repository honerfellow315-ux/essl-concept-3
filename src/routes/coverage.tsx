import { useCallback, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { CoverageAtlas } from "../components/coverage-atlas";
import { CoverageIntro } from "../components/coverage-intro";
import { QuoteBand } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";
import { getPage, txt } from "../lib/cms/page-content";

export const Route = createFileRoute("/coverage")({
  head: () => ({ meta: pageSeoMeta("coverage") }),
  component: CoveragePage,
});

function CoveragePage() {
  const c = getPage("coverage");
  // the opening flight plays on every visit to this page, and again on request
  const [intro, setIntro] = useState(true);
  const [live, setLive] = useState(false);
  const startPage = useCallback(() => setLive(true), []);
  const endIntro = useCallback(() => setIntro(false), []);
  const replay = useCallback(() => {
    setLive(false);
    setIntro(true);
  }, []);

  return (
    <>
      {/* outside SiteLayout so it sits above the header and floating buttons */}
      {intro && <CoverageIntro onLeave={startPage} onDone={endIntro} />}
      <SiteLayout>
        <CoverageAtlas live={live} onReplay={replay} />
        <section className="section page-section is-tint">
          <div className="shell atlas-offices">
            {COMPANY.offices.map((o) => (
              <address key={o.label}>
                <span>{o.label}</span>
                <h3>{o.lines[0]}</h3>
                <p>{o.lines[1]}</p>
              </address>
            ))}
          </div>
        </section>
        <QuoteBand title={txt(c.ctaTitle, "Check availability for your site")} />
      </SiteLayout>
    </>
  );
}

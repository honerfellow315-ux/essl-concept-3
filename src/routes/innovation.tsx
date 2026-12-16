import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Clock3, FileClock, Headphones, MapPin, MessageCircle, Smartphone } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { COMPANY } from "../lib/site-data";
import { insightsImage } from "../lib/images";

export const Route = createFileRoute("/innovation")({
  head: () => ({
    meta: [
      { title: "Innovation: The ESSL Client App | ESSL" },
      { name: "description", content: "Complete site control with the ESSL Client App: staff schedules, book-on/off with selfie, NFC patrol logs, timesheets and direct messaging." },
    ],
  }),
  component: InnovationPage,
});

const FEATURES = [
  { icon: CalendarDays, title: "Staff Schedule", text: "Quickly check which security personnel are assigned to your site at any time." },
  { icon: Headphones, title: "Access Call Records", text: "Review all staff check calls to ensure proper monitoring and accountability across your site." },
  { icon: MessageCircle, title: "Direct Messaging", text: "Stay connected with on-site staff, managers, or admin for instant communication." },
  { icon: Clock3, title: "Monitor Staff Book-On/Off", text: "Verify staff attendance with accurate timestamps and selfie confirmation." },
  { icon: MapPin, title: "NFC Patrol Logs", text: "Track patrols with detailed NFC scans showing time, date, and location." },
  { icon: FileClock, title: "View Timesheets", text: "Access staff timesheets anytime, including hours worked and completed shifts." },
];

function InnovationPage() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Innovation"
        title={<>Complete site control with the <em>ESSL Client App.</em></>}
        lead="Stay informed, connected, and in control of your security operations anytime, anywhere. Built to provide transparency, efficiency, and real-time access to essential site activities."
        image={insightsImage.url}
        crumbs={[{ label: "Innovation" }]}
      >
        <div className="page-hero-actions">
          <a className="button button-primary" href={COMPANY.clientApps.ios} target="_blank" rel="noreferrer">
            <Smartphone size={15} /> Client App · iOS
          </a>
          <a className="button button-glass" href={COMPANY.clientApps.android} target="_blank" rel="noreferrer">
            Client App · Android
          </a>
        </div>
      </PageHero>
      <section className="section page-section">
        <div className="shell">
          <Eyebrow>What the app gives you</Eyebrow>
          <div className="card-grid three">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 0.06} className="info-card">
                <f.icon size={22} />
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="section page-section is-tint">
        <div className="shell split">
          <Reveal className="split-copy">
            <Eyebrow>Real-time visibility</Eyebrow>
            <h2>View scheduled staff. Monitor book-on and book-off.</h2>
            <p>See which security personnel are assigned to your site at any time for complete transparency, and verify attendance with exact date and time stamps plus selfie verification for identity confirmation.</p>
          </Reveal>
          <Reveal className="info-card" delay={0.1}>
            <h3>Official apps</h3>
            <p>
              <a href={COMPANY.clientApps.ios} target="_blank" rel="noreferrer">Client App · iOS</a>
              <br />
              <a href={COMPANY.clientApps.android} target="_blank" rel="noreferrer">Client App · Android</a>
              <br />
              <a href={COMPANY.staffApps.ios} target="_blank" rel="noreferrer">Staff App · iOS</a>
              <br />
              <a href={COMPANY.staffApps.android} target="_blank" rel="noreferrer">Staff App · Android</a>
            </p>
          </Reveal>
        </div>
      </section>
      <QuoteBand />
    </SiteLayout>
  );
}

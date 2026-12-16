import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero, QuoteBand, Reveal } from "../components/page-parts";
import { aboutDetailImage } from "../lib/images";

export const Route = createFileRoute("/impact")({
  head: () => ({
    meta: [
      { title: "Impact | ESSL" },
      { name: "description", content: "Our impact: sustainability and Net Zero, health and wellbeing, and diversity and inclusion at European Security Services (London) Limited." },
    ],
  }),
  component: Page,
});

// Temporary: these reuse images already in public/images. Swap for the live-site images later.
const PILLARS = [
  {
    title: "Sustainability / Net Zero",
    lead: "We are committed to reducing our environmental footprint and contributing to a cleaner, greener future.",
    points: [
      "Shifting towards low-emission patrol cars and streamlining travel routes to minimize carbon emissions.",
      "Investing in low-energy technologies for our operations and incentivizing clients to embrace sustainable security solutions.",
      "Working with environmentally sound suppliers and striving towards Net Zero emissions targets.",
    ],
    promiseLabel: "Our promise",
    promise: "Each service we provide is in line with practices that care for the environment.",
    image: "/images/service-mobile-patrol.jpg",
  },
  {
    title: "Health and Wellbeing",
    lead: "Safety and welfare of our clients and team members is at the center of all our work.",
    points: [
      "Delivering extensive training which not only boosts security abilities but also helps foster mental toughness and stress control.",
      "Providing safe work environments supported by 24/7 operational assistance.",
      "Fostering an open culture where staff feel encouraged to have their physical and mental health requirements taken care of.",
    ],
    promiseLabel: "Our promise",
    promise: "We secure those securing you.",
    image: "/images/about-company.jpg",
  },
  {
    title: "Diversity and Inclusion",
    lead: "We value that diversity is the key to innovation and success.",
    points: [
      "Building a culture where all are valued, respected, and treated equally.",
      "Hiring from diverse pools and developing careers for underrepresented groups.",
      "Fostering cultural awareness and sensitivity throughout our service delivery.",
    ],
    promiseLabel: "Our vision",
    promise: "A diverse team which mirrors the communities we protect.",
    image: "/images/service-door-supervision.jpg",
  },
];

function Page() {
  return (
    <SiteLayout>
      <PageHero
        eyebrow="Impact"
        title="Our impact: building a safer, sustainable future"
        lead="Our work at European Security Services London (ESSL) is not just about protecting property—it’s also about safeguarding the world, caring for our people, and building a more inclusive society. By prioritizing sustainability, health and wellbeing, and diversity and inclusion, we strive to leave a positive contribution for our clients, our employees, and the communities we operate in."
        image={aboutDetailImage.url}
        crumbs={[{ label: "Impact" }]}
      />
      {PILLARS.map((p, i) => (
        <section key={p.title} className={`section page-section${i % 2 === 1 ? " is-tint" : ""}`}>
          <div className="shell split">
            <Reveal className="split-copy">
              <Eyebrow>{p.title}</Eyebrow>
              <h2>{p.title}</h2>
              <p>{p.lead}</p>
              <ul className="check-list">
                {p.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              <p className="impact-promise">
                <strong>{p.promiseLabel}:</strong> {p.promise}
              </p>
            </Reveal>
            <Reveal className="split-media" delay={0.1}>
              <img src={p.image} alt={p.title} loading="lazy" />
            </Reveal>
          </div>
        </section>
      ))}
      <QuoteBand />
    </SiteLayout>
  );
}

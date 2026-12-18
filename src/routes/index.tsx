import { useEffect, useRef, useState, type ReactNode } from "react";
import { MotionConfig, animate, motion, useInView, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  FileClock,
  HardHat,
  Home,
  Headphones,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  Wine,
  Wrench,
  X,
} from "lucide-react";
import { Link, createFileRoute } from "@tanstack/react-router";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";

import { YearsIntro } from "../components/years-intro";

import {
  heroImage,
  aboutCompanyImage,
  aboutTeamImage,
  insightsImage,
  commercialImage,
  industryCommercialImage,
  orbitSymbol,
  patrolImage,
} from "../lib/images";
import { CMS_FAQS, COMPANY, NEWS, SERVICES } from "../lib/site-data";
import { CmsLink, emTitleBreak, getPage, items, strList, txt } from "../lib/cms/page-content";
import { CoverageShowcase } from "../components/coverage-showcase";

export const Route = createFileRoute("/")({
  head: () => ({ meta: pageSeoMeta("home") }),
  component: HomePage,
});

const SERVICE_ICONS = [ShieldCheck, HardHat, CalendarDays, Users, Wrench, ShoppingBag, MapPin];
const PRINCIPLE_ICONS = [CalendarDays, MapPin, Clock3, Smartphone];
const APP_ICONS = [CalendarDays, Phone, MessageCircle, BadgeCheck, MapPin, FileClock];
const INDUSTRY_ICONS = [Building2, HardHat, CalendarDays, ShoppingBag, Home, Wine];
const EXPERIENCE_ICONS = [MessageCircle, Building2, FileClock];
const STAT_ICONS = [CalendarDays, BadgeCheck, ShieldCheck, HardHat, FileClock, Users];

const locations = [
  "London",
  "Leeds",
  "Bradford",
  "Darlington",
  "Newcastle",
  "Middlesbrough",
  "Hull",
  "York",
];

const questions = [
  {
    question: "What services does ESSL offer?",
    answer:
      "ESSL delivers a complete array of security solutions, ranging from manned guarding, keyholding and alarm response, to remote monitoring, dog handling, close protection, and state-of-the-art technology systems designed to safeguard people, property, and assets.",
  },
  {
    question: "Are your security officers licensed?",
    answer:
      "Yes. ESSL security officers are all SIA-licensed, thoroughly vetted, and continually trained to ensure adherence to the highest industry standards.",
  },
  {
    question: "Do you offer 24/7 security coverage?",
    answer:
      "Yes. Our personnel work around the clock, aided by our 24/7 control room, to provide round-the-clock protection and instant response whenever needed.",
  },
  {
    question: "Are your services flexible to accommodate our business requirements?",
    answer:
      "Yes. ESSL tailors special security solutions according to the specific needs of your facility, industry, and level of risk, which maximizes efficiency and value.",
  },
  {
    question: "How can I ask for a quote or consultation?",
    answer:
      "You may conveniently reach us on our website or over the phone to schedule a complimentary consultation and customized quotation for your security requirements.",
  },
];

function Eyebrow({ children }: { number?: string; children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span className="eyebrow-rule" />
      <span>{children}</span>
    </div>
  );
}

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function MaskLine({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  // The observer watches the clipping wrapper: content hidden by overflow never counts as "in view".
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  return (
    <span className="mask-line" ref={ref}>
      <motion.span
        initial={{ y: "108%" }}
        animate={{ y: inView ? "0%" : "108%" }}
        transition={{ duration: 1, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setValue(to);
      return;
    }
    const controls = animate(0, to, {
      duration: 1.8,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, to, delay]);

  return (
    <span ref={ref} aria-label={`${to}`}>
      {value}
    </span>
  );
}

function HomePage() {
  const home = getPage("home");
  const at = <T,>(list: T[], i: number): T => list[i % list.length];

  const heroStats = items(home.stats).map((st, i) => ({
    Icon: at(STAT_ICONS, i),
    value: txt(st.value),
    label: txt(st.label),
    href: txt(st.href),
  }));
  const homeServices = SERVICES.map((sv, i) => ({
    id: String(i + 1).padStart(2, "0"),
    slug: sv.slug,
    title: sv.title,
    description: sv.short,
    image: sv.image === patrolImage.url ? insightsImage.url : sv.image,
    alt: sv.alt,
    icon: at(SERVICE_ICONS, i),
    variant: i === 0 ? "wide" : "standard",
  }));
  const homePrinciples = items(home.principles).map((pr, i) => ({
    icon: at(PRINCIPLE_ICONS, i),
    title: txt(pr.title),
    description: txt(pr.description),
  }));
  const homeAppFeatures = items(home.appFeatures).map((f, i) => ({
    icon: at(APP_ICONS, i),
    title: txt(f.title),
    description: txt(f.description),
  }));
  const homeIndustries = items(home.industries).map((ind, i) => ({
    icon: at(INDUSTRY_ICONS, i),
    title: txt(ind.title),
    blurb: txt(ind.blurb),
    image: txt(ind.image),
  }));
  const latest = NEWS[0];
  const latestWords = latest ? JSON.stringify(latest.blocks ?? "").split(/\s+/).filter(Boolean).length : 0;
  const experienceCards = items(home.clientExperience.cards);

  return (
    <SiteLayout>
      <YearsIntro />
      <section className="hero-section" id="home" aria-labelledby="hero-title">
        <img
          className="hero-image"
          src={txt(home.hero.image, heroImage.url)}
          alt={txt(home.hero.imageAlt)}
          width="1792"
          height="1008"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="shell hero-content">
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 id="hero-title">
              {home.hero.title}
              {txt(home.hero.accent) && (
                <>
                  <br />
                  <span>{home.hero.accent}</span>
                </>
              )}
            </h1>
            {txt(home.hero.subtitle) && <p className="hero-subtitle">{home.hero.subtitle}</p>}
            {txt(home.hero.description) && <p className="hero-description">{home.hero.description}</p>}
            <div className="hero-actions">
              {txt(home.hero.primaryCtaLabel) && (
                <CmsLink className="button button-primary" href={txt(home.hero.primaryCtaLink, "/services")}>
                  {home.hero.primaryCtaLabel} <ArrowDownRight size={16} />
                </CmsLink>
              )}
              {txt(home.hero.secondaryCtaLabel) && (
                <CmsLink className="button button-glass" href={txt(home.hero.secondaryCtaLink, "/contact-us")}>
                  {home.hero.secondaryCtaLabel} <ArrowUpRight size={15} />
                </CmsLink>
              )}
            </div>
          </motion.div>
          <ul className="hero-stats" aria-label="Accreditations and key facts">
            {heroStats.map(({ Icon, value, label, href }, i) => {
              const body = (
                <>
                  <span className="stat-icon">
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <strong>{value}</strong>
                  <small>{label}</small>
                </>
              );
              return (
                <motion.li
                  key={value}
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.55 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                >
                  {href ? (
                    <a className="stat-card" href={href}>
                      {body}
                    </a>
                  ) : (
                    <div className="stat-card">{body}</div>
                  )}
                </motion.li>
              );
            })}
          </ul>
          <motion.div
            className="hero-coordinate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
          >
            <span>51°30′26″N</span>
            <span className="coordinate-rule" />
            <span>00°07′39″W</span>
          </motion.div>
        </div>
        <div className="hero-side-note">
          <span>Protection, with purpose.</span>
          <span className="side-note-line" />
        </div>
      </section>

      <section className="section about-section" id="about">
        <div className="shell about-grid">
          <div className="about-visual">
            <Reveal className="about-photo-main">
              <img
                src={aboutCompanyImage.url}
                alt="Professional in a modern London commercial building"
                width="1792"
                height="1008"
                loading="lazy"
              />
            </Reveal>
            <Reveal className="about-photo-small" delay={0.12}>
              <img
                src={aboutTeamImage.url}
                alt="ESSL security officer outside a London office building"
                width="1408"
                height="768"
                loading="lazy"
              />
            </Reveal>
            <Link className="about-badge" to="/coverage" aria-label="See where ESSL operates">
              <span className="about-badge-mark">
                <img src={orbitSymbol.url} alt="ESSL" width="72" height="34" />
              </span>
              <span className="about-badge-text">
                <strong>Local knowledge.</strong>
                <small>Nationwide reach.</small>
              </span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <Reveal className="about-copy">
            <Eyebrow>{home.about.eyebrow}</Eyebrow>
            <h2>{emTitleBreak(home.about.title, home.about.titleEm)}</h2>
            <p className="lead-copy">{home.about.lead}</p>
            {txt(home.about.body) && <p>{home.about.body}</p>}
            <dl className="about-facts">
              {items(home.about.facts).map((fact) => (
                <div key={txt(fact.term)}>
                  <dt>{fact.term}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
            <div className="about-bottom">
              <a className="call-card" href={COMPANY.phoneHref}>
                <i className="call-badge">
                  <Phone size={20} />
                </i>
                <span className="call-text">
                  <small>{home.about.callLabel}</small>
                  <strong>{COMPANY.phone}</strong>
                </span>
                <ArrowUpRight className="call-arrow" size={18} />
              </a>
              <Link className="about-more" to="/people">
                {home.about.moreLabel} <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section services-section" id="services">
        <div className="shell">
          <div className="section-heading section-heading-light">
            <div>
              <Eyebrow number="02">{home.servicesIntro.eyebrow}</Eyebrow>
              <h2>{emTitleBreak(home.servicesIntro.title, home.servicesIntro.titleEm)}</h2>
            </div>
            <div className="section-heading-aside">
              <p>{home.servicesIntro.text}</p>
              <Link className="text-link text-link-light" to="/contact-us">
                {home.servicesIntro.linkLabel} <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <div className="services-grid">
            {homeServices.map((service, index) => {
              const Icon = service.icon;
              return (
                <Reveal
                  key={service.id}
                  className={`service-card service-card-${service.variant}`}
                  delay={(index % 3) * 0.07}
                >
                  <img
                    src={service.image}
                    alt={service.alt}
                    width="1792"
                    height="1008"
                    loading="lazy"
                  />
                  <div className="service-card-wash" />
                  <div className="service-topline">
                    <span className="service-icon">
                      <Icon size={18} />
                    </span>
                  </div>
                  <div className="service-card-copy">
                    <h3>{service.title}</h3>
                    <p>{service.description}</p>
                    <Link
                      to="/$slug"
                      params={{ slug: service.slug }}
                      aria-label={`Learn more about ${service.title}`}
                    >
                      Learn more <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <div className="service-footnote">
            <span className="orbit-dash" /> Bespoke support, shaped around your environment{" "}
            <Link to="/contact-us">
              Start a conversation <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section className="section people-section" id="people">
        <div className="shell">
          <div className="section-heading people-heading">
            <div>
              <Eyebrow number="03">{home.difference.eyebrow}</Eyebrow>
              <h2>{emTitleBreak(home.difference.title, home.difference.titleEm)}</h2>
            </div>
            <p className="section-heading-aside">{home.difference.text}</p>
          </div>
          <div className="principle-grid">
            {homePrinciples.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} className="principle-card" delay={index * 0.06}>
                  <span className="principle-icon">
                    <Icon size={20} />
                  </span>
                  <span className="principle-number">0{index + 1}</span>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </Reveal>
              );
            })}
          </div>
          <div className="stats-band">
            <div className="stats-intro">
              <span>{home.experience.caption}</span>
              <p>{home.experience.text}</p>
            </div>
            <div className="stat-item">
              <motion.strong
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55 }}
              >
                <CountUp to={Number(home.experience.teamCount) || 0} />
                <span>+</span>
              </motion.strong>
              <span>{home.experience.teamLabel}</span>
            </div>
            <div className="stat-item">
              <motion.strong
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: 0.12 }}
              >
                <CountUp to={Number(home.experience.projectsCount) || 0} delay={0.12} />
                <span>+</span>
              </motion.strong>
              <span>{home.experience.projectsLabel}</span>
            </div>
            <div className="stats-orbit">
              <img src={orbitSymbol.url} alt="" width="78" height="56" loading="lazy" />
            </div>
          </div>
        </div>
      </section>

      <section className="section technology-section" id="technology">
        <div className="shell technology-layout">
          <div className="technology-copy">
            <Eyebrow number="04">{home.app.eyebrow}</Eyebrow>
            <h2>{emTitleBreak(home.app.title, home.app.titleEm)}</h2>
            <p className="lead-copy">{home.app.lead}</p>
            <div className="app-feature-grid">
              {homeAppFeatures.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div className="app-feature" key={feature.title}>
                    <span>
                      <Icon size={16} />
                    </span>
                    <div>
                      <h3>{feature.title}</h3>
                      <p>{feature.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <Link className="text-link text-link-light" to="/contact-us">
              Ask about the client app <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="device-stage" aria-label="Illustration of the ESSL client application">
            <div className="portal-mockup glass-panel">
              <div className="portal-top">
                <span className="portal-brand">
                  <img src={orbitSymbol.url} alt="" width="21" height="16" loading="lazy" /> ESSL{" "}
                  <small>CLIENT PORTAL</small>
                </span>
                <span className="portal-avatar">JD</span>
              </div>
              <div className="portal-greeting">
                <span>Good morning, James</span>
                <strong>Site overview</strong>
              </div>
              <div className="portal-site">
                <img
                  src={industryCommercialImage.url}
                  alt=""
                  width="640"
                  height="360"
                  loading="lazy"
                />
                <span>
                  <i className="live-dot" /> Main reception
                </span>
              </div>
              <div className="portal-metrics">
                <div>
                  <span>On site</span>
                  <strong>
                    08 <i>/ 08</i>
                  </strong>
                </div>
                <div>
                  <span>Next patrol</span>
                  <strong>
                    10:30 <i>AM</i>
                  </strong>
                </div>
              </div>
              <div className="portal-row">
                <span className="portal-row-icon">
                  <ShieldCheck size={15} />
                </span>
                <span>
                  <strong>Site status</strong>
                  <small>All scheduled posts covered</small>
                </span>
                <span className="portal-ok">On track</span>
              </div>
              <div className="portal-row">
                <span className="portal-row-icon">
                  <MapPin size={15} />
                </span>
                <span>
                  <strong>Patrol log</strong>
                  <small>Last scan · 09:42</small>
                </span>
                <ArrowUpRight size={13} />
              </div>
              <div className="portal-bars">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="portal-footer">
                <span>THIS WEEK</span>
                <strong>
                  Live reporting <i>•</i> All locations
                </strong>
              </div>
            </div>
            <div className="phone-mockup">
              <div className="phone-island" />
              <div className="phone-screen">
                <div className="phone-status">
                  <span>9:41</span>
                  <span>•••</span>
                </div>
                <div className="phone-brand">
                  <img src={orbitSymbol.url} alt="" width="25" height="18" loading="lazy" />
                  <strong>ESSL</strong>
                  <span>•••</span>
                </div>
                <p className="phone-label">Good morning</p>
                <h3>Your site, in focus.</h3>
                <div className="phone-status-card">
                  <span>
                    <i /> All posts covered
                  </span>
                  <strong>Live site status</strong>
                  <small>Updated just now</small>
                </div>
                <div className="phone-shift">
                  <span>Today’s shift</span>
                  <strong>Alex Morgan</strong>
                  <small>08:00 — 16:00</small>
                  <span className="shift-pill">
                    <Check size={11} /> On site
                  </span>
                </div>
                <div className="phone-quick">
                  <span>
                    <MessageCircle size={15} /> Message
                  </span>
                  <span>
                    <MapPin size={15} /> Patrols
                  </span>
                </div>
                <div className="phone-patrol">
                  <img src={insightsImage.url} alt="" width="320" height="180" loading="lazy" />
                  <span>
                    <strong>Checkpoint scanned</strong>
                    <small>NFC tag 04 · 09:42</small>
                  </span>
                </div>
                <div className="phone-tabbar">
                  <span>Overview</span>
                  <span>Schedule</span>
                  <span>Messages</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section insights-section" id="insights">
        <div className="shell">
          <div className="section-heading insights-heading">
            <div>
              <Eyebrow number="05">{home.insights.eyebrow}</Eyebrow>
              <h2>{emTitleBreak(home.insights.title, home.insights.titleEm)}</h2>
            </div>
            <span className="issue-mark">
              FIELD NOTES <i>—</i> 2025
            </span>
          </div>
          {latest && (
            <article className="insight-card">
              <div className="insight-image">
                <img src={latest.image || patrolImage.url} alt="" width="1792" height="1008" loading="lazy" />
                <span className="image-label">
                  FIELD NOTES <i>05 / 01</i>
                </span>
              </div>
              <div className="insight-copy">
                <span className="insight-date">
                  {new Date(latest.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                  {latestWords > 0 && (
                    <>
                      {" "}
                      <i>·</i> {Math.max(1, Math.round(latestWords / 200))} min read
                    </>
                  )}
                </span>
                <h3>{latest.title}</h3>
                <p>{latest.excerpt}</p>
                <Link className="text-link" to="/$slug" params={{ slug: latest.slug }}>
                  Read more <ArrowUpRight size={15} />
                </Link>
              </div>
              <span className="insight-index">01</span>
            </article>
          )}
        </div>
      </section>

      <section className="section industries-section" id="industries">
        <div className="shell">
          <div className="section-heading industries-heading">
            <div>
              <Eyebrow number="06">{home.industriesIntro.eyebrow}</Eyebrow>
              <h2>{emTitleBreak(home.industriesIntro.title, home.industriesIntro.titleEm)}</h2>
            </div>
            <p className="section-heading-aside">{home.industriesIntro.text}</p>
          </div>
          <div className="industry-grid">
            {homeIndustries.map((industry, index) => {
              const Icon = industry.icon;
              return (
                <Reveal
                  className={`industry-tile industry-tile-${index + 1}`}
                  key={industry.title}
                  delay={(index % 3) * 0.06}
                >
                  <img src={industry.image} alt="" width="1792" height="1008" loading="lazy" />
                  <span className="industry-icon">
                    <Icon size={18} />
                  </span>
                  <div className="industry-panel">
                    <div className="industry-head">
                      <h3>{industry.title}</h3>
                      <ArrowUpRight size={16} />
                    </div>
                    <p>{industry.blurb}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section coverage-section" id="coverage">
        <CoverageShowcase locations={locations} />
      </section>

      <section className="section dependable-section" id="standards-of-service">
        <div className="shell dependable-layout">
          <Reveal className="dependable-image">
            <img
              src={commercialImage.url}
              alt="Modern London commercial lobby protected by ESSL"
              width="1792"
              height="1008"
              loading="lazy"
            />
            <span className="dependable-caption">
              RESPONSIBILITY <i>—</i> EVERY DAY
            </span>
          </Reveal>
          <div className="dependable-copy">
            <Eyebrow number="08">{home.details.eyebrow}</Eyebrow>
            <h2>{emTitleBreak(home.details.title, home.details.titleEm)}</h2>
            <p>{home.details.text}</p>
            <div className="checklist glass-panel">
              {strList(home.details.checklist).map((item) => (
                <div key={item}>
                  <span>
                    <Check size={14} />
                  </span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section experience-section" id="experience">
        <div className="shell">
          <div className="experience-heading">
            <Eyebrow number="09">{home.clientExperience.eyebrow}</Eyebrow>
            <h2>{emTitleBreak(home.clientExperience.title, home.clientExperience.titleEm)}</h2>
            <p>{home.clientExperience.text}</p>
          </div>
          <div className="experience-grid">
            {experienceCards.map((card, index) => {
              const Icon = at(EXPERIENCE_ICONS, index);
              return (
                <Reveal key={txt(card.title)} className="experience-card" delay={index * 0.08}>
                  <span className="experience-number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="experience-icon">
                    <Icon size={19} />
                  </span>
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                  <span className="experience-rule" />
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section contact-section" id="contact">
        <div className="contact-photo" aria-hidden="true">
          <img src={heroImage.url} alt="" width="1920" height="1072" loading="lazy" />
        </div>
        <div className="contact-wash" />
        <div className="contact-beam" aria-hidden="true" />
        <div className="shell contact-layout">
          <div className="contact-copy">
            <Eyebrow>{home.cta.eyebrow}</Eyebrow>
            <h2 className="contact-title">
              <MaskLine>{home.cta.title}</MaskLine>
              {txt(home.cta.titleEm) && (
                <MaskLine delay={0.12}>
                  <em>{home.cta.titleEm}</em>
                </MaskLine>
              )}
            </h2>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {home.cta.text}
            </motion.p>
            <motion.div
              className="contact-actions"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <a className="button button-primary" href={COMPANY.phoneHref}>
                {home.cta.primaryLabel} <ArrowUpRight size={15} />
              </a>
              <a className="button button-glass" href={`mailto:${COMPANY.email}`}>
                {home.cta.secondaryLabel} <ArrowUpRight size={15} />
              </a>
            </motion.div>
          </div>
          <motion.div
            className="contact-panel"
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="contact-panel-kicker">
              <span className="live-dot" /> {home.cta.kicker}
            </span>
            <a className="contact-row contact-row-primary" href={COMPANY.phoneHref}>
              <i className="contact-row-icon">
                <Phone size={18} />
              </i>
              <span>
                <small>Call our team</small>
                <strong>{COMPANY.phone}</strong>
              </span>
              <ArrowUpRight className="contact-row-arrow" size={18} />
            </a>
            <a className="contact-row" href={`mailto:${COMPANY.email}`}>
              <i className="contact-row-icon">
                <MessageCircle size={18} />
              </i>
              <span>
                <small>Email ESSL</small>
                <strong>{COMPANY.email}</strong>
              </span>
              <ArrowUpRight className="contact-row-arrow" size={18} />
            </a>
            <p className="contact-panel-foot">{home.cta.foot}</p>
          </motion.div>
        </div>
      </section>

      <section className="section faq-section" id="faq">
        <div className="shell faq-layout">
          <div className="faq-intro">
            <Eyebrow number="11">Questions, answered</Eyebrow>
            <h2>
              A little more
              <br />
              <em>clarity.</em>
            </h2>
            <p>{home.faq.intro}</p>
            <a className="text-link" href={`mailto:${COMPANY.email}`}>
              Still have a question? <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="faq-list">
            {(CMS_FAQS.length ? CMS_FAQS : questions).map((item, index) => (
              <details className="faq-item" key={item.question}>
                <summary>
                  <span className="faq-number">0{index + 1}</span>
                  <span>{item.question}</span>
                  <span className="faq-plus">
                    <ArrowDown size={15} />
                  </span>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}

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

import { SiteLayout } from "../components/site-layout";

import { YearsIntro } from "../components/years-intro";

import {
  heroImage,
  mannedGuardingImage,
  aboutCompanyImage,
  aboutTeamImage,
  insightsImage,
  commercialImage,
  industryCommercialImage,
  industryConstructionImage,
  industryEventsImage,
  industryRetailImage,
  industryResidentialImage,
  industryHospitalityImage,
  orbitSymbol,
  constructionImage,
  eventsImage,
  facilitiesImage,
  retailImage,
  doorsImage,
  patrolImage,
} from "../lib/images";
import { CMS_FAQS, COMPANY, YEARS_OF_EXPERIENCE } from "../lib/site-data";
import { CoverageShowcase } from "../components/coverage-showcase";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ESSL Atelier — Professional Security, Considered." },
      {
        name: "description",
        content:
          "Professional security services built around experience, accountability and a commitment to protecting businesses, properties and people across the United Kingdom.",
      },
      { property: "og:title", content: "ESSL Atelier — Professional Security, Considered." },
      {
        property: "og:description",
        content: "Professional protection across the UK, shaped around your space and people.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const services = [
  {
    id: "01",
    slug: "manned-guarding",
    title: "Manned Guarding",
    description:
      "Trained security officers providing protection for your premises. Ideal for commercial and residential needs.",
    image: mannedGuardingImage.url,
    alt: "Security professional in a contemporary London commercial atrium",
    icon: ShieldCheck,
    variant: "wide",
  },
  {
    id: "02",
    slug: "construction-security",
    title: "Construction Sites & Buildings",
    description: "Protecting valuable equipment, materials, and people across active sites.",
    image: constructionImage.url,
    alt: "Security officer at a London construction site",
    icon: HardHat,
    variant: "standard",
  },
  {
    id: "03",
    slug: "event-security",
    title: "Event Security",
    description: "Ensuring safety and control for events of all sizes.",
    image: eventsImage.url,
    alt: "Event security professional welcoming guests at a London venue",
    icon: CalendarDays,
    variant: "standard",
  },
  {
    id: "04",
    slug: "door-supervisor",
    title: "Door Supervisor",
    description:
      "Professional door supervisors ensuring safety, access control, and a welcoming environment for your venue.",
    image: doorsImage.url,
    alt: "Door supervisor welcoming guests outside a London venue",
    icon: Users,
    variant: "standard",
  },
  {
    id: "05",
    slug: "facilities-maintenance",
    title: "Facilities Maintenance",
    description: "Reactive and planned maintenance services from certified professionals.",
    image: facilitiesImage.url,
    alt: "Facilities professional checking a commercial building control panel",
    icon: Wrench,
    variant: "standard",
  },
  {
    id: "06",
    slug: "retail-security",
    title: "Retail Security",
    description: "At ESSL, we understand the fast-paced, high-risk nature of the retail sector.",
    image: retailImage.url,
    alt: "Security professional in a refined retail environment",
    icon: ShoppingBag,
    variant: "standard",
  },
  {
    id: "07",
    slug: "mobile-patrols",
    title: "Mobile Patrols",
    description: "Consistent patrols—both scheduled and random—ensuring full incident reporting.",
    image: insightsImage.url,
    alt: "Patrol officer scanning a checkpoint tag on a commercial estate",
    icon: MapPin,
    variant: "wide",
  },
];

const principles = [
  {
    icon: CalendarDays,
    title: "Founded in 2003",
    description: "Established security operations and professional experience.",
  },
  {
    icon: MapPin,
    title: "Nationwide Coverage",
    description: "Supporting locations from London to Leeds and beyond.",
  },
  {
    icon: Clock3,
    title: "24/7 Support",
    description: "Operational support designed around client requirements.",
  },
  {
    icon: Smartphone,
    title: "Client Application",
    description: "Digital tools that support visibility and communication.",
  },
];

const appFeatures = [
  { icon: CalendarDays, title: "Staff Schedule", description: "See who is assigned to your site." },
  {
    icon: Phone,
    title: "Access Call Records",
    description: "Review staff check calls and monitoring records.",
  },
  {
    icon: MessageCircle,
    title: "Direct Messaging",
    description: "Stay connected with on-site staff and managers.",
  },
  {
    icon: BadgeCheck,
    title: "Book-On / Off",
    description: "Check attendance with timestamps and selfie confirmation.",
  },
  {
    icon: MapPin,
    title: "NFC Patrol Logs",
    description: "Review patrol scans with time, date and location.",
  },
  {
    icon: FileClock,
    title: "View Timesheets",
    description: "Access hours worked and completed shifts.",
  },
];

const industries = [
  {
    title: "Commercial Properties",
    image: industryCommercialImage.url,
    icon: Building2,
    blurb: "Front-of-house officers and access control for offices and business parks.",
  },
  {
    title: "Construction & Development",
    image: industryConstructionImage.url,
    icon: HardHat,
    blurb: "Site protection for equipment, materials and the people working on them.",
  },
  {
    title: "Events & Venues",
    image: industryEventsImage.url,
    icon: CalendarDays,
    blurb: "Entry, crowd and safety management for events of any size.",
  },
  {
    title: "Retail Environments",
    image: industryRetailImage.url,
    icon: ShoppingBag,
    blurb: "A visible, reassuring presence that helps reduce loss and keep staff safe.",
  },
  {
    title: "Residential Properties",
    image: industryResidentialImage.url,
    icon: Home,
    blurb: "Discreet patrols and attentive on-site security for residents.",
  },
  {
    title: "Hospitality & Leisure",
    image: industryHospitalityImage.url,
    icon: Wine,
    blurb: "Welcoming door and floor security for hotels, bars and leisure venues.",
  },
];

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

const HERO_STATS = [
  { Icon: CalendarDays, value: "EST. 2003", label: "Established in London", href: "#about" },
  { Icon: BadgeCheck, value: "SIA ACS", label: "Approved Contractor Scheme" },
  { Icon: ShieldCheck, value: "ISO 9001", label: "Quality management" },
  { Icon: HardHat, value: "SafeContractor", label: "Accredited" },
  { Icon: FileClock, value: "ICO", label: "Registered" },
  { Icon: Users, value: "Social Value", label: "Certificate" },
];

function HomePage() {
  return (
    <SiteLayout>
      <YearsIntro />
      <section className="hero-section" id="home" aria-labelledby="hero-title">
        <img
          className="hero-image"
          src={heroImage.url}
          alt="Security officer walking past London commercial buildings at dusk"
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
              Protection is not an option.
              <br />
              <span>It’s a standard.</span>
            </h1>
            <p className="hero-subtitle">Advanced security solutions for every space.</p>
            <p className="hero-description">
              Professional security services built around experience, accountability and a
              commitment to protecting businesses, properties and people across the United Kingdom.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to="/services">
                Explore our services <ArrowDownRight size={16} />
              </Link>
              <Link className="button button-glass" to="/contact-us">
                Request a free quote <ArrowUpRight size={15} />
              </Link>
            </div>
          </motion.div>
          <ul className="hero-stats" aria-label="Accreditations and key facts">
            {HERO_STATS.map(({ Icon, value, label, href }, i) => {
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
            <Eyebrow>Who we are</Eyebrow>
            <h2>
              Protecting homes,
              <br />
              <em>businesses and peace.</em>
            </h2>
            <p className="lead-copy">
              ESSL is a trusted name in security across London and beyond. With{" "}
              {YEARS_OF_EXPERIENCE} years of industry expertise, we are committed to delivering
              tailored security solutions not only within London but also in surrounding regions
              including Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull, York, and more.
            </p>
            <p>
              From the bustling streets of Central London to the quiet surroundings of Hyde Park,
              our experienced team ensures safety with professionalism and precision. At ESSL, our
              mission is to provide peace of mind through dependable, responsive, and high-quality
              security services.
            </p>
            <dl className="about-facts">
              <div>
                <dt>Founded</dt>
                <dd>2003</dd>
              </div>
              <div>
                <dt>Coverage</dt>
                <dd>UK-wide</dd>
              </div>
              <div>
                <dt>Support</dt>
                <dd>24/7</dd>
              </div>
            </dl>
            <div className="about-bottom">
              <a className="call-card" href={COMPANY.phoneHref}>
                <i className="call-badge">
                  <Phone size={20} />
                </i>
                <span className="call-text">
                  <small>Call directly 24/7</small>
                  <strong>{COMPANY.phone}</strong>
                </span>
                <ArrowUpRight className="call-arrow" size={18} />
              </a>
              <Link className="about-more" to="/people">
                More about ESSL <ArrowUpRight size={16} />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section services-section" id="services">
        <div className="shell">
          <div className="section-heading section-heading-light">
            <div>
              <Eyebrow number="02">What we do</Eyebrow>
              <h2>
                Expertise across
                <br />
                <em>every environment.</em>
              </h2>
            </div>
            <div className="section-heading-aside">
              <p>
                From dedicated security personnel to specialist support services, ESSL delivers
                solutions tailored to the needs of modern businesses and properties.
              </p>
              <Link className="text-link text-link-light" to="/contact-us">
                Talk to our team <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <div className="services-grid">
            {services.map((service, index) => {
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
              <Eyebrow number="03">The ESSL difference</Eyebrow>
              <h2>
                Built on experience.
                <br />
                <em>Driven by standards.</em>
              </h2>
            </div>
            <p className="section-heading-aside">
              A considered approach to professional protection: responsive support, clear
              communication and the right people for every place.
            </p>
          </div>
          <div className="principle-grid">
            {principles.map((item, index) => {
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
              <span>Experience, at a glance</span>
              <p>Professional capability, backed by an established team.</p>
            </div>
            <div className="stat-item">
              <motion.strong
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55 }}
              >
                <CountUp to={250} />
                <span>+</span>
              </motion.strong>
              <span>Professional team</span>
            </div>
            <div className="stat-item">
              <motion.strong
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: 0.12 }}
              >
                <CountUp to={250} delay={0.12} />
                <span>+</span>
              </motion.strong>
              <span>Projects complete</span>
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
            <Eyebrow number="04">Digital innovation</Eyebrow>
            <h2>
              Complete site control with the <em>ESSL client app.</em>
            </h2>
            <p className="lead-copy">
              Stay informed, connected, and in control of your security operations anytime,
              anywhere. The ESSL Client App is built to provide transparency, efficiency, and
              real-time access to essential site activities, all from your fingertips.
            </p>
            <div className="app-feature-grid">
              {appFeatures.map((feature) => {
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
              <Eyebrow number="05">Latest insights</Eyebrow>
              <h2>
                Perspectives on
                <br />
                <em>professional security.</em>
              </h2>
            </div>
            <span className="issue-mark">
              FIELD NOTES <i>—</i> 2025
            </span>
          </div>
          <article className="insight-card">
            <div className="insight-image">
              <img
                src={patrolImage.url}
                alt="Mobile patrol team on a commercial site"
                width="1792"
                height="1008"
                loading="lazy"
              />
              <span className="image-label">
                FIELD NOTES <i>05 / 01</i>
              </span>
            </div>
            <div className="insight-copy">
              <span className="insight-date">
                August 18, 2025 <i>·</i> 6 min read
              </span>
              <h3>Choosing the right security approach: Mobile Patrols VS Static Approach</h3>
              <p>
                Two approaches, one important decision. Explore the considerations that can help
                shape a security plan around your site.
              </p>
              <Link className="text-link" to="/contact-us">
                Read more <ArrowUpRight size={15} />
              </Link>
            </div>
            <span className="insight-index">01</span>
          </article>
        </div>
      </section>

      <section className="section industries-section" id="industries">
        <div className="shell">
          <div className="section-heading industries-heading">
            <div>
              <Eyebrow number="06">Who we protect</Eyebrow>
              <h2>
                Security tailored to
                <br />
                <em>every industry.</em>
              </h2>
            </div>
            <p className="section-heading-aside">
              A thoughtful security approach begins with understanding the place, its people and how
              it works.
            </p>
          </div>
          <div className="industry-grid">
            {industries.map((industry, index) => {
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
            <Eyebrow number="08">The details matter</Eyebrow>
            <h2>
              Dependable solutions.
              <br />
              <em>Professional standards.</em>
            </h2>
            <p>Thoughtful site support, built around clear expectations and professional people.</p>
            <div className="checklist glass-panel">
              {[
                "Fully Insured & Vetted Staff",
                "SIA-Approved Officers",
                "Nationwide Rapid Response",
                "Real-Time Reporting & GPS Tracking",
                "Bespoke Service Agreements",
                "Available 24 Hours",
              ].map((item) => (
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
            <Eyebrow number="09">Client experience</Eyebrow>
            <h2>
              Trust is built through
              <br />
              <em>every detail.</em>
            </h2>
            <p>
              A set of working principles for professional protection—clear, considered and
              accountable.
            </p>
          </div>
          <div className="experience-grid">
            <Reveal className="experience-card">
              <span className="experience-number">01</span>
              <span className="experience-icon">
                <MessageCircle size={19} />
              </span>
              <h3>Communication, made clear.</h3>
              <p>Keep the right people informed with timely, useful updates.</p>
              <span className="experience-rule" />
            </Reveal>
            <Reveal className="experience-card" delay={0.08}>
              <span className="experience-number">02</span>
              <span className="experience-icon">
                <Building2 size={19} />
              </span>
              <h3>Built around your site.</h3>
              <p>Shape the service around the environment and its daily needs.</p>
              <span className="experience-rule" />
            </Reveal>
            <Reveal className="experience-card" delay={0.16}>
              <span className="experience-number">03</span>
              <span className="experience-icon">
                <FileClock size={19} />
              </span>
              <h3>Accountability in detail.</h3>
              <p>Support visibility with reporting and digital site information.</p>
              <span className="experience-rule" />
            </Reveal>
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
            <Eyebrow>Get in touch</Eyebrow>
            <h2 className="contact-title">
              <MaskLine>Ready for a higher</MaskLine>
              <MaskLine delay={0.12}>
                standard of <em>security?</em>
              </MaskLine>
            </h2>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              Discover how ESSL can safeguard and streamline your business.
            </motion.p>
            <motion.div
              className="contact-actions"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <a className="button button-primary" href={COMPANY.phoneHref}>
                Quote now <ArrowUpRight size={15} />
              </a>
              <a className="button button-glass" href="mailto:info@esslondon.co.uk">
                Contact our team <ArrowUpRight size={15} />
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
              <span className="live-dot" /> Control room open 24/7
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
            <a className="contact-row" href="mailto:info@esslondon.co.uk">
              <i className="contact-row-icon">
                <MessageCircle size={18} />
              </i>
              <span>
                <small>Email ESSL</small>
                <strong>info@esslondon.co.uk</strong>
              </span>
              <ArrowUpRight className="contact-row-arrow" size={18} />
            </a>
            <p className="contact-panel-foot">Professional protection, across the UK.</p>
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
            <p>Find an answer to a few common questions about ESSL and its services.</p>
            <a className="text-link" href="mailto:info@esslondon.co.uk">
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

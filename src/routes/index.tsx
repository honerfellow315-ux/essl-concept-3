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
  Headphones,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";

import { LegacyExperience } from "../components/legacy-experience";

import {
  heroImage,
  mannedGuardingImage,
  aboutCompanyImage,
  aboutDetailImage,
  insightsImage,
  commercialImage,
  ctaImage,
  industryCommercialImage,
  industryConstructionImage,
  industryEventsImage,
  industryRetailImage,
  industryResidentialImage,
  industryHospitalityImage,
  orbitSymbol,
  logoLight,
  logoColour,
  constructionImage,
  eventsImage,
  facilitiesImage,
  retailImage,
  doorsImage,
  patrolImage,
} from "../lib/images";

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

const mapPoints = [
  { name: "Newcastle", x: 300, y: 46 },
  { name: "Darlington", x: 280, y: 124, left: true },
  { name: "Middlesbrough", x: 346, y: 108 },
  { name: "York", x: 322, y: 192 },
  { name: "Bradford", x: 238, y: 218, left: true },
  { name: "Leeds", x: 284, y: 242 },
  { name: "Hull", x: 420, y: 226 },
  { name: "London", x: 352, y: 392, hub: true },
];

const mapLinks = [
  "M300 46 C292 80 284 100 280 124",
  "M300 46 C326 64 342 84 346 108",
  "M280 124 C298 150 314 168 322 192",
  "M346 108 C340 140 330 166 322 192",
  "M322 192 C306 212 294 228 284 242",
  "M238 218 C254 226 270 234 284 242",
  "M322 192 C360 196 396 208 420 226",
  "M284 242 C300 300 330 350 352 392",
];

const navigation = [
  { label: "Home", href: "#home", id: "home" },
  { label: "About", href: "#about", id: "about" },
  { label: "Services", href: "#services", id: "services" },
  { label: "People", href: "#people", id: "people" },
  { label: "Innovation", href: "#technology", id: "technology" },
  { label: "Contact Us", href: "#contact", id: "contact" },
];

const services = [
  {
    id: "01",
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
    title: "Construction Sites & Buildings",
    description: "Protecting valuable equipment, materials, and people across active sites.",
    image: constructionImage.url,
    alt: "Security officer at a London construction site",
    icon: HardHat,
    variant: "standard",
  },
  {
    id: "03",
    title: "Event Security",
    description: "Ensuring safety and control for events of all sizes.",
    image: eventsImage.url,
    alt: "Event security professional welcoming guests at a London venue",
    icon: CalendarDays,
    variant: "standard",
  },
  {
    id: "04",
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
    title: "Facilities Maintenance",
    description: "Reactive and planned maintenance services from certified professionals.",
    image: facilitiesImage.url,
    alt: "Facilities professional checking a commercial building control panel",
    icon: Wrench,
    variant: "standard",
  },
  {
    id: "06",
    title: "Retail Security",
    description: "At ESSL, we understand the fast-paced, high-risk nature of the retail sector.",
    image: retailImage.url,
    alt: "Security professional in a refined retail environment",
    icon: ShoppingBag,
    variant: "standard",
  },
  {
    id: "07",
    title: "Mobile Patrols",
    description: "Consistent patrols—both scheduled and random—ensuring full incident reporting.",
    image: patrolImage.url,
    alt: "Mobile patrol officer walking a commercial estate at dawn",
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
  { title: "Commercial Properties", image: industryCommercialImage.url, position: "center" },
  { title: "Construction & Development", image: industryConstructionImage.url, position: "center" },
  { title: "Events & Venues", image: industryEventsImage.url, position: "center" },
  { title: "Retail Environments", image: industryRetailImage.url, position: "center" },
  { title: "Residential Properties", image: industryResidentialImage.url, position: "center" },
  { title: "Hospitality & Leisure", image: industryHospitalityImage.url, position: "center" },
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
    question: "What security services does ESSL provide?",
    answer:
      "ESSL provides manned guarding, construction-site security, event security, door supervision, facilities maintenance, retail security and mobile patrols.",
  },
  {
    question: "Where does ESSL operate?",
    answer:
      "The supplied company information names London, Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull and York, as well as surrounding regions.",
  },
  {
    question: "Are ESSL security officers SIA licensed?",
    answer:
      "The company brief identifies SIA-approved officers and the SIA Approved Contractor Scheme among its professional standards.",
  },
  {
    question: "Does ESSL offer 24/7 support?",
    answer: "ESSL states that support is available 24 hours a day, around client requirements.",
  },
  {
    question: "How can I request a quotation?",
    answer:
      "Call 0333 305 0012 or email info@esslondon.co.uk to discuss your requirements with the ESSL team.",
  },
];

function Eyebrow({ number, children }: { number: string; children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span className="eyebrow-number">{number}</span>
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("home");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    navigation.forEach(({ id }) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="site-shell">
        <div className="topline">
          <div className="shell topline-inner">
            <p>
              European Security Services <span aria-hidden="true">|</span> Professional protection
              across the UK
            </p>
            <a href="tel:03333050012">
              <span className="status-dot" /> 24/7 operational support
            </a>
          </div>
        </div>

        <header className="site-nav">
          <div className="shell nav-inner">
            <a
              className="brand-lockup"
              href="#home"
              aria-label="ESSL home"
              onClick={() => setActiveSection("home")}
            >
              <img src={orbitSymbol.url} alt="" width="44" height="32" />
              <span className="brand-word">
                ESSL<span className="brand-period">.</span>
              </span>
            </a>
            <nav className="desktop-nav" aria-label="Main navigation">
              {navigation.map((item) => (
                <a
                  key={item.id}
                  className={activeSection === item.id ? "nav-link is-active" : "nav-link"}
                  href={item.href}
                  onClick={() => setActiveSection(item.id)}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="nav-actions">
              <a className="staff-link" href="#contact">
                Register as Staff <ArrowUpRight size={13} />
              </a>
              <a className="button button-nav" href="#contact">
                Request a Quote <ArrowUpRight size={14} />
              </a>
            </div>
            <button
              className="menu-toggle"
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
          <nav
            id="mobile-menu"
            className={menuOpen ? "mobile-nav is-open" : "mobile-nav"}
            aria-label="Mobile navigation"
          >
            {navigation.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => {
                  setActiveSection(item.id);
                  setMenuOpen(false);
                }}
              >
                {item.label}
                <ArrowUpRight size={15} />
              </a>
            ))}
            <a className="mobile-quote" href="#contact" onClick={() => setMenuOpen(false)}>
              Request a Quote <ArrowUpRight size={15} />
            </a>
          </nav>
        </header>

        <main>
          <div className="hero-legacy">
          <div className="hero-pin">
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
                <a className="hero-est" href="#legacy" aria-label="Established 2003 — see the ESSL legacy">
                  <img src={orbitSymbol.url} alt="" width="26" height="19" />
                  <strong>EST. 2003</strong>
                </a>
                <p className="hero-kicker">
                  <span className="kicker-line" /> European Security Services{" "}
                  <span className="kicker-separator">/</span> London, UK
                </p>
                <h1 id="hero-title">
                  Protection is not an option.
                  <br />
                  <span>It’s a standard.</span>
                </h1>
                <p className="hero-subtitle">Advanced security solutions for every space.</p>
                <p className="hero-description">
                  Professional security services built around experience, accountability and a
                  commitment to protecting businesses, properties and people across the United
                  Kingdom.
                </p>
                <div className="hero-actions">
                  <a className="button button-primary" href="#services">
                    Explore our services <ArrowDownRight size={16} />
                  </a>
                  <a className="button button-glass" href="#contact">
                    Request a free quote <ArrowUpRight size={15} />
                  </a>
                </div>
                <div className="hero-proof">
                  <span>
                    <span className="proof-icon">
                      <Clock3 size={15} />
                    </span>{" "}
                    Support, day and night
                  </span>
                  <span className="proof-divider" />
                  <span>
                    <span className="proof-icon">
                      <BadgeCheck size={15} />
                    </span>{" "}
                    SIA ACS
                  </span>
                </div>
              </motion.div>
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
              <a className="scroll-cue" href="#legacy">
                <span className="scroll-cue-icon">
                  <ArrowDown size={14} />
                </span>{" "}
                Scroll · London to Leeds
              </a>
            </div>
            <div className="hero-side-note">
              <span>Protection, with purpose.</span>
              <span className="side-note-line" />
            </div>
          </section>
          </div>
          <LegacyExperience />
          </div>

          <section
            className="standards-strip"
            id="standards"
            aria-label="Professional standards named in the company brief"
          >
            <div className="shell standards-inner">
              <div className="standards-heading">
                <span>Trusted standards</span>
                <strong>
                  Professional standards.
                  <br />
                  Trusted protection.
                </strong>
              </div>
              <div className="standard-wordmark">
                SIA <small>Approved Contractor Scheme</small>
              </div>
              <div className="standard-wordmark">
                ISO <small>9001</small>
              </div>
              <div className="standard-wordmark">
                Safe<span>Contractor</span>
              </div>
              <div className="standard-wordmark">
                ICO <small>Registration</small>
              </div>
              <div className="standard-wordmark">
                Social <span>Value</span>
                <small>Certificate</small>
              </div>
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
                    src={aboutDetailImage.url}
                    alt="Security officer at a London building reception"
                    width="1792"
                    height="1008"
                    loading="lazy"
                  />
                </Reveal>
                <div className="about-index">
                  ESSL <span>—</span> 2003
                </div>
                <div className="about-float glass-panel">
                  <span className="float-mark">
                    <img src={orbitSymbol.url} alt="" width="46" height="32" loading="lazy" />
                  </span>
                  <span>
                    <strong>Local knowledge.</strong>
                    <small>Nationwide reach.</small>
                  </span>
                  <ArrowUpRight size={17} />
                </div>
              </div>
              <Reveal className="about-copy">
                <Eyebrow number="01">Who we are</Eyebrow>
                <h2>
                  Protecting homes,
                  <br />
                  <em>businesses</em> and peace.
                </h2>
                <p className="lead-copy">
                  ESSL is a trusted name in security across London and beyond. With over 30 years of
                  industry expertise, we are committed to delivering tailored security solutions not
                  only within London but also in surrounding regions including Leeds, Bradford,
                  Darlington, Newcastle, Middlesbrough, Hull, York, and more.
                </p>
                <p>
                  From the bustling streets of Central London to the quiet surroundings of Hyde
                  Park, our experienced team ensures safety with professionalism and precision. At
                  ESSL, our mission is to provide peace of mind through dependable, responsive, and
                  high-quality security services.
                </p>
                <div className="about-facts">
                  <div>
                    <strong>2003</strong>
                    <span>Founded</span>
                  </div>
                  <div>
                    <strong>UK-wide</strong>
                    <span>Coverage</span>
                  </div>
                  <div>
                    <strong>24/7</strong>
                    <span>Support</span>
                  </div>
                </div>
                <div className="about-bottom">
                  <a className="text-link" href="#people">
                    More about ESSL <ArrowUpRight size={16} />
                  </a>
                  <a className="call-card" href="tel:03333050977">
                    <span>
                      <Phone size={15} /> Call directly 24/7
                    </span>
                    <strong>0333 305 0977</strong>
                  </a>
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
                  <a className="text-link text-link-light" href="#contact">
                    Talk to our team <ArrowUpRight size={15} />
                  </a>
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
                        <span>
                          {service.id} <i>/</i> 07
                        </span>
                        <span className="service-icon">
                          <Icon size={17} />
                        </span>
                      </div>
                      <div className="service-card-copy">
                        <h3>{service.title}</h3>
                        <p>{service.description}</p>
                        <a href="#contact" aria-label={`Learn more about ${service.title}`}>
                          Learn more <ArrowUpRight size={14} />
                        </a>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
              <div className="service-footnote">
                <span className="orbit-dash" /> Bespoke support, shaped around your environment{" "}
                <a href="#contact">
                  Start a conversation <ArrowRight size={14} />
                </a>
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
                  Complete site control
                  <br />
                  with the <em>ESSL client app.</em>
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
                <a className="text-link text-link-light" href="#contact">
                  Ask about the client app <ArrowUpRight size={15} />
                </a>
              </div>
              <div
                className="device-stage"
                aria-label="Illustration of the ESSL client application"
              >
                <div className="device-orbit device-orbit-one" />
                <div className="portal-mockup glass-panel">
                  <div className="portal-top">
                    <span className="portal-brand">
                      <img src={orbitSymbol.url} alt="" width="21" height="16" loading="lazy" />{" "}
                      ESSL <small>CLIENT PORTAL</small>
                    </span>
                    <span className="portal-avatar">JD</span>
                  </div>
                  <div className="portal-greeting">
                    <span>Good morning, James</span>
                    <strong>Site overview</strong>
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
                    <div className="phone-tabbar">
                      <span>Overview</span>
                      <span>Schedule</span>
                      <span>Messages</span>
                    </div>
                  </div>
                </div>
                <div className="device-float-card glass-panel">
                  <span>
                    <span className="live-dot" /> LIVE VISIBILITY
                  </span>
                  <strong>
                    Clear, connected
                    <br />
                    site reporting.
                  </strong>
                  <ArrowUpRight size={16} />
                </div>
                <div className="app-logo-plaque">
                  <img
                    src={logoColour.url}
                    alt="ESSL logo"
                    width="112"
                    height="75"
                    loading="lazy"
                  />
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
                    src={insightsImage.url}
                    alt="Mobile patrol officer at a commercial property before sunrise"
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
                  <a className="text-link" href="#contact">
                    Read more <ArrowUpRight size={15} />
                  </a>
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
                  A thoughtful security approach begins with understanding the place, its people and
                  how it works.
                </p>
              </div>
              <div className="industry-grid">
                {industries.map((industry, index) => (
                  <Reveal
                    className={`industry-tile industry-tile-${index + 1}`}
                    key={industry.title}
                    delay={(index % 3) * 0.06}
                  >
                    <img src={industry.image} alt="" width="1792" height="1008" loading="lazy" />
                    <span className="industry-number">0{index + 1}</span>
                    <span className="industry-title">
                      {industry.title}
                      <ArrowUpRight size={15} />
                    </span>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          <section className="section coverage-section" id="coverage">
            <div className="shell coverage-layout">
              <div className="coverage-copy">
                <Eyebrow number="07">Where we operate</Eyebrow>
                <h2>
                  From London to Leeds.
                  <br />
                  <em>One trusted name.</em>
                </h2>
                <p>
                  ESSL delivers professional security solutions across a broad network of locations
                  throughout the United Kingdom.
                </p>
                <span className="coverage-note">
                  <span className="live-dot" /> Locations named in the company brief
                </span>
              </div>
              <div
                className="coverage-map"
                aria-label="Schematic of ESSL's listed UK locations; not to scale"
              >
                <svg
                  className="map-lines"
                  viewBox="0 0 640 440"
                  role="img"
                  aria-label="Abstract map lines connecting listed UK locations"
                >
                  {mapLinks.map((d) => (
                    <path key={d} d={d} />
                  ))}
                  {mapPoints.map((p) => (
                    <circle
                      key={p.name}
                      cx={p.x}
                      cy={p.y}
                      r="7"
                      className={p.hub ? "is-hub" : undefined}
                    />
                  ))}
                </svg>
                {mapPoints.map((p) => (
                  <div
                    key={p.name}
                    className={`map-label${p.left ? " is-left" : ""}`}
                    style={{ left: `${(p.x / 640) * 100}%`, top: `${(p.y / 440) * 100}%` }}
                  >
                    <span />
                    {p.name}
                  </div>
                ))}
                <span className="map-compass">
                  N <ArrowDownRight size={18} />
                </span>
                <span className="map-scale">
                  UK COVERAGE <i>—</i> SCHEMATIC
                </span>
              </div>
              <div className="location-list" aria-label="Locations listed by ESSL">
                {locations.map((location, index) => (
                  <span key={location}>
                    <i>0{index + 1}</i>
                    {location}
                    <MapPin size={13} />
                  </span>
                ))}
              </div>
            </div>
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
                <p>
                  Thoughtful site support, built around clear expectations and professional people.
                </p>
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
            <img
              className="contact-image"
              src={ctaImage.url}
              alt="Security officer standing in a London glass atrium"
              width="1792"
              height="1008"
              loading="lazy"
            />
            <div className="contact-wash" />
            <div className="shell contact-layout">
              <div className="contact-copy">
                <Eyebrow number="10">Make the next move</Eyebrow>
                <h2>
                  Ready for a higher
                  <br />
                  standard of <em>security?</em>
                </h2>
                <p>Discover how ESSL can safeguard and streamline your business.</p>
                <div className="contact-actions">
                  <a className="button button-primary" href="tel:03333050012">
                    Quote now <ArrowUpRight size={15} />
                  </a>
                  <a className="button button-glass" href="mailto:info@esslondon.co.uk">
                    Contact our team <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
              <div className="contact-panel glass-panel">
                <span className="contact-panel-kicker">
                  <span className="live-dot" /> Here when you need us
                </span>
                <a href="tel:03333050012">
                  <Phone size={16} />
                  <span>
                    <small>Call our team</small>
                    <strong>0333 305 0012</strong>
                  </span>
                  <ArrowUpRight size={15} />
                </a>
                <a href="mailto:info@esslondon.co.uk">
                  <MessageCircle size={16} />
                  <span>
                    <small>Email ESSL</small>
                    <strong>info@esslondon.co.uk</strong>
                  </span>
                  <ArrowUpRight size={15} />
                </a>
                <div className="contact-panel-foot">Professional protection, across the UK.</div>
              </div>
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
                {questions.map((item, index) => (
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
        </main>

        <footer className="site-footer">
          <div className="threat-strip">
            <div className="shell threat-inner">
              <span className="threat-icon">
                <BadgeCheck size={14} />
              </span>
              <span>CURRENT UK THREAT LEVEL</span>
              <strong>SEVERE</strong>
              <i /> <small>As supplied in the company brief</small>
            </div>
          </div>
          <div className="shell footer-main">
            <div className="footer-brand">
              <a href="#home" className="footer-lockup">
                <img
                  src={orbitSymbol.url}
                  alt="ESSL orbit emblem"
                  width="74"
                  height="52"
                  loading="lazy"
                />
                <strong>
                  ESSL<span>.</span>
                </strong>
              </a>
              <p>
                European Security Services (London) Limited. Professional protection shaped around
                people, places and purpose.
              </p>
              <div className="footer-apps">
                <span>Official Staff App</span>
                <span>Official Client App</span>
              </div>
            </div>
            <div className="footer-column">
              <span className="footer-label">Explore</span>
              <a href="#about">About ESSL</a>
              <a href="#services">Our services</a>
              <a href="#people">The ESSL difference</a>
              <a href="#technology">Digital innovation</a>
              <a href="#faq">Questions, answered</a>
            </div>
            <div className="footer-column">
              <span className="footer-label">Services</span>
              {services.slice(0, 5).map((service) => (
                <a key={service.id} href="#services">
                  {service.title}
                </a>
              ))}
            </div>
            <div className="footer-column footer-contact">
              <span className="footer-label">Contact & offices</span>
              <a href="tel:03333050012">0333 305 0012</a>
              <a href="mailto:info@esslondon.co.uk">info@esslondon.co.uk</a>
              <p>
                <strong>Head Office</strong>240 York Road, Leeds,
                <br />
                England LS9 9BP
              </p>
              <p>
                <strong>Operational Office</strong>2A Rostrevor Road, Fulham,
                <br />
                London, SW6 5AD
              </p>
            </div>
          </div>
          <div className="footer-logo-band">
            <div className="shell footer-logo-inner">
              <span>EUROPEAN SECURITY SERVICES (LONDON) LIMITED</span>
              <img src={logoLight.url} alt="ESSL logo" width="116" height="78" loading="lazy" />
              <span>
                COMPANY REG. 04817379 <i>·</i> VAT 815 4532 40
              </span>
            </div>
          </div>
          <div className="shell footer-bottom">
            <span>© {new Date().getFullYear()} European Security Services.</span>
            <div className="social-labels">
              <span>Facebook</span>
              <span>Twitter</span>
              <span>Instagram</span>
              <span>LinkedIn</span>
            </div>
            <a href="#home">
              Back to top <ArrowUpRight size={13} />
            </a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

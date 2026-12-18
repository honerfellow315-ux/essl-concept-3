import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig, motion, useScroll } from "framer-motion";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, ChevronDown, Facebook, Instagram, Linkedin, Mail, Phone, Twitter, X } from "lucide-react";

import { orbitSymbol, logoWhite, anniversaryEmblem } from "../lib/images";
import { CMS_FOOTER, CMS_SOCIAL, COMPANY, MAIN_NAV, SERVICES } from "../lib/site-data";
import { CmsLink } from "../lib/cms/page-content";
import { ScrollEffects } from "./scroll-effects";
import { DepthCards } from "./depth-cards";

// Android and Apple marks (Simple Icons, CC0)
const ANDROID_PATH =
  "M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z";
const APPLE_PATH =
  "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";

// Social links: replace each "#" with the real profile URL (later this can come from the admin panel).
const whatsappUrl = () =>
  `https://api.whatsapp.com/send/?phone=${(COMPANY as { whatsapp?: string }).whatsapp ?? "447719194293"}&type=phone_number&app_absent=0`;

// Official WhatsApp mark (Simple Icons, CC0)
const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";

function WhatsAppIcon({ size = 17 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d={WHATSAPP_PATH} />
    </svg>
  );
}

const SOCIAL_ICONS = [
  { key: "linkedin", label: "LinkedIn", Icon: Linkedin },
  { key: "facebook", label: "Facebook", Icon: Facebook },
  { key: "instagram", label: "Instagram", Icon: Instagram },
  { key: "x", label: "X (Twitter)", Icon: Twitter },
];

/** Social icons: the links saved in Settings > Social links (empty ones are hidden), or built-in placeholders. */
function socialLinks() {
  const configured = Object.keys(CMS_SOCIAL).length > 0;
  return SOCIAL_ICONS.map(({ key, label, Icon }) => ({ label, Icon, href: configured ? (CMS_SOCIAL[key] ?? "") : "#" })).filter(
    (s) => s.href,
  );
}

const DEFAULT_FOOTER_COLUMNS = [
  {
    title: "Company",
    links: [
      { label: "About ESSL", to: "/about-us" },
      { label: "People", to: "/people" },
      { label: "Coverage areas", to: "/coverage" },
      { label: "Innovation", to: "/innovation" },
      { label: "Impact", to: "/impact" },
      { label: "News", to: "/news" },
    ],
  },
  {
    title: "Useful links",
    links: [
      { label: "Request a quote", to: "/contact-us" },
      { label: "Register as Staff", to: COMPANY.staffRegisterUrl },
      { label: "SIA approved register", to: COMPANY.siaUrl },
      { label: "Social responsibility", to: "/corporate-social-responsibility" },
      { label: "Privacy policy", to: "/privacy-policy" },
    ],
  },
];

function FooterColumn({ column }: { column: { title: string; links: { label: string; to: string }[] } }) {
  return (
    <nav className="footer-column" aria-label={column.title}>
      <span className="footer-label">{column.title}</span>
      {column.links.map((l) => (
        <CmsLink key={`${l.label}-${l.to}`} href={l.to}>
          {l.label}
        </CmsLink>
      ))}
    </nav>
  );
}

function AppPortal({ name, apps }: { name: string; apps: { ios: string; android: string } }) {
  return (
    <div className="footer-app">
      <strong>{name}</strong>
      {[
        { label: "iPhone", href: apps.ios, path: APPLE_PATH },
        { label: "Android", href: apps.android, path: ANDROID_PATH },
      ].map((a) => (
        <a key={a.label} href={a.href} target="_blank" rel="noreferrer" aria-label={`${name} for ${a.label}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={a.path} />
          </svg>
          {a.label}
        </a>
      ))}
    </div>
  );
}

/** Shared chrome (header, footer) for every page. */
export function SiteLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const { pathname } = useLocation();
  const footerColumns = CMS_FOOTER.columns.length ? CMS_FOOTER.columns : DEFAULT_FOOTER_COLUMNS;
  // 0 at the top of the page, 1 at the bottom; drives the light around the header
  const { scrollYProgress } = useScroll();

  useEffect(() => setMenuOpen(false), [pathname]);

  const isActive = (to: string) =>
    to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
  const serviceActive = SERVICES.some((s) => pathname === `/${s.slug}`);

  return (
    <MotionConfig reducedMotion="user">
      <div className="site-shell">
        <header className="site-nav">
          <div className="shell">
            <div className="nav-inner">
              <div className="nav-glass" aria-hidden="true" />
              <svg className="nav-progress" aria-hidden="true">
                <defs>
                  <linearGradient id="nav-orbit" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" stopColor="var(--blue)" />
                    <stop offset="0.35" stopColor="var(--cyan)" />
                    <stop offset="0.65" stopColor="var(--lime)" />
                    <stop offset="1" stopColor="var(--violet)" />
                  </linearGradient>
                </defs>
                <motion.rect
                  width="100%"
                  height="100%"
                  rx="13"
                  style={{ pathLength: scrollYProgress }}
                />
              </svg>
              <Link className="brand-lockup" to="/" aria-label="ESSL home">
                <img className="brand-emblem" src={orbitSymbol.url} alt="" width="900" height="424" />
                <span className="brand-rule" aria-hidden="true" />
                {/* official E·S·S·L lettering, cropped from the white logo with CSS */}
                <span className="brand-wordmark" aria-hidden="true">
                  <img src={logoWhite.url} alt="" width="1200" height="400" />
                </span>
              </Link>
            <nav className="desktop-nav" aria-label="Main navigation">
              {MAIN_NAV.map((item) =>
                "children" in item ? (
                  <div className="nav-item has-menu" key={item.to}>
                    <Link
                      to={item.to}
                      className={isActive(item.to) || serviceActive ? "nav-link is-active" : "nav-link"}
                    >
                      {item.label} <ChevronDown size={13} />
                    </Link>
                    <div className="nav-menu" role="menu">
                      {SERVICES.map((s) => (
                        <Link key={s.slug} to="/$slug" params={{ slug: s.slug }} role="menuitem">
                          {s.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={isActive(item.to) ? "nav-link is-active" : "nav-link"}
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>
            <div className="nav-actions">
              <div className="nav-meta">
                <a className="support-link" href={COMPANY.phoneHref}>
                  <span className="status-dot" /> 24/7 support
                </a>
                <a className="staff-link" href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">
                  Register as Staff <ArrowUpRight size={12} />
                </a>
              </div>
              <Link className="nav-cta" to="/contact-us">
                <span className="nav-cta-face">
                  Request a Quote
                  <span className="nav-cta-orb">
                    <ArrowUpRight size={15} />
                  </span>
                </span>
              </Link>
            </div>
            {/* phones only: a small call button sits in the middle of the header */}
            <a className="nav-mobile-cta" href={COMPANY.phoneHref} aria-label="Call ESSL">
              <Phone size={14} aria-hidden="true" /> Call
            </a>
            <button
              className="menu-toggle"
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <X size={21} />
              ) : (
                <svg className="menu-bars" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                </svg>
              )}
            </button>
            </div>
          </div>
          <nav
            id="mobile-menu"
            className={menuOpen ? "mobile-nav is-open" : "mobile-nav"}
            aria-label="Mobile navigation"
          >
            {MAIN_NAV.map((item) =>
              "children" in item ? (
                <div className="mobile-group" key={item.to}>
                  <div className="mobile-group-row">
                    <Link to={item.to}>{item.label}</Link>
                    <button
                      className="mobile-group-toggle"
                      type="button"
                      aria-label={servicesOpen ? "Hide service pages" : "Show service pages"}
                      aria-expanded={servicesOpen}
                      aria-controls="mobile-services"
                      onClick={() => setServicesOpen((open) => !open)}
                    >
                      <ChevronDown size={18} />
                    </button>
                  </div>
                  <div
                    id="mobile-services"
                    className={servicesOpen ? "mobile-sub is-open" : "mobile-sub"}
                  >
                    {SERVICES.map((service) => (
                      <Link key={service.slug} to="/$slug" params={{ slug: service.slug }}>
                        {service.title}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link key={item.to} to={item.to}>
                  {item.label}
                  <ArrowUpRight size={15} />
                </Link>
              ),
            )}
            <a href={COMPANY.phoneHref}>
              24/7 operational support
              <ArrowUpRight size={15} />
            </a>
            <a href={COMPANY.staffRegisterUrl} target="_blank" rel="noreferrer">
              Register as Staff
              <ArrowUpRight size={15} />
            </a>
            <Link className="mobile-quote" to="/contact-us">
              Request a Quote <ArrowUpRight size={15} />
            </Link>
          </nav>
        </header>

        <ScrollEffects />
        <DepthCards />
        <main>{children}</main>

        <footer className="site-footer">
          <div className="shell footer-wrap">
            <div className="glass-ring threat-banner">
              <span className="threat-beacon" aria-hidden="true" />
              <span className="threat-title">Current UK threat level</span>
              <strong>{COMPANY.threatLevel}</strong>
              <span className="threat-note">An attack is highly likely</span>
              <a href={COMPANY.threatUrl} target="_blank" rel="noreferrer">
                Source: MI5 <ArrowUpRight size={13} />
              </a>
            </div>

            <div className="glass-ring footer-capsule">
              <div className="footer-main">
                <div className="footer-anniversary">
                  <img src={anniversaryEmblem.url} alt="ESSL 24 years emblem" width="160" height="160" loading="lazy" />
                  <span>Est. 2003</span>
                  <div className="footer-socials">
                    {socialLinks().map(({ label, href, Icon }) => (
                      <a
                        key={label}
                        href={href}
                        aria-label={label}
                        title={label}
                        {...(href === "#" ? { onClick: (e) => e.preventDefault() } : { target: "_blank", rel: "noreferrer" })}
                      >
                        <Icon size={17} strokeWidth={1.8} />
                      </a>
                    ))}
                  </div>
                </div>
                <FooterColumn column={footerColumns[0]} />
                <nav className="footer-column" aria-label="Services">
                  <span className="footer-label">Services</span>
                  {SERVICES.filter((s) => s.featured)
                    .slice(0, 5)
                    .map((s) => (
                      <Link key={s.slug} to="/$slug" params={{ slug: s.slug }}>
                        {s.title}
                      </Link>
                    ))}
                  <Link to="/services">All services</Link>
                </nav>
                {footerColumns.slice(1).map((col) => (
                  <FooterColumn key={col.title} column={col} />
                ))}
                <div className="footer-column footer-contact">
                  <span className="footer-label">Contact</span>
                  <a className="footer-line" href={COMPANY.phoneHref}>
                    <Phone size={15} strokeWidth={1.9} />
                    {COMPANY.phone}
                  </a>
                  <a className="footer-line" href={`mailto:${COMPANY.email}`}>
                    <Mail size={15} strokeWidth={1.9} />
                    {COMPANY.email}
                  </a>
                  {COMPANY.offices.map((o) => (
                    <p key={o.label}>
                      <strong>{o.label}</strong>
                      {o.lines[0]}, {o.lines[1]}
                    </p>
                  ))}
                </div>
                <div className="footer-column footer-portals">
                  <span className="footer-label">App portals</span>
                  <AppPortal name="Client Portal" apps={COMPANY.clientApps} />
                  <AppPortal name="Staff Portal" apps={COMPANY.staffApps} />
                </div>
              </div>

              <div className="footer-bottom">
                <Link to="/" className="footer-lockup" aria-label="ESSL home">
                  <img src={orbitSymbol.url} alt="" width="900" height="424" />
                  <span className="brand-wordmark" aria-hidden="true">
                    <img src={logoWhite.url} alt="" width="1200" height="400" />
                  </span>
                </Link>
                <span>
                  {CMS_FOOTER.legal || `© 2027 ${COMPANY.name} · Company Reg. ${COMPANY.reg} · VAT ${COMPANY.vat}`}
                </span>
                <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  Back to top <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </footer>

        <a
          className="whatsapp-float"
          href={whatsappUrl()}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with ESSL on WhatsApp"
        >
          <span className="whatsapp-ring" aria-hidden="true" />
          <WhatsAppIcon size={27} />
          <span className="whatsapp-dot" aria-hidden="true" />
          <span className="whatsapp-tip">Chat on WhatsApp</span>
        </a>
      </div>
    </MotionConfig>
  );
}
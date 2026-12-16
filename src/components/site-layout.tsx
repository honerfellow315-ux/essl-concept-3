import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig, motion, useScroll } from "framer-motion";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, BadgeCheck, ChevronDown, Menu, X } from "lucide-react";

import { orbitSymbol, logoRegistered, logoWhite } from "../lib/images";
import { COMPANY, MAIN_NAV, SERVICES } from "../lib/site-data";

/** Shared chrome (header, footer) for every page. */
export function SiteLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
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
          </div>
          <nav
            id="mobile-menu"
            className={menuOpen ? "mobile-nav is-open" : "mobile-nav"}
            aria-label="Mobile navigation"
          >
            {MAIN_NAV.map((item) => (
              <Link key={item.to} to={item.to}>
                {item.label}
                <ArrowUpRight size={15} />
              </Link>
            ))}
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

        <main>{children}</main>

        <footer className="site-footer">
          <div className="threat-strip">
            <div className="shell threat-inner">
              <span className="threat-icon">
                <BadgeCheck size={14} />
              </span>
              <span>CURRENT UK THREAT LEVEL</span>
              <strong>{COMPANY.threatLevel}</strong>
              <i />{" "}
              <a href={COMPANY.threatUrl} target="_blank" rel="noreferrer">
                <small>Source: MI5</small>
              </a>
            </div>
          </div>
          <div className="shell footer-main">
            <div className="footer-brand">
              <Link to="/" className="footer-lockup">
                <img src={orbitSymbol.url} alt="ESSL orbit emblem" width="74" height="52" loading="lazy" />
                <strong>
                  ESSL<span>.</span>
                </strong>
              </Link>
              <p>
                European Security Services (London) Limited. Professional protection shaped around
                people, places and purpose.
              </p>
              <div className="footer-apps">
                <a href={COMPANY.staffApps.ios} target="_blank" rel="noreferrer">Staff App · iOS</a>
                <a href={COMPANY.staffApps.android} target="_blank" rel="noreferrer">Staff App · Android</a>
                <a href={COMPANY.clientApps.ios} target="_blank" rel="noreferrer">Client App · iOS</a>
                <a href={COMPANY.clientApps.android} target="_blank" rel="noreferrer">Client App · Android</a>
              </div>
            </div>
            <div className="footer-column">
              <span className="footer-label">Company</span>
              <Link to="/about-us">About ESSL</Link>
              <Link to="/people">People</Link>
              <Link to="/corporate-social-responsibility">Social responsibility</Link>
              <Link to="/impact">Impact</Link>
              <Link to="/innovation">Innovation</Link>
              <Link to="/coverage">Coverage areas</Link>
              <Link to="/news">News</Link>
              <Link to="/privacy-policy">Privacy policy</Link>
            </div>
            <div className="footer-column">
              <span className="footer-label">Services</span>
              {SERVICES.map((s) => (
                <Link key={s.slug} to="/$slug" params={{ slug: s.slug }}>
                  {s.title}
                </Link>
              ))}
            </div>
            <div className="footer-column footer-contact">
              <span className="footer-label">Contact & offices</span>
              <a href={COMPANY.phoneHref}>{COMPANY.phone}</a>
              <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
              {COMPANY.offices.map((o) => (
                <p key={o.label}>
                  <strong>{o.label}</strong>
                  {o.lines[0]},
                  <br />
                  {o.lines[1]}
                </p>
              ))}
            </div>
          </div>
          <div className="footer-logo-band">
            <div className="shell footer-logo-inner">
              <span>EUROPEAN SECURITY SERVICES (LONDON) LIMITED</span>
              <img src={logoRegistered.url} alt="ESSL logo" width="220" height="73" loading="lazy" />
              <span>
                COMPANY REG. {COMPANY.reg} <i>·</i> VAT {COMPANY.vat}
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
            <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Back to top <ArrowUpRight size={13} />
            </a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
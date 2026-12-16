import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Phone, ShieldCheck } from "lucide-react";

import { ACCREDITATIONS, COMPANY } from "../lib/site-data";

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span className="eyebrow-rule" />
      <span>{children}</span>
    </div>
  );
}

/** Dark hero band at the top of every inner page. */
export function PageHero({
  eyebrow,
  title,
  lead,
  image,
  crumbs,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  image?: string;
  crumbs?: { label: string; to?: string }[];
  children?: ReactNode;
}) {
  return (
    <section className="page-hero" style={image ? ({ ["--ph-image" as string]: `url(${image})` }) : undefined}>
      <div className="shell page-hero-inner">
        {crumbs && (
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            {crumbs.map((c) => (
              <span key={c.label}>
                <i>/</i>
                {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
              </span>
            ))}
          </nav>
        )}
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        {lead && <p className="page-lead">{lead}</p>}
        {children}
      </div>
    </section>
  );
}

export function QuoteBand({ title = "Get your free, no-obligation quote today" }: { title?: string }) {
  return (
    <section className="section quote-band">
      <div className="shell quote-band-inner">
        <div>
          <Eyebrow>Request a quote</Eyebrow>
          <h2>{title}</h2>
          <p>Discover how ESSL can safeguard and streamline your business.</p>
        </div>
        <div className="quote-band-actions">
          <Link className="button button-primary" to="/contact-us">
            Quote now <ArrowUpRight size={15} />
          </Link>
          <a className="button button-glass" href={COMPANY.phoneHref}>
            <Phone size={15} /> {COMPANY.phone}
          </a>
        </div>
      </div>
    </section>
  );
}

export function AccreditationStrip() {
  return (
    <section className="section accreditation-strip" aria-label="Accreditations and certifications">
      <div className="shell">
        <Eyebrow>Accreditations and certifications</Eyebrow>
        <ul className="accreditation-list">
          {ACCREDITATIONS.map((a) => (
            <li key={a.name}>
              <a href={a.href} target="_blank" rel="noreferrer">
                <ShieldCheck size={18} />
                <strong>{a.name}</strong>
                <span>{a.note}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

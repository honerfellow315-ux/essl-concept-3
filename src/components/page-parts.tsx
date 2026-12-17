import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Award, HardHat, HeartHandshake, LockKeyhole, Phone, ShieldCheck } from "lucide-react";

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

// Drop official logo files into src/assets/certs/ named sia, iso, safecontractor, ico, social-value
// (png, svg, jpg or webp). They replace the icons automatically.
const CERT_LOGOS = import.meta.glob("../assets/certs/*.{png,svg,jpg,webp}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const CERT_MARKS = [
  { file: "sia", Icon: ShieldCheck },
  { file: "iso", Icon: Award },
  { file: "safecontractor", Icon: HardHat },
  { file: "ico", Icon: LockKeyhole },
  { file: "social-value", Icon: HeartHandshake },
];

export function AccreditationStrip() {
  return (
    <section className="section accreditation-strip cert" aria-labelledby="cert-title">
      <div className="shell">
        <h2 id="cert-title">Accreditations and certifications</h2>
        <ul className="cert-list">
          {ACCREDITATIONS.map((a, i) => {
            const mark = CERT_MARKS[i] ?? CERT_MARKS[0]!;
            const logo = Object.entries(CERT_LOGOS).find(([path]) => path.split("/").pop()?.split(".")[0] === mark.file)?.[1];
            return (
              <li key={a.name}>
                <a href={a.href} target="_blank" rel="noreferrer">
                  <span className="cert-plate">
                    {logo ? <img src={logo} alt="" /> : <mark.Icon size={38} strokeWidth={1.4} aria-hidden="true" />}
                  </span>
                  <strong>{a.name}</strong>
                  <span className="cert-note">{a.note}</span>
                  <span className="cert-view">
                    {a.href.endsWith(".pdf") ? "View certificate" : "Check the register"} <ArrowUpRight size={15} />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

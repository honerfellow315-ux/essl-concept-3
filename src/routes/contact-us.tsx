import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Mail, Phone } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero } from "../components/page-parts";
import { COMPANY, SERVICES } from "../lib/site-data";

export const Route = createFileRoute("/contact-us")({
  head: () => ({
    meta: [
      { title: "Contact Us & Request a Quote | ESSL" },
      { name: "description", content: "Request a free, no-obligation security quote from ESSL, or call 0333 305 0012. Offices in Leeds and London." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);

  // Phase 1: opens the visitor's mail app with the enquiry filled in.
  // Phase 2 replaces this with a server action that stores the enquiry and emails ESSL.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const body = [
      `Name: ${get("name")}`,
      `Company: ${get("company")}`,
      `Phone: ${get("phone")}`,
      `Email: ${get("email")}`,
      `Service: ${get("service")}`,
      `Site postcode: ${get("postcode")}`,
      "",
      get("message"),
    ].join("\n");
    window.location.href = `mailto:${COMPANY.email}?subject=${encodeURIComponent("Quote request from esslondon.com")}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Contact us"
        title={<>Get your free, <em>no-obligation quote.</em></>}
        lead="We operate 24 hours a day, 7 days a week, including public holidays."
        crumbs={[{ label: "Contact us" }]}
      />
      <section className="section page-section is-tint">
        <div className="shell prose">
          <Eyebrow>We always send</Eyebrow>
          <h2>Quick Response</h2>
          <p>
            We have highly trained staff available that implement security measures around any Retail, Commercial or
            Industrial Site.
          </p>
        </div>
      </section>
      <section className="section page-section">
        <div className="shell contact-grid">
          <form className="contact-form" onSubmit={onSubmit}>
            <div className="field-row">
              <label>
                Name
                <input name="name" required autoComplete="name" />
              </label>
              <label>
                Company
                <input name="company" autoComplete="organization" />
              </label>
            </div>
            <div className="field-row">
              <label>
                Email
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label>
                Phone
                <input name="phone" type="tel" autoComplete="tel" />
              </label>
            </div>
            <div className="field-row">
              <label>
                Service
                <select name="service" defaultValue="">
                  <option value="" disabled>
                    Select a service
                  </option>
                  {SERVICES.map((s) => (
                    <option key={s.slug}>{s.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Site postcode
                <input name="postcode" autoComplete="postal-code" />
              </label>
            </div>
            <label>
              How can we help?
              <textarea name="message" rows={5} />
            </label>
            <p className="form-lead">Whenever you need us, we&rsquo;re here for you.</p>
            <button className="button button-primary" type="submit">
              Send enquiry <ArrowUpRight size={15} />
            </button>
            {sent && <p className="form-note">Thank you. Your email app should have opened with the enquiry ready to send.</p>}
          </form>

          <aside className="contact-side">
            <Eyebrow>Let&rsquo;s talk</Eyebrow>
            <a className="contact-line" href={COMPANY.phoneHref}>
              <Phone size={18} /> <span>Contact: {COMPANY.phone}</span>
            </a>
            <a className="contact-line" href={COMPANY.salesPhoneHref}>
              <Phone size={18} /> <span>Sales: {COMPANY.salesPhone}</span> <small>24/7</small>
            </a>
            <a className="contact-line" href={`mailto:${COMPANY.email}`}>
              <Mail size={18} /> {COMPANY.email}
            </a>
            {COMPANY.offices.map((o) => (
              <div key={o.label} className="info-card">
                <h3>{o.label}</h3>
                <p>
                  {o.lines[0]}
                  <br />
                  {o.lines[1]}
                </p>
              </div>
            ))}
          </aside>
        </div>
      </section>
      <section className="section page-section">
        <div className="shell">
          <Eyebrow>Find us</Eyebrow>
          <div className="contact-map">
            <iframe
              title="ESSL head office, 240 York Road, Leeds"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d4713.019380824939!2d-1.5152177189542084!3d53.798213679882004!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x48795c660a58d6ad%3A0xb6a5d80b1d692942!2s240%20York%20Rd%2C%20Leeds%20LS9%209BP%2C%20UK!5e0!3m2!1sen!2sus!4v1756632245274!5m2!1sen!2sus"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
